import { loadConfig, loadEnvFile } from '../src/config.js';

loadEnvFile();
const config = loadConfig();

if (!config.databaseUrl) {
  console.error('DATABASE_URL is not configured.');
  console.error('Set it in server/.env, then rerun npm run db:check.');
  console.error('AI analysis can run without PostgreSQL; shared project persistence cannot.');
  process.exitCode = 2;
} else {
  let pool;
  try {
    const { Pool } = await import('pg');
    pool = new Pool({
      connectionString: config.databaseUrl,
      ...(config.databaseSsl ? { ssl: { rejectUnauthorized: config.databaseSslRejectUnauthorized } } : {}),
      max: 1,
      connectionTimeoutMillis: config.databaseConnectionTimeoutMs,
      application_name: 'briefready-db-check',
    });
    const result = await pool.query(`
      SELECT current_database() AS database_name,
             current_user AS database_user,
             current_setting('server_version') AS server_version
    `);
    const tables = await pool.query(`
      SELECT to_regclass('public.briefready_projects') AS projects_table,
             to_regclass('public.briefready_schema_migrations') AS migrations_table
    `);
    const row = result.rows[0];
    console.log('PostgreSQL connection: OK');
    console.log(`Database: ${row.database_name}`);
    console.log(`Database user: ${row.database_user}`);
    console.log(`PostgreSQL version: ${row.server_version}`);
    console.log(`Projects table: ${tables.rows[0].projects_table ? 'present' : 'not migrated'}`);
    console.log(`Migration history: ${tables.rows[0].migrations_table ? 'present' : 'not migrated'}`);
    if (!tables.rows[0].projects_table || !tables.rows[0].migrations_table) {
      console.log('Next step: run npm run db:migrate.');
    }
  } catch (error) {
    console.error('PostgreSQL connection: FAILED');
    console.error(`Reason: ${String(error?.message || 'Unknown connection error').replace(/postgres(?:ql)?:\/\/[^\s]+/gi, '[REDACTED CONNECTION URI]')}`);
    process.exitCode = 1;
  } finally {
    await pool?.end().catch(() => {});
  }
}
