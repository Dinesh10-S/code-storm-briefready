import http from 'node:http';
import crypto from 'node:crypto';
import { AppError } from './errors.js';
import { createLogger } from './logger.js';
import { createRateLimiter } from './rateLimiter.js';
import { analyzeClientRequest } from './analyzeService.js';
import { handlePersistenceRoute } from './persistence/routes.js';

function getClientIp(req) {
  const forwarded = req.headers['x-forwarded-for'];
  if (typeof forwarded === 'string' && forwarded.trim()) {
    return forwarded.split(',')[0].trim();
  }
  return req.socket?.remoteAddress || 'unknown';
}

function isOriginAllowed(origin, allowedOrigins) {
  if (!origin) return false;
  if (allowedOrigins.includes('*')) return true;
  return allowedOrigins.includes(origin.replace(/\/+$/, ''));
}

function applySecurityAndCorsHeaders(req, res, config) {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.setHeader('Cache-Control', 'no-store');

  const origin = req.headers.origin;
  if (origin && isOriginAllowed(origin, config.allowedOrigins)) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PATCH, PUT, DELETE, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Accept, X-Workspace-Id');
    res.setHeader('Access-Control-Max-Age', '86400');
  }
}

function isDatabaseConnectivityError(error) {
  const code = String(error?.code || '').toUpperCase();
  return new Set([
    'ECONNREFUSED', 'ECONNRESET', 'ETIMEDOUT', 'EHOSTUNREACH', 'ENETUNREACH', 'ENOTFOUND',
    '57P01', '57P02', '57P03', '08000', '08003', '08006', '08001', '08004',
  ]).has(code);
}

function sendJson(res, status, payload) {
  const body = JSON.stringify(payload);
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Content-Length', Buffer.byteLength(body));
  res.end(body);
}

