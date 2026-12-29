import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { createBriefReadyServer } from '../src/server.js';
import { loadConfig } from '../src/config.js';

class FakeRepository {
  constructor() {
    this.projects = new Map();
    this.versions = new Map();
    this.reviews = new Map();
    this.answers = new Map();
    this.events = new Map();
  }
  key(w, id) { return `${w}:${id}`; }
  async listProjects(w) { return [...this.projects.values()].filter((p) => p.workspaceId === w).map(({ workspaceId, ...p }) => p); }
  async getProject(w, id) { const p = this.projects.get(this.key(w, id)); if (!p) return null; const { workspaceId, ...out } = p; return structuredClone(out); }
  async createProject(w, input) {
    const id = input.id || `proj_${randomUUID()}`;
    if (this.projects.has(this.key(w, id))) throw new Error('duplicate');
    const now = new Date().toISOString();
    const p = { workspaceId: w, id, name: input.name, projectType: input.projectType || 'Website', requestText: input.requestText || '', analysis: input.analysis ?? null, localDrafts: input.localDrafts || {}, createdAt: now, updatedAt: now, storageScope: 'remote' };
    this.projects.set(this.key(w, id), p);
    await this.addEvent(w, id, { eventType: 'PROJECT_CREATED', title: 'Project created', detail: p.name });
    return this.getProject(w, id);
  }
  async upsertProject(w, id, input) {
    const current = await this.getProject(w, id);
    if (!current) return this.createProject(w, { ...input, id });
    return this.updateProject(w, id, input);
  }
  async updateProject(w, id, patch) {
    const p = this.projects.get(this.key(w, id)); if (!p) return null;
    Object.assign(p, patch, { updatedAt: new Date().toISOString() });
    return this.getProject(w, id);
  }
  async deleteProject(w, id) { return this.projects.delete(this.key(w, id)); }
  async listVersions(w, id) { return (this.versions.get(this.key(w, id)) || []).slice().reverse(); }
  async createVersion(w, id, { label = 'Checkpoint', snapshot } = {}) {
    const p = await this.getProject(w, id); if (!p) return null;
    const list = this.versions.get(this.key(w, id)) || [];
    const version = { id: `ver_${randomUUID()}`, versionNumber: list.length + 1, label, analysisSnapshot: snapshot?.analysisSnapshot ?? p.analysis, projectType: snapshot?.projectType ?? p.projectType, localDraftsSnapshot: snapshot?.localDraftsSnapshot ?? p.localDrafts, requestText: snapshot?.requestText ?? p.requestText, projectName: snapshot?.projectName ?? p.name, createdAt: new Date().toISOString() };
    list.push(version); this.versions.set(this.key(w, id), list);
    await this.addEvent(w, id, { eventType: 'VERSION_CREATED', title: 'Version checkpoint created', detail: label });
    return structuredClone(version);
  }
  async restoreVersion(w, id, versionId) {
    const version = (this.versions.get(this.key(w, id)) || []).find((v) => v.id === versionId); if (!version) return null;
    return this.updateProject(w, id, { projectType: version.projectType, requestText: version.requestText, analysis: version.analysisSnapshot, localDrafts: version.localDraftsSnapshot });
  }
  async createReview(w, input) {
    const id = input.id || `rev_${randomUUID()}`;
    const current = this.reviews.get(this.key(w, id));
    if (current && current.projectId !== input.projectId) throw new Error('review belongs to another project');
    const now = new Date().toISOString();
    const review = { id, projectId: input.projectId, reviewDecisions: input.reviewDecisions || {}, reviewNotes: input.reviewNotes || {}, overallReviewNote: input.overallReviewNote || '', status: input.status || 'DRAFT', createdAt: current?.createdAt || now, updatedAt: now };
    this.reviews.set(this.key(w, review.id), review); return structuredClone(review);
  }
  async updateReviewDecision(w, id, { requirementId, decision, note }) {
    const r = this.reviews.get(this.key(w, id)); if (!r) return null;
    r.reviewDecisions[requirementId] = decision;
    if (note !== undefined) r.reviewNotes[requirementId] = note;
    r.updatedAt = new Date().toISOString(); return structuredClone(r);
  }
  async saveQuestionAnswer(w, projectId, questionId, { answer, status }) {
    const key = this.key(w, `${projectId}:${questionId}`);
    const record = { id: `ans_${randomUUID()}`, projectId, questionId, answer, status, updatedAt: new Date().toISOString() };
    this.answers.set(key, record); return structuredClone(record);
  }
  async saveDecision(w, projectId, { requirementId, decision, rationale }) {
    const p = await this.getProject(w, projectId); if (!p) return null;
    const ledger = { ...(p.localDrafts?.decisionLedger || {}), [requirementId]: { decision, rationale, updatedAt: new Date().toISOString() } };
    return this.updateProject(w, projectId, { localDrafts: { ...p.localDrafts, decisionLedger: ledger } });
  }
  async addEvent(w, projectId, event) {
    const key = this.key(w, projectId); const list = this.events.get(key) || [];
    const record = { id: `evt_${randomUUID()}`, type: event.eventType, title: event.title, detail: event.detail || '', payload: event.payload || {}, createdAt: new Date().toISOString() };
    list.unshift(record); this.events.set(key, list); return structuredClone(record);
  }
  async listEvents(w, projectId, limit = 100) { return (this.events.get(this.key(w, projectId)) || []).slice(0, limit); }
}

