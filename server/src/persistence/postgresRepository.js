import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash, randomUUID } from 'node:crypto';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const MIGRATION_PATH = path.resolve(__dirname, '../../migrations/001_workspace_persistence.sql');

function asJson(value, fallback) {
  return value === undefined ? fallback : value;
}

function mapProject(row) {
  if (!row) return null;
  return {
    id: row.id,
    name: row.name,
    projectType: row.project_type,
    requestText: row.request_text,
    analysis: row.analysis,
    localDrafts: row.local_drafts || {},
    createdAt: new Date(row.created_at).toISOString(),
    updatedAt: new Date(row.updated_at).toISOString(),
    storageScope: 'remote',
  };
}

function mapVersion(row) {
  if (!row) return null;
  const snapshot = row.snapshot || {};
  return {
    id: row.id,
    versionNumber: row.version_number,
    label: row.label,
    analysisSnapshot: snapshot.analysisSnapshot ?? snapshot.analysis ?? null,
    projectType: snapshot.projectType || 'Website',
    localDraftsSnapshot: snapshot.localDraftsSnapshot ?? snapshot.localDrafts ?? {},
    requestText: snapshot.requestText || '',
    projectName: snapshot.projectName || '',
    createdAt: new Date(row.created_at).toISOString(),
  };
}

export class PostgresRepository {
  constructor(pool) {
    this.pool = pool;
  }

