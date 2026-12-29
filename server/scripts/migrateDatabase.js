import { loadConfig, loadEnvFile } from '../src/config.js';
import { createPostgresRepository } from '../src/persistence/postgresRepository.js';

loadEnvFile();
const config = loadConfig();

if (!config.databaseUrl) {
  console.error('DATABASE_URL is not configured. Set it in server/.env before running migrations.');
  process.exitCode = 2;
} else {
  let repository;
  try {
    repository = await createPostgresRepository({
      databaseUrl: config.databaseUrl,
      databaseSsl: config.databaseSsl,
      databaseSslRejectUnauthorized: config.databaseSslRejectUnauthorized,
      databaseConnectionTimeoutMs: config.databaseConnectionTimeoutMs,
      databasePoolMax: config.databasePoolMax,
    });
    const health = await repository.health();
    console.log('BriefReady PostgreSQL migration check: OK');
    console.log(`Database: ${health.database_name}`);
    console.log(`PostgreSQL version: ${health.server_version}`);
    console.log('Workspace schema is current.');
  } catch (error) {
    console.error('BriefReady PostgreSQL migration failed.');
    console.error(String(error?.message || 'Unknown migration error').replace(/postgres(?:ql)?:\/\/[^\s]+/gi, '[REDACTED CONNECTION URI]'));
    process.exitCode = 1;
  } finally {
    await repository?.pool?.end().catch(() => {});
  }
}