function withServer(repository, fn) {
  const config = { ...loadConfig({}), logLevel: 'silent', maxRequestTextChars: 20000, maxBodyBytes: 100000 };
  const server = createBriefReadyServer({ config, repository });
  return new Promise((resolve, reject) => {
    server.listen(0, '127.0.0.1', async () => {
      const baseUrl = `http://127.0.0.1:${server.address().port}`;
      try { await fn(baseUrl); server.close(() => resolve()); }
      catch (error) { server.close(() => reject(error)); }
    });
  });
}

const workspaceId = 'ws_test_workspace_01';
const headers = { 'content-type': 'application/json', 'x-workspace-id': workspaceId };

async function post(baseUrl, path, body, method = 'POST') {
  return fetch(`${baseUrl}${path}`, { method, headers, body: JSON.stringify(body) });
}


test('CORS preflight permits the project synchronization methods used by the frontend', async () => {
  const repository = new FakeRepository();
  const config = {
    ...loadConfig({}),
    allowedOrigins: ['http://localhost:5173'],
    logLevel: 'silent',
    maxRequestTextChars: 20000,
    maxBodyBytes: 100000,
  };
  const server = createBriefReadyServer({ config, repository });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  try {
    const response = await fetch(`http://127.0.0.1:${server.address().port}/api/projects/proj_1`, {
      method: 'OPTIONS',
      headers: {
        Origin: 'http://localhost:5173',
        'Access-Control-Request-Method': 'PUT',
        'Access-Control-Request-Headers': 'content-type,x-workspace-id',
      },
    });
    assert.equal(response.status, 204);
    assert.equal(response.headers.get('access-control-allow-origin'), 'http://localhost:5173');
    assert.match(response.headers.get('access-control-allow-methods') || '', /PUT/);
    assert.match(response.headers.get('access-control-allow-methods') || '', /PATCH/);
    assert.match(response.headers.get('access-control-allow-methods') || '', /DELETE/);
    assert.match(response.headers.get('access-control-allow-headers') || '', /X-Workspace-Id/i);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});

test('persistence endpoints require a workspace namespace and configured repository', async () => {
  await withServer(null, async (baseUrl) => {
    const unconfigured = await fetch(`${baseUrl}/api/projects`);
    assert.equal(unconfigured.status, 503);
    assert.equal((await unconfigured.json()).code, 'PERSISTENCE_NOT_CONFIGURED');
  });

  const repository = new FakeRepository();
  await withServer(repository, async (baseUrl) => {
    const missingWorkspace = await fetch(`${baseUrl}/api/projects`);
    assert.equal(missingWorkspace.status, 400);
    assert.equal((await missingWorkspace.json()).code, 'WORKSPACE_ID_REQUIRED');
  });
});

test('project CRUD is workspace-scoped and validates project payloads', async () => {
  const repository = new FakeRepository();
  await withServer(repository, async (baseUrl) => {
    const created = await post(baseUrl, '/api/projects', {
      id: 'proj_test_001', name: 'Bakery website', projectType: 'Website',
      requestText: 'Build a bakery website', analysis: { summary: 'Brief' }, localDrafts: { reviewDecisions: {} },
    });
    assert.equal(created.status, 201);
    const project = (await created.json()).project;
    assert.equal(project.id, 'proj_test_001');
    assert.equal(project.name, 'Bakery website');
    assert.equal(project.storageScope, 'remote');

    const otherWorkspace = await fetch(`${baseUrl}/api/projects/proj_test_001`, {
      headers: { 'x-workspace-id': 'ws_another_workspace_02' },
    });
    assert.equal(otherWorkspace.status, 404);

    const invalid = await post(baseUrl, '/api/projects', { name: 'x' });
    assert.equal(invalid.status, 400);

    const patched = await post(baseUrl, '/api/projects/proj_test_001', { name: 'Bakery portal' }, 'PATCH');
    assert.equal(patched.status, 200);
    assert.equal((await patched.json()).project.name, 'Bakery portal');

    const listed = await fetch(`${baseUrl}/api/projects`, { headers });
    assert.equal((await listed.json()).projects.length, 1);

    const deleted = await fetch(`${baseUrl}/api/projects/proj_test_001`, { method: 'DELETE', headers });
    assert.equal(deleted.status, 200);
    assert.equal((await deleted.json()).deleted, true);
  });
});

test('version checkpoints can be listed and restored', async () => {
  const repository = new FakeRepository();
  await withServer(repository, async (baseUrl) => {
    await post(baseUrl, '/api/projects', { id: 'proj_versions', name: 'Portfolio', requestText: 'Build portfolio', analysis: { summary: 'v1' } });
    const created = await post(baseUrl, '/api/projects/proj_versions/versions', { label: 'Initial brief' });
    assert.equal(created.status, 201);
    const version = (await created.json()).version;
    assert.equal(version.versionNumber, 1);

    await post(baseUrl, '/api/projects/proj_versions', { name: 'Changed project', requestText: 'Changed request', analysis: { summary: 'v2' } }, 'PATCH');
    const restored = await post(baseUrl, `/api/projects/proj_versions/versions/${version.id}/restore`, {});
    assert.equal(restored.status, 200);
    assert.equal((await restored.json()).project.analysis.summary, 'v1');

    const versions = await fetch(`${baseUrl}/api/projects/proj_versions/versions`, { headers });
    assert.equal((await versions.json()).versions.length, 1);
  });
});

test('reviews, question answers, decisions and activity records are accepted', async () => {
  const repository = new FakeRepository();
  await withServer(repository, async (baseUrl) => {
    await post(baseUrl, '/api/projects', { id: 'proj_review', name: 'Client app', requestText: 'Build client app' });

    const reviewRes = await post(baseUrl, '/api/reviews', {
      id: 'review_proj_review', projectId: 'proj_review', reviewDecisions: {}, reviewNotes: {}, overallReviewNote: 'Please confirm scope',
    });
    assert.equal(reviewRes.status, 201);
    const review = (await reviewRes.json()).review;
    assert.equal(review.id, 'review_proj_review');

    const refreshedReviewRes = await post(baseUrl, '/api/reviews', {
      id: 'review_proj_review', projectId: 'proj_review', reviewDecisions: { R1: 'ACCEPTED' }, reviewNotes: {}, overallReviewNote: 'Updated review',
    });
    assert.equal(refreshedReviewRes.status, 201);
    assert.equal((await refreshedReviewRes.json()).review.reviewDecisions.R1, 'ACCEPTED');
    assert.equal(repository.reviews.size, 1, 'stable review upsert must not create duplicate rows');

    const decisionRes = await post(baseUrl, `/api/reviews/${review.id}/decision`, {
      requirementId: 'R1', decision: 'ACCEPTED', note: 'Client approved it',
    }, 'PATCH');
    assert.equal(decisionRes.status, 200);
    assert.equal((await decisionRes.json()).review.reviewDecisions.R1, 'ACCEPTED');

    const answerRes = await post(baseUrl, '/api/questions/Q1/answer', {
      projectId: 'proj_review', answer: 'Use pickup only',
    });
    assert.equal(answerRes.status, 200);
    assert.equal((await answerRes.json()).answer.answer, 'Use pickup only');

    const decisionLog = await post(baseUrl, '/api/projects/proj_review/decisions', {
      requirementId: 'R2', decision: 'CLARIFIED', rationale: 'Client supplied missing details',
    });
    assert.equal(decisionLog.status, 200);
    assert.equal((await decisionLog.json()).project.localDrafts.decisionLedger.R2.decision, 'CLARIFIED');

    const eventRes = await post(baseUrl, '/api/projects/proj_review/activity', {
      type: 'NOTE', title: 'Reviewed sample', detail: 'Internal QA note',
    });
    assert.equal(eventRes.status, 201);
    const events = await fetch(`${baseUrl}/api/projects/proj_review/activity`, { headers });
    assert.ok((await events.json()).events.some((event) => event.title === 'Reviewed sample'));
  });
});

test('PostgreSQL outage is reported by health without taking the analysis service offline', async () => {
  const config = {
    ...loadConfig({ DATABASE_URL: 'postgresql://briefready:redacted@localhost/briefready' }),
    logLevel: 'silent',
  };
  const repository = {
    async health() { throw new Error('database unavailable'); },
  };
  const server = createBriefReadyServer({ config, repository });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  try {
    const response = await fetch(`http://127.0.0.1:${server.address().port}/api/health`);
    assert.equal(response.status, 200);
    const body = await response.json();
    assert.equal(body.status, 'ok');
    assert.equal(body.persistenceConfigured, true);
    assert.equal(body.persistenceReady, false);
    assert.deepEqual(body.database, { ready: false });
    assert.equal(JSON.stringify(body).includes('redacted'), false);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});

test('Configured but unavailable PostgreSQL produces an actionable persistence error', async () => {
  const config = {
    ...loadConfig({ DATABASE_URL: 'postgresql://briefready:redacted@localhost/briefready' }),
    logLevel: 'silent',
  };
  const server = createBriefReadyServer({ config, repository: null });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  try {
    const response = await fetch(`http://127.0.0.1:${server.address().port}/api/projects`, {
      headers: { 'x-workspace-id': workspaceId },
    });
    assert.equal(response.status, 503);
    const body = await response.json();
    assert.equal(body.code, 'PERSISTENCE_UNAVAILABLE');
    assert.match(body.error, /PostgreSQL is configured but currently unavailable/i);
    assert.equal(JSON.stringify(body).includes('redacted'), false);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});

test('transient PostgreSQL network failures return 503 instead of an internal 500', async () => {
  const config = { ...loadConfig({ DATABASE_URL: 'postgresql://briefready:redacted@localhost/briefready' }), logLevel: 'silent' };
  const repository = {
    async listProjects() {
      const error = new Error('connect ECONNRESET 127.0.0.1:5432');
      error.code = 'ECONNRESET';
      throw error;
    },
  };
  const server = createBriefReadyServer({ config, repository });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  try {
    const response = await fetch(`http://127.0.0.1:${server.address().port}/api/projects`, {
      headers: { 'x-workspace-id': workspaceId },
    });
    assert.equal(response.status, 503);
    const body = await response.json();
    assert.equal(body.code, 'PERSISTENCE_UNAVAILABLE');
    assert.match(body.error, /browser-local project data is unchanged/i);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});

test('AI analysis remains available when the PostgreSQL repository is unavailable', async () => {
  const config = { ...loadConfig({ DATABASE_URL: 'postgresql://briefready:redacted@localhost/briefready' }), logLevel: 'silent' };
  const repository = { async health() { throw new Error('database unavailable'); } };
  const aiCaller = async () => JSON.stringify({
    summary: 'A bakery website with a menu.',
    requirements: [
      { id: 'R1', title: 'Bakery website', status: 'CONFIRMED', evidence: 'bakery website', reason: 'Explicitly requested.', priority: 'HIGH' },
      { id: 'R2', title: 'Menu', status: 'CONFIRMED', evidence: 'menu', reason: 'Explicitly requested.', priority: 'HIGH' },
    ],
    clientQuestions: [],
    deliverables: [{ id: 'D1', title: 'Bakery website and menu', done: false }],
  });
  const server = createBriefReadyServer({ config, repository, aiCaller });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  try {
    const response = await fetch(`http://127.0.0.1:${server.address().port}/api/analyze`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ requestText: 'Build a bakery website with a menu.' }),
    });
    assert.equal(response.status, 200);
    const body = await response.json();
    assert.equal(body.meta.analysisMode, 'LIVE_AI');
    assert.ok(body.requirements.some((item) => item.status === 'CONFIRMED'));
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});
