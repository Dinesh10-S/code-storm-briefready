import test from 'node:test';
import assert from 'node:assert/strict';
import {
  WORKSPACE_STORAGE_KEY,
  getWorkspaceId,
  listRemoteProjects,
  persistenceRequest,
  createRemoteVersion,
} from './persistenceApi.js';

function makeStorage() {
  const data = new Map();
  return {
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => data.set(key, String(value)),
  };
}

test('workspace ID is generated once and reused from local storage', () => {
  const storage = makeStorage();
  const first = getWorkspaceId({ storage });
  const second = getWorkspaceId({ storage });
  assert.equal(first, second);
  assert.match(first, /^ws_[A-Za-z0-9_-]+$/);
  assert.equal(storage.getItem(WORKSPACE_STORAGE_KEY), first);
});

test('remote project requests include workspace isolation header', async () => {
  const storage = makeStorage();
  let seenUrl = '';
  let seenInit = null;
  const result = await listRemoteProjects({
    storage,
    baseUrl: 'https://api.example.test/',
    fetchImpl: async (url, init) => {
      seenUrl = url;
      seenInit = init;
      return { ok: true, status: 200, async text() { return JSON.stringify({ projects: [] }); } };
    },
  });
  assert.equal(seenUrl, 'https://api.example.test/api/projects');
  assert.equal(seenInit.headers['X-Workspace-Id'], getWorkspaceId({ storage }));
  assert.deepEqual(result.projects, []);
});

test('persistence request sends JSON and reports structured backend failures', async () => {
  const storage = makeStorage();
  let seen = null;
  await createRemoteVersion('proj_1', { label: 'Checkpoint' }, {
    storage,
    fetchImpl: async (url, init) => {
      seen = { url, init };
      return { ok: true, status: 201, async text() { return JSON.stringify({ version: { id: 'ver_1' } }); } };
    },
  });
  assert.equal(seen.init.method, 'POST');
  assert.deepEqual(JSON.parse(seen.init.body), { label: 'Checkpoint' });
  assert.equal(seen.init.headers['Content-Type'], 'application/json');

  await assert.rejects(
    () => persistenceRequest('projects', {
      storage,
      fetchImpl: async () => ({
        ok: false,
        status: 503,
        async text() { return JSON.stringify({ error: 'DB unavailable', code: 'PERSISTENCE_NOT_CONFIGURED' }); },
      }),
    }),
    (error) => error.code === 'PERSISTENCE_NOT_CONFIGURED' && error.status === 503 && error.message === 'DB unavailable'
  );
});
