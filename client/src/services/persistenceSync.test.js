import test from 'node:test';
import assert from 'node:assert/strict';
import { syncRemoteProject } from './persistenceSync.js';

function makeStorage() {
  const values = new Map();
  return {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, String(value)),
  };
}

test('syncRemoteProject mirrors a project and its client review draft using a stable review ID', async () => {
  const calls = [];
  const project = {
    id: 'proj_demo_01',
    name: 'Bakery website',
    projectType: 'Website',
    requestText: 'Build a bakery website',
    analysis: { summary: 'Bakery project', requirements: [] },
    localDrafts: {
      reviewDecisions: { R1: 'ACCEPTED' },
      reviewNotes: { R1: 'Approved by client' },
      overallReviewNote: 'Proceed after payment clarification',
    },
  };
  await syncRemoteProject(project, {
    storage: makeStorage(),
    fetchImpl: async (url, init) => {
      calls.push({ url, init });
      const isReview = url.endsWith('/api/reviews');
      const payload = isReview
        ? { review: { id: 'review_proj_demo_01', projectId: project.id } }
        : { project: { id: project.id } };
      return {
        ok: true,
        status: isReview ? 201 : 200,
        async text() { return JSON.stringify(payload); },
      };
    },
  });

  assert.equal(calls.length, 2);
  assert.ok(calls[0].url.endsWith('/api/projects/proj_demo_01'));
  assert.equal(calls[0].init.method, 'PUT');
  assert.ok(calls[1].url.endsWith('/api/reviews'));
  assert.equal(calls[1].init.method, 'POST');
  const reviewBody = JSON.parse(calls[1].init.body);
  assert.equal(reviewBody.id, 'review_proj_demo_01');
  assert.deepEqual(reviewBody.reviewDecisions, { R1: 'ACCEPTED' });
  assert.deepEqual(reviewBody.reviewNotes, { R1: 'Approved by client' });
});

test('syncRemoteProject skips structured review creation when no review draft exists', async () => {
  const calls = [];
  await syncRemoteProject({
    id: 'proj_demo_02', name: 'Portfolio', requestText: 'Build portfolio', localDrafts: {},
  }, {
    storage: makeStorage(),
    fetchImpl: async (url, init) => {
      calls.push({ url, init });
      return { ok: true, status: 200, async text() { return JSON.stringify({ project: { id: 'proj_demo_02' } }); } };
    },
  });
  assert.equal(calls.length, 1);
  assert.ok(calls[0].url.endsWith('/api/projects/proj_demo_02'));
});

test('failed remote deletion is queued and retried before importing the workspace', async () => {
  const values = new Map();
  const storage = {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, String(value)),
    removeItem: (key) => values.delete(key),
  };
  const { deleteRemoteProjectWithRetry, flushPendingRemoteDeletions } = await import('./persistenceSync.js');
  const first = await deleteRemoteProjectWithRetry('proj_to_delete', {
    storage,
    fetchImpl: async () => ({
      ok: false,
      status: 503,
      async text() { return JSON.stringify({ error: 'Database offline', code: 'PERSISTENCE_NOT_CONFIGURED' }); },
    }),
  });
  assert.equal(first, false);

  let retried = false;
  const pending = await flushPendingRemoteDeletions({
    storage,
    fetchImpl: async (url, init) => {
      retried = true;
      assert.equal(init.method, 'DELETE');
      assert.ok(url.endsWith('/api/projects/proj_to_delete'));
      return { ok: true, status: 200, async text() { return JSON.stringify({ deleted: true }); } };
    },
  });
  assert.equal(retried, true);
  assert.equal(pending.size, 0);
  assert.equal(storage.getItem('briefready.persistence.pending-deletions.v1'), null);
});
