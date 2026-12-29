import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const DEFAULT_ENV_PATH = path.resolve(__dirname, '..', '.env');
export const DEFAULT_ENV_EXAMPLE_PATH = path.resolve(__dirname, '..', '.env.example');

/**
 * Minimal, dependency-free .env parser.
 * - Handles UTF-8 BOM (common when saved from Windows Notepad/PowerShell).
 * - Supports optional `export ` prefix and quoted values.
 * - Preserves non-empty variables already provided by the hosting platform.
 * - Returns `{ loaded, path, loadedKeys }` without ever returning secret values.
 */
export function loadEnvFile(envPath = DEFAULT_ENV_PATH, targetEnv = process.env) {
  if (!fs.existsSync(envPath)) {
    return { loaded: false, path: envPath, loadedKeys: [] };
  }

  const rawContent = fs.readFileSync(envPath, 'utf8').replace(/^\uFEFF/, '');
  const loadedKeys = [];

  for (const rawLine of rawContent.split(/\r?\n/)) {
    let line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    if (line.startsWith('export ')) {
      line = line.slice(7).trim();
    }
    const eqIdx = line.indexOf('=');
    if (eqIdx === -1) continue;

    const key = line.slice(0, eqIdx).trim();
    let value = line.slice(eqIdx + 1).trim();
    if (
      value.length >= 2 &&
      ((value.startsWith('"') && value.endsWith('"')) ||
        (value.startsWith("'") && value.endsWith("'")))
    ) {
      value = value.slice(1, -1);
    }

    if (!key) continue;
    const existing = targetEnv[key];
    const hasNonEmptyExisting = typeof existing === 'string' && existing.trim().length > 0;
    if (!hasNonEmptyExisting) {
      targetEnv[key] = value;
      loadedKeys.push(key);
    }
  }

  return { loaded: true, path: envPath, loadedKeys };
}

/**
 * Safe boolean check to detect if a real key was accidentally placed in .env.example
 * instead of .env. Never returns or logs the key value.
 */
export function hasNonPlaceholderKeyInFile(filePath = DEFAULT_ENV_EXAMPLE_PATH) {
  if (!fs.existsSync(filePath)) return false;
  const rawContent = fs.readFileSync(filePath, 'utf8').replace(/^\uFEFF/, '');
  for (const rawLine of rawContent.split(/\r?\n/)) {
    let line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    if (line.startsWith('export ')) {
      line = line.slice(7).trim();
    }
    const eqIdx = line.indexOf('=');
    if (eqIdx === -1) continue;
    const key = line.slice(0, eqIdx).trim();
    if (key === 'GEMINI_API_KEY') {
      const value = line.slice(eqIdx + 1).trim().replace(/^['"]|['"]$/g, '');
      return !isPlaceholderKey(value);
    }
  }
  return false;
}

function parsePositiveInt(raw, fallback) {
  const n = Number.parseInt(raw, 10);
  return Number.isFinite(n) && n > 0 ? n : fallback;
}

function parseNonNegativeInt(raw, fallback) {
  const n = Number.parseInt(raw, 10);
  return Number.isFinite(n) && n >= 0 ? n : fallback;
}

function isPlaceholderKey(value) {
  if (!value) return true;
  const lower = value.toLowerCase();
  return (
    lower === 'your_gemini_api_key_here' ||
    lower === 'replace_me' ||
    lower.includes('example') ||
    lower.length < 10
  );
}

export function loadConfig(env = process.env) {
  const rawKey = typeof env.GEMINI_API_KEY === 'string' ? env.GEMINI_API_KEY.trim() : '';
  const apiKey = isPlaceholderKey(rawKey) ? '' : rawKey;

  const allowedOrigins = (env.ALLOWED_ORIGINS || 'http://localhost:5173,http://127.0.0.1:5173')
    .split(',')
    .map((s) => s.trim().replace(/\/+$/, ''))
    .filter(Boolean);

  return {
    port: parsePositiveInt(env.PORT, 5000),
    host: (env.HOST || '127.0.0.1').trim(),
    geminiApiKey: apiKey,
    databaseUrl: (env.DATABASE_URL || '').trim(),
    databaseSsl: String(env.DATABASE_SSL || '').trim().toLowerCase() === 'true',
    databaseSslRejectUnauthorized: String(env.DATABASE_SSL_REJECT_UNAUTHORIZED || 'true').trim().toLowerCase() !== 'false',
    databaseConnectionTimeoutMs: parsePositiveInt(env.DATABASE_CONNECTION_TIMEOUT_MS, 10000),
    databasePoolMax: Math.min(20, parsePositiveInt(env.DATABASE_POOL_MAX, 8)),
    geminiModel: (env.GEMINI_MODEL || 'gemini-3.5-flash-lite').trim(),
    geminiBaseUrl: (env.GEMINI_BASE_URL || 'https://generativelanguage.googleapis.com/v1beta')
      .trim()
      .replace(/\/+$/, ''),
    geminiTimeoutMs: parsePositiveInt(env.GEMINI_TIMEOUT_MS, 30000),
    geminiMaxRetries: parseNonNegativeInt(env.GEMINI_MAX_RETRIES, 1),
    allowedOrigins,
    maxRequestTextChars: parsePositiveInt(env.MAX_REQUEST_TEXT_CHARS, 20000),
    minRequestTextChars: 3,
    maxBodyBytes: parsePositiveInt(env.MAX_BODY_BYTES, 100000),
    maxPersistenceBodyBytes: parsePositiveInt(env.MAX_PERSISTENCE_BODY_BYTES, 2000000),
    rateLimitWindowMs: parsePositiveInt(env.RATE_LIMIT_WINDOW_MS, 60000),
    rateLimitMaxRequests: parsePositiveInt(env.RATE_LIMIT_MAX_REQUESTS, 20),
    logLevel: (env.LOG_LEVEL || 'info').trim().toLowerCase(),
  };
}