  async initialize() {
    const sql = await fs.readFile(MIGRATION_PATH, 'utf8');
    const migrationId = path.basename(MIGRATION_PATH);
    const checksum = createHash('sha256').update(sql).digest('hex');
    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');
      // Serialize startup/migration across multiple application instances.
      await client.query('SELECT pg_advisory_xact_lock(721902001::bigint)');
      await client.query(`
        CREATE TABLE IF NOT EXISTS briefready_schema_migrations (
          migration_id TEXT PRIMARY KEY,
          checksum TEXT NOT NULL,
          applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        )
      `);
      const existing = await client.query(
        'SELECT checksum FROM briefready_schema_migrations WHERE migration_id = $1',
        [migrationId]
      );
      if (existing.rows[0]) {
        if (existing.rows[0].checksum !== checksum) {
          throw new Error(`Applied migration ${migrationId} has changed. Create a new migration instead of editing an applied migration.`);
        }
        await client.query('COMMIT');
        return { applied: false, migrationId };
      }
      await client.query(sql);
      await client.query(
        'INSERT INTO briefready_schema_migrations (migration_id, checksum) VALUES ($1, $2)',
        [migrationId, checksum]
      );
      await client.query('COMMIT');
      return { applied: true, migrationId };
    } catch (error) {
      await client.query('ROLLBACK').catch(() => {});
      throw error;
    } finally {
      client.release();
    }
  }

  async health() {
    const result = await this.pool.query(`
      SELECT current_database() AS database_name,
             current_user AS database_user,
             current_setting('server_version') AS server_version,
             NOW() AS checked_at
    `);
    return { ready: true, ...result.rows[0] };
  }

  async listProjects(workspaceId) {
    const { rows } = await this.pool.query(
      `SELECT * FROM briefready_projects
       WHERE workspace_id = $1 ORDER BY updated_at DESC`,
      [workspaceId]
    );
    return rows.map(mapProject);
  }

  async getProject(workspaceId, projectId) {
    const { rows } = await this.pool.query(
      `SELECT * FROM briefready_projects WHERE workspace_id = $1 AND id = $2`,
      [workspaceId, projectId]
    );
    return mapProject(rows[0]);
  }

  async createProject(workspaceId, input) {
    const id = input.id || `proj_${randomUUID()}`;
    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');
      const { rows } = await client.query(
        `INSERT INTO briefready_projects
          (workspace_id, id, name, project_type, request_text, analysis, local_drafts)
         VALUES ($1, $2, $3, $4, $5, $6::jsonb, $7::jsonb)
         RETURNING *`,
        [
          workspaceId,
          id,
          input.name,
          input.projectType || 'Website',
          input.requestText || '',
          JSON.stringify(asJson(input.analysis, null)),
          JSON.stringify(asJson(input.localDrafts, {})),
        ]
      );
      await client.query(
        `INSERT INTO briefready_project_events
          (workspace_id, id, project_id, event_type, title, detail, payload)
         VALUES ($1, $2, $3, 'PROJECT_CREATED', 'Project created', $4, '{}'::jsonb)`,
        [workspaceId, `evt_${randomUUID()}`, id, input.name]
      );
      await client.query('COMMIT');
      return mapProject(rows[0]);
    } catch (error) {
      await client.query('ROLLBACK').catch(() => {});
      throw error;
    } finally {
      client.release();
    }
  }

  async upsertProject(workspaceId, projectId, input) {
    const { rows } = await this.pool.query(
      `INSERT INTO briefready_projects
        (workspace_id, id, name, project_type, request_text, analysis, local_drafts)
       VALUES ($1, $2, $3, $4, $5, $6::jsonb, $7::jsonb)
       ON CONFLICT (workspace_id, id) DO UPDATE SET
         name = EXCLUDED.name,
         project_type = EXCLUDED.project_type,
         request_text = EXCLUDED.request_text,
         analysis = EXCLUDED.analysis,
         local_drafts = EXCLUDED.local_drafts,
         updated_at = NOW()
       RETURNING *`,
      [
        workspaceId,
        projectId,
        input.name,
        input.projectType || 'Website',
        input.requestText || '',
        JSON.stringify(asJson(input.analysis, null)),
        JSON.stringify(asJson(input.localDrafts, {})),
      ]
    );
    return mapProject(rows[0]);
  }

  async updateProject(workspaceId, projectId, patch) {
    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');
      const currentResult = await client.query(
        `SELECT * FROM briefready_projects
         WHERE workspace_id = $1 AND id = $2 FOR UPDATE`,
        [workspaceId, projectId]
      );
      const current = mapProject(currentResult.rows[0]);
      if (!current) {
        await client.query('ROLLBACK');
        return null;
      }
      const merged = {
        name: patch.name ?? current.name,
        projectType: patch.projectType ?? current.projectType,
        requestText: patch.requestText ?? current.requestText,
        analysis: patch.analysis === undefined ? current.analysis : patch.analysis,
        localDrafts: patch.localDrafts ?? current.localDrafts,
      };
      const { rows } = await client.query(
        `UPDATE briefready_projects SET
           name = $3, project_type = $4, request_text = $5,
           analysis = $6::jsonb, local_drafts = $7::jsonb, updated_at = NOW()
         WHERE workspace_id = $1 AND id = $2 RETURNING *`,
        [
          workspaceId,
          projectId,
          merged.name,
          merged.projectType,
          merged.requestText,
          JSON.stringify(merged.analysis),
          JSON.stringify(merged.localDrafts),
        ]
      );
      await client.query('COMMIT');
      return mapProject(rows[0]);
    } catch (error) {
      await client.query('ROLLBACK').catch(() => {});
      throw error;
    } finally {
      client.release();
    }
  }

  async deleteProject(workspaceId, projectId) {
    const { rowCount } = await this.pool.query(
      `DELETE FROM briefready_projects WHERE workspace_id = $1 AND id = $2`,
      [workspaceId, projectId]
    );
    return rowCount > 0;
  }

  async listVersions(workspaceId, projectId) {
    const { rows } = await this.pool.query(
      `SELECT * FROM briefready_project_versions
       WHERE workspace_id = $1 AND project_id = $2
       ORDER BY version_number DESC`,
      [workspaceId, projectId]
    );
    return rows.map(mapVersion);
  }

  async createVersion(workspaceId, projectId, { id: requestedId, label = 'Checkpoint', snapshot } = {}) {
    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');
      const projectResult = await client.query(
        `SELECT * FROM briefready_projects
         WHERE workspace_id = $1 AND id = $2 FOR UPDATE`,
        [workspaceId, projectId]
      );
      const project = mapProject(projectResult.rows[0]);
      if (!project) {
        await client.query('ROLLBACK');
        return null;
      }

      const versionResult = await client.query(
        `SELECT COALESCE(MAX(version_number), 0) + 1 AS next_version
         FROM briefready_project_versions
         WHERE workspace_id = $1 AND project_id = $2`,
        [workspaceId, projectId]
      );
      const versionNumber = Number(versionResult.rows[0].next_version);
      const id = requestedId || `ver_${randomUUID()}`;
      const versionSnapshot = snapshot || {
        analysisSnapshot: project.analysis,
        projectType: project.projectType,
        localDraftsSnapshot: project.localDrafts,
        requestText: project.requestText,
        projectName: project.name,
      };
      const inserted = await client.query(
        `INSERT INTO briefready_project_versions
          (workspace_id, id, project_id, version_number, label, snapshot)
         VALUES ($1, $2, $3, $4, $5, $6::jsonb) RETURNING *`,
        [workspaceId, id, projectId, versionNumber, label, JSON.stringify(versionSnapshot)]
      );
      await client.query(
        `INSERT INTO briefready_project_events
          (workspace_id, id, project_id, event_type, title, detail, payload)
         VALUES ($1, $2, $3, 'VERSION_CREATED', 'Version checkpoint created', $4, $5::jsonb)`,
        [workspaceId, `evt_${randomUUID()}`, projectId, label, JSON.stringify({ versionId: id, versionNumber })]
      );
      await client.query('COMMIT');
      return mapVersion(inserted.rows[0]);
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }

  async restoreVersion(workspaceId, projectId, versionId) {
    const { rows } = await this.pool.query(
      `SELECT * FROM briefready_project_versions
       WHERE workspace_id = $1 AND project_id = $2 AND id = $3`,
      [workspaceId, projectId, versionId]
    );
    const version = mapVersion(rows[0]);
    if (!version) return null;
    const updated = await this.updateProject(workspaceId, projectId, {
      projectType: version.projectType,
      requestText: version.requestText,
      analysis: version.analysisSnapshot,
      localDrafts: version.localDraftsSnapshot,
    });
    if (updated) {
      await this.addEvent(workspaceId, projectId, {
        eventType: 'VERSION_RESTORED',
        title: 'Version restored',
        detail: version.label,
        payload: { versionId, versionNumber: version.versionNumber },
      });
    }
    return updated;
  }

  async createReview(workspaceId, input) {
    const id = input.id || `rev_${randomUUID()}`;
    const { rows } = await this.pool.query(
      `INSERT INTO briefready_reviews
        (workspace_id, id, project_id, review_decisions, review_notes, overall_review_note, status)
       VALUES ($1, $2, $3, $4::jsonb, $5::jsonb, $6, $7)
       ON CONFLICT (workspace_id, id) DO UPDATE SET
         review_decisions = EXCLUDED.review_decisions,
         review_notes = EXCLUDED.review_notes,
         overall_review_note = EXCLUDED.overall_review_note,
         status = EXCLUDED.status,
         updated_at = NOW()
       WHERE briefready_reviews.project_id = EXCLUDED.project_id
       RETURNING *`,
      [
        workspaceId,
        id,
        input.projectId,
        JSON.stringify(input.reviewDecisions || {}),
        JSON.stringify(input.reviewNotes || {}),
        input.overallReviewNote || '',
        input.status || 'DRAFT',
      ]
    );
    if (!rows[0]) {
      throw new Error('Review ID is already assigned to another project in this workspace.');
    }
    return this.mapReview(rows[0]);
  }

  mapReview(row) {
    return {
      id: row.id,
      projectId: row.project_id,
      reviewDecisions: row.review_decisions || {},
      reviewNotes: row.review_notes || {},
      overallReviewNote: row.overall_review_note || '',
      status: row.status,
      createdAt: new Date(row.created_at).toISOString(),
      updatedAt: new Date(row.updated_at).toISOString(),
    };
  }

  async updateReviewDecision(workspaceId, reviewId, { requirementId, decision, note }) {
    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');
      const found = await client.query(
        `SELECT * FROM briefready_reviews WHERE workspace_id = $1 AND id = $2 FOR UPDATE`,
        [workspaceId, reviewId]
      );
      const review = found.rows[0];
      if (!review) {
        await client.query('ROLLBACK');
        return null;
      }
      const decisions = { ...(review.review_decisions || {}), [requirementId]: decision };
      const notes = { ...(review.review_notes || {}) };
      if (note !== undefined) notes[requirementId] = note;
      const updated = await client.query(
        `UPDATE briefready_reviews SET review_decisions = $3::jsonb,
           review_notes = $4::jsonb, updated_at = NOW()
         WHERE workspace_id = $1 AND id = $2 RETURNING *`,
        [workspaceId, reviewId, JSON.stringify(decisions), JSON.stringify(notes)]
      );
      await client.query('COMMIT');
      return this.mapReview(updated.rows[0]);
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }

  async saveQuestionAnswer(workspaceId, projectId, questionId, { answer, status = 'ANSWERED' }) {
    const id = `ans_${randomUUID()}`;
    const { rows } = await this.pool.query(
      `INSERT INTO briefready_question_answers
        (workspace_id, id, project_id, question_id, answer_text, answer_status)
       VALUES ($1, $2, $3, $4, $5, $6)
       ON CONFLICT (workspace_id, project_id, question_id) DO UPDATE SET
         answer_text = EXCLUDED.answer_text,
         answer_status = EXCLUDED.answer_status,
         updated_at = NOW()
       RETURNING *`,
      [workspaceId, id, projectId, questionId, answer, status]
    );
    await this.addEvent(workspaceId, projectId, {
      eventType: 'QUESTION_ANSWERED',
      title: 'Client clarification answer recorded',
      detail: questionId,
    });
    return {
      id: rows[0].id,
      projectId: rows[0].project_id,
      questionId: rows[0].question_id,
      answer: rows[0].answer_text,
      status: rows[0].answer_status,
      updatedAt: new Date(rows[0].updated_at).toISOString(),
    };
  }

  async saveDecision(workspaceId, projectId, { requirementId, decision, rationale = '' }) {
    const project = await this.getProject(workspaceId, projectId);
    if (!project) return null;
    const drafts = project.localDrafts && typeof project.localDrafts === 'object'
      ? project.localDrafts : {};
    const ledger = drafts.decisionLedger && typeof drafts.decisionLedger === 'object'
      ? drafts.decisionLedger : {};
    ledger[requirementId] = {
      ...(ledger[requirementId] || {}),
      decision,
      rationale,
      updatedAt: new Date().toISOString(),
    };
    const updated = await this.updateProject(workspaceId, projectId, {
      localDrafts: { ...drafts, decisionLedger: ledger },
    });
    await this.addEvent(workspaceId, projectId, {
      eventType: 'REQUIREMENT_DECISION_RECORDED',
      title: 'Requirement decision recorded',
      detail: requirementId,
      payload: { decision },
    });
    return updated;
  }

  async addEvent(workspaceId, projectId, event) {
    const id = `evt_${randomUUID()}`;
    const { rows } = await this.pool.query(
      `INSERT INTO briefready_project_events
        (workspace_id, id, project_id, event_type, title, detail, payload)
       VALUES ($1, $2, $3, $4, $5, $6, $7::jsonb) RETURNING *`,
      [workspaceId, id, projectId, event.eventType, event.title, event.detail || '', JSON.stringify(event.payload || {})]
    );
    return this.mapEvent(rows[0]);
  }

  mapEvent(row) {
    return {
      id: row.id,
      type: row.event_type,
      title: row.title,
      detail: row.detail,
      payload: row.payload || {},
      createdAt: new Date(row.created_at).toISOString(),
    };
  }

  async listEvents(workspaceId, projectId, limit = 100) {
    const { rows } = await this.pool.query(
      `SELECT * FROM briefready_project_events
       WHERE workspace_id = $1 AND project_id = $2
       ORDER BY created_at DESC LIMIT $3`,
      [workspaceId, projectId, limit]
    );
    return rows.map((row) => this.mapEvent(row));
  }
}