function readJsonBody(req, maxBytes) {
  return new Promise((resolve, reject) => {
    let totalBytes = 0;
    const chunks = [];
    let aborted = false;

    req.on('data', (chunk) => {
      if (aborted) return;
      totalBytes += chunk.length;
      if (totalBytes > maxBytes) {
        aborted = true;
        reject(
          new AppError(`Request body exceeds maximum size of ${maxBytes} bytes.`, {
            status: 413,
            code: 'PAYLOAD_TOO_LARGE',
          })
        );
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });

    req.on('end', () => {
      if (aborted) return;
      const raw = Buffer.concat(chunks).toString('utf8');
      if (!raw.trim()) {
        reject(
          new AppError('Request body cannot be empty.', {
            status: 400,
            code: 'VALIDATION_ERROR',
          })
        );
        return;
      }
      try {
        resolve(JSON.parse(raw));
      } catch {
        reject(
          new AppError('Invalid JSON in request body.', {
            status: 400,
            code: 'VALIDATION_ERROR',
          })
        );
      }
    });

    req.on('error', (err) => {
      if (!aborted) {
        reject(
          new AppError('Failed to read request body.', {
            status: 400,
            code: 'VALIDATION_ERROR',
            cause: err,
          })
        );
      }
    });
  });
}

export function createBriefReadyServer({
  config,
  logger = createLogger(config.logLevel),
  rateLimiter = createRateLimiter({
    windowMs: config.rateLimitWindowMs,
    maxRequests: config.rateLimitMaxRequests,
  }),
  fetchImpl = fetch,
  aiCaller,
  repository = null,
} = {}) {
  return http.createServer(async (req, res) => {
    const requestId = crypto.randomUUID().slice(0, 8);
    const startTime = Date.now();
    const method = (req.method || 'GET').toUpperCase();
    const url = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
    const pathname = url.pathname.replace(/\/+$/, '') || '/';

    res.setHeader('X-Request-Id', requestId);
    applySecurityAndCorsHeaders(req, res, config);

    if (method === 'OPTIONS') {
      res.statusCode = 204;
      res.end();
      return;
    }

    try {
      if (pathname === '/api/health') {
        if (method !== 'GET') {
          throw new AppError('Method not allowed. Use GET for /api/health.', {
            status: 405,
            code: 'METHOD_NOT_ALLOWED',
          });
        }
        let persistenceReady = Boolean(repository);
        let database = null;
        if (repository && typeof repository.health === 'function') {
          try {
            database = await repository.health();
            persistenceReady = true;
          } catch {
            persistenceReady = false;
          }
        }
        sendJson(res, 200, {
          status: 'ok',
          service: 'briefready-server',
          version: '2.0.0',
          provider: 'gemini',
          model: config.geminiModel,
          aiConfigured: Boolean(config.geminiApiKey),
          persistenceConfigured: Boolean(config.databaseUrl),
          persistenceReady,
          database: database ? {
            ready: true,
            serverVersion: database.server_version,
            checkedAt: database.checked_at,
          } : { ready: false },
          timestamp: new Date().toISOString(),
        });
        return;
      }

      if (pathname === '/api/analyze') {
        if (method !== 'POST') {
          throw new AppError('Method not allowed. Use POST for /api/analyze.', {
            status: 405,
            code: 'METHOD_NOT_ALLOWED',
          });
        }

        const clientIp = getClientIp(req);
        const limit = rateLimiter.check(clientIp);
        res.setHeader('X-RateLimit-Remaining', String(limit.remaining));
        if (!limit.allowed) {
          res.setHeader('Retry-After', String(limit.retryAfterSec));
          throw new AppError(
            `Rate limit exceeded. Please wait ${limit.retryAfterSec}s before analyzing again.`,
            { status: 429, code: 'RATE_LIMITED' }
          );
        }

        const contentType = String(req.headers['content-type'] || '').toLowerCase();
        if (contentType && !contentType.includes('application/json')) {
          throw new AppError('Content-Type must be application/json.', {
            status: 400,
            code: 'VALIDATION_ERROR',
          });
        }

        const body = await readJsonBody(req, config.maxBodyBytes);
        const result = await analyzeClientRequest({
          body,
          config,
          fetchImpl,
          aiCaller,
        });

        sendJson(res, 200, result);
        logger.info('analyze_success', {
          requestId,
          method,
          path: pathname,
          status: 200,
          durationMs: Date.now() - startTime,
          inputChars: result.originalRequest.length,
          requirementsCount: result.requirements.length,
          contradictionsCount: result.contradictions.length,
          verifiedQuotes: result.meta.evidenceAudit.verifiedQuotes,
          unverifiedQuotes: result.meta.evidenceAudit.unverifiedQuotes,
          warningsCount: result.meta.warnings.length,
        });
        return;
      }

      const persistenceHandled = await handlePersistenceRoute({
        req, res, pathname, method, config, repository, readJsonBody, sendJson,
      });
      if (persistenceHandled) return;

      throw new AppError(`Endpoint ${pathname} not found.`, {
        status: 404,
        code: 'NOT_FOUND',
      });
    } catch (err) {
      const persistenceRequest = /^\/api\/(projects|reviews|questions)(\/|$)/.test(pathname);
      const appErr = err instanceof AppError
        ? err
        : persistenceRequest && isDatabaseConnectivityError(err)
          ? new AppError('PostgreSQL is temporarily unavailable. Your browser-local project data is unchanged; retry synchronization after the database connection recovers.', {
              status: 503,
              code: 'PERSISTENCE_UNAVAILABLE',
              cause: err,
            })
          : new AppError('An unexpected internal server error occurred.', {
              status: 500,
              code: 'INTERNAL_ERROR',
              cause: err,
            });

      logger.error('request_error', {
        requestId,
        method,
        path: pathname,
        status: appErr.status,
        code: appErr.code,
        durationMs: Date.now() - startTime,
        error: appErr.message,
      });

      if (!res.headersSent) {
        sendJson(res, appErr.status, {
          error: appErr.message,
          code: appErr.code,
          requestId,
          ...(Array.isArray(appErr.details) ? { details: appErr.details } : {}),
        });
      }
    }
  });
}
