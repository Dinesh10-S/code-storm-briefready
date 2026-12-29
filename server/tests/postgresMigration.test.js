import test from 'node:test';
import assert from 'node:assert/strict';
import { PostgresRepository } from '../src/persistence/postgresRepository.js';

class MigrationClient {
  constructor(state) { this.state = state; }
  async query(sql, params = []) {
    const text = String(sql).trim();
    if (text === 'BEGIN' || text === 'COMMIT' || text === 'ROLLBACK') return { rows: [], rowCount: 0 };
    if (text.includes('pg_advisory_xact_lock')) return { rows: [], rowCount: 1 };
    if (text.includes('CREATE TABLE IF NOT EXISTS briefready_schema_migrations')) return { rows: [], rowCount: 0 };
    if (text.startsWith('SELECT checksum FROM briefready_schema_migrations')) {
      const checksum = this.state.applied.get(params[0]);
      return { rows: checksum ? [{ checksum }] : [], rowCount: checksum ? 1 : 0 };
    }
    if (text.startsWith('INSERT INTO briefready_schema_migrations')) {
      this.state.applied.set(params[0], params[1]);
      return { rows: [], rowCount: 1 };
    }
    if (text.includes('CREATE TABLE IF NOT EXISTS briefready_projects')) {
      this.state.schemaApplications += 1;
      return { rows: [], rowCount: 0 };
    }
    return { rows: [], rowCount: 0 };
  }
  release() {}
}

class MigrationPool {
  constructor() { this.state = { applied: new Map(), schemaApplications: 0 }; }
  async connect() { return new MigrationClient(this.state); }
  async query(sql, params) { return new MigrationClient(this.state).query(sql, params); }
}

test('PostgreSQL migration applies once and records a checksum', async () => {
  const pool = new MigrationPool();
  const repository = new PostgresRepository(pool);
  const first = await repository.initialize();
  const second = await repository.initialize();
  assert.equal(first.applied, true);
  assert.equal(second.applied, false);
  assert.equal(pool.state.applied.size, 1);
  assert.equal(pool.state.schemaApplications, 1);
});
