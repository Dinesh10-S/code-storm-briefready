import { hasNonPlaceholderKeyInFile, loadConfig, loadEnvFile } from './config.js';
import { createLogger } from './logger.js';
import { createBriefReadyServer } from './server.js';
import { createPostgresRepository } from './persistence/postgresRepository.js';

const envLoadResult = loadEnvFile();
const config = loadConfig();
const logger = createLogger(config.logLevel);
let server;
let repository;

async function start() {
  if (config.databaseUrl) {
    try {
      repository = await createPostgresRepository({
        databaseUrl: config.databaseUrl,
        databaseSsl: config.databaseSsl,
        databaseSslRejectUnauthorized: config.databaseSslRejectUnauthorized,
        databaseConnectionTimeoutMs: config.databaseConnectionTimeoutMs,
        databasePoolMax: config.databasePoolMax,
        logger,
      });
    } catch (error) {
      const safeMessage = String(error?.message || 'Unknown PostgreSQL startup error')
        .replace(/postgres(?:ql)?:\/\/[^\s]+/gi, '[REDACTED CONNECTION URI]');
      logger.error('database_start_failed', {
        message: safeMessage,
        persistenceConfigured: true,
        fallback: 'AI analysis remains available; workspace persistence is disabled until the server is restarted after the database is fixed.',
      });
      repository = null;
    }
  }
  server = createBriefReadyServer({ config, logger, repository });
  server.listen(config.port, config.host, () => {
    logger.info('server_started', {
      host: config.host,
      port: config.port,
      model: config.geminiModel,
      envFileFound: envLoadResult.loaded,
      aiConfigured: Boolean(config.geminiApiKey),
      persistenceConfigured: Boolean(config.databaseUrl),
      persistenceReady: Boolean(repository),
      allowedOrigins: config.allowedOrigins,
    });
  if (!config.geminiApiKey) {
    let hint;
    if (!envLoadResult.loaded && hasNonPlaceholderKeyInFile()) {
      hint =
        'server/.env was not found, but a non-placeholder GEMINI_API_KEY was detected in server/.env.example. Move your key into server/.env (which is gitignored) and reset server/.env.example.';
    } else if (!envLoadResult.loaded) {
      hint =
        'server/.env was not found. Copy server/.env.example to server/.env and set GEMINI_API_KEY to enable live AI analysis.';
    } else {
      hint =
        'server/.env was loaded, but GEMINI_API_KEY is missing, empty, or still set to a placeholder value.';
    }
    logger.warn('ai_key_missing', {
      envFileFound: envLoadResult.loaded,
      envFilePath: envLoadResult.path,
      hint,
    });
  }
  });
}

start().catch((error) => {
  logger.error('server_start_failed', { message: error.message });
  process.exitCode = 1;
});

function shutdown(signal) {
  logger.info('server_shutdown', { signal });
  if (!server) {
    process.exit(0);
    return;
  }
  server.close(async () => {
    if (repository?.pool) await repository.pool.end().catch(() => {});
    process.exit(0);
  });
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