export async function createPostgresRepository({
  databaseUrl,
  databaseSsl = false,
  databaseSslRejectUnauthorized = true,
  databaseConnectionTimeoutMs = 10000,
  databasePoolMax = 8,
  logger,
} = {}) {
  if (!databaseUrl) return null;
  let Pool;
  try {
    ({ Pool } = await import('pg'));
  } catch (error) {
    throw new Error('PostgreSQL is configured but the "pg" package is not installed. Run npm install in server/.');
  }
  const pool = new Pool({
    connectionString: databaseUrl,
    ...(databaseSsl ? { ssl: { rejectUnauthorized: databaseSslRejectUnauthorized } } : {}),
    max: Math.min(20, Math.max(1, databasePoolMax)),
    idleTimeoutMillis: 30000,
    connectionTimeoutMillis: Math.max(1000, databaseConnectionTimeoutMs),
    statement_timeout: 15000,
    query_timeout: 20000,
    application_name: 'briefready-2',
  });
  pool.on('error', (error) => {
    const safeMessage = String(error?.message || 'PostgreSQL idle connection error')
      .replace(/postgres(?:ql)?:\/\/[^\s]+/gi, '[REDACTED CONNECTION URI]');
    logger?.error?.('database_pool_error', { message: safeMessage });
  });
  const repository = new PostgresRepository(pool);
  try {
    await repository.initialize();
    await repository.health();
    logger?.info?.('database_connected', { provider: 'postgresql' });
  } catch (error) {
    await pool.end();
    throw error;
  }
  return repository;
}
