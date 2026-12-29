import test from 'node:test';
import assert from 'node:assert/strict';
import {
  listProjects,
  saveProject,
  renameProject,
  deleteProject,
  loadActiveSession,
  saveActiveSession,
  listVersions,
  saveVersion,
  migrateVersionsScope,
  mergeRemoteVersions,
  STORAGE_KEYS,
} from './storageService.js';
import {
  generatePdfBytes,
  generateDocxBytes,
} from '../utils/documentExporter.js';
import { formatReviewSummary } from '../utils/briefFormatter.js';

function createMemoryStorage(initial = {}) {
  const store = new Map(Object.entries(initial));
  return {
    getItem(key) {
      return store.has(key) ? store.get(key) : null;
    },
    setItem(key, val) {
      store.set(key, String(val));
    },
    removeItem(key) {
      store.delete(key);
    },
  };
}

const SAMPLE_ANALYSIS = {
  originalRequest: 'We need a bakery website to sell cakes and maybe accept online payments.',
  summary: 'Edited bakery brief summary for Sweet Crust.',
  requirements: [
    {
      id: 'R1',
      title: 'Edited Cake Catalog',
      status: 'CONFIRMED',
      evidence: 'sell cakes',
      reason: 'Explicitly requested cake sales.',
    },
    {
      id: 'R2',
      title: 'Online Payments',
      status: 'UNCLEAR',
      evidence: 'maybe accept online payments',
      reason: 'Client undecided.',
    },
    {
      id: 'R3',
      title: 'Hosting Setup',
      status: 'MISSING',
      evidence: '',
      reason: 'Not mentioned.',
    },
  ],
  clientQuestions: [
    { id: 'Q1', question: 'Which payment provider do you prefer?', relatedRequirementIds: ['R2'] },
  ],
  deliverables: [
    { id: 'D1', title: 'Storefront UI', done: true },
    { id: 'D2', title: 'Checkout Flow', done: false },
  ],
  assumptions: ['Client will supply cake photography.'],
  acceptanceCriteria: ['Catalog loads under 2 seconds on mobile.'],
};


test('mergeRemoteVersions merges server checkpoints by stable ID without duplicating entries', () => {
  const storage = createMemoryStorage();
  const local = saveVersion('proj_remote', {
    label: 'Local checkpoint',
    analysis: SAMPLE_ANALYSIS,
    projectType: 'Website',
    localDrafts: {},
  }, storage);

  const merged = mergeRemoteVersions('proj_remote', [
    {
      id: local.id,
      versionNumber: local.versionNumber,
      label: 'Server checkpoint',
      createdAt: '2026-12-29T00:00:00.000Z',
      projectType: 'E-commerce',
      analysisSnapshot: { ...SAMPLE_ANALYSIS, summary: 'Remote snapshot' },
      localDraftsSnapshot: { reviewDecisions: { R1: 'ACCEPTED' } },
    },
    {
      id: 'ver_remote_2',
      versionNumber: 2,
      label: 'Second checkpoint',
      createdAt: '2026-12-29T01:00:00.000Z',
      projectType: 'Website',
      analysisSnapshot: SAMPLE_ANALYSIS,
      localDraftsSnapshot: {},
    },
  ], storage);

  assert.equal(merged.length, 2);
  assert.equal(merged.find((item) => item.id === local.id).label, 'Server checkpoint');
  assert.equal(merged.find((item) => item.id === local.id).analysisSnapshot.summary, 'Remote snapshot');
  assert.equal(merged.find((item) => item.id === 'ver_remote_2').storageScope, 'remote');
});

test('storageService handles malformed localStorage data safely', () => {
  const corruptStorage = createMemoryStorage({
    [STORAGE_KEYS.PROJECTS]: '{invalid json!!!',
    [STORAGE_KEYS.ACTIVE_SESSION]: 'not-an-object',
    [STORAGE_KEYS.VERSIONS]: '[]',
  });

  assert.deepEqual(listProjects(corruptStorage), []);
  assert.equal(loadActiveSession(corruptStorage), null);
  assert.deepEqual(listVersions('current-session', corruptStorage), []);
});

test('storageService saves, opens, renames, updates, and deletes local projects', () => {
  const storage = createMemoryStorage();

  const saved = saveProject(
    {
      name: 'Sweet Crust Website',
      projectType: 'E-commerce',
      requestText: SAMPLE_ANALYSIS.originalRequest,
      analysis: SAMPLE_ANALYSIS,
      localDrafts: {
        dependencies: [
          {
            id: 'dep_1',
            fromRequirementId: 'R2',
            relationType: 'DEPENDS_ON',
            toRequirementId: 'R1',
            note: 'Checkout links to catalog',
          },
        ],
      },
    },
    storage
  );

  assert.ok(saved.id.startsWith('proj_'));
  assert.equal(saved.storageScope, 'local');
  assert.equal(listProjects(storage).length, 1);

  const renamed = renameProject(saved.id, 'Sweet Crust Portal v2', storage);
  assert.equal(renamed.name, 'Sweet Crust Portal v2');
  assert.equal(listProjects(storage)[0].name, 'Sweet Crust Portal v2');

  saveActiveSession(
    {
      activeProjectId: saved.id,
      activeProjectName: renamed.name,
      projectType: 'E-commerce',
      requestText: SAMPLE_ANALYSIS.originalRequest,
      analysis: SAMPLE_ANALYSIS,
      localDrafts: saved.localDrafts,
    },
    storage
  );

  const restoredSession = loadActiveSession(storage);
  assert.equal(restoredSession.activeProjectId, saved.id);
  assert.equal(restoredSession.localDrafts.dependencies.length, 1);

  const remaining = deleteProject(saved.id, storage);
  assert.equal(remaining.length, 0);
});

test('storageService manages separate local versions and scope migration', () => {
  const storage = createMemoryStorage();

  const v1 = saveVersion(
    'current-session',
    {
      label: 'Initial capture',
      analysis: SAMPLE_ANALYSIS,
      projectType: 'Website',
    },
    storage
  );
  const v2 = saveVersion(
    'current-session',
    {
      label: 'Updated summary',
      analysis: { ...SAMPLE_ANALYSIS, summary: 'Second revision summary' },
      projectType: 'Website',
    },
    storage
  );

  assert.equal(v1.versionNumber, 1);
  assert.equal(v2.versionNumber, 2);

  migrateVersionsScope('current-session', 'proj_abc', storage);
  assert.equal(listVersions('current-session', storage).length, 0);
  const migrated = listVersions('proj_abc', storage);
  assert.equal(migrated.length, 2);
  assert.equal(migrated[0].versionNumber, 2);
  assert.equal(migrated[1].summary, 'Edited bakery brief summary for Sweet Crust.');
});

test('generatePdfBytes produces valid %PDF- bytes containing all brief sections', () => {
  const { bytes, filename } = generatePdfBytes(SAMPLE_ANALYSIS, {
    projectName: 'Sweet Crust Bakery',
    projectType: 'E-commerce',
  });

  assert.equal(filename, 'sweet-crust-bakery.pdf');
  assert.ok(bytes instanceof Uint8Array);
  assert.ok(bytes.byteLength > 1000);

  const header = new TextDecoder('latin1').decode(bytes.slice(0, 8));
  assert.ok(header.startsWith('%PDF-'));

  const fullText = new TextDecoder('latin1').decode(bytes);
  assert.match(fullText, /Sweet Crust Bakery/);
  assert.match(fullText, /Edited Cake Catalog/);
  assert.match(fullText, /sell cakes/);
  assert.match(fullText, /Storefront UI/);
  assert.match(fullText, /Client will supply cake photography/);
  assert.match(fullText, /\/Subtype\s*\/Image/);
});

test('generateDocxBytes produces valid PK ZIP OOXML bytes containing edited brief content', async () => {
  const { bytes, filename } = await generateDocxBytes(SAMPLE_ANALYSIS, {
    projectName: 'Sweet Crust Bakery',
    projectType: 'E-commerce',
  });

  assert.equal(filename, 'sweet-crust-bakery.docx');
  assert.ok(bytes instanceof Uint8Array);
  assert.ok(bytes.byteLength > 2000);

  // Valid ZIP local file header "PK\x03\x04"
  assert.equal(bytes[0], 0x50);
  assert.equal(bytes[1], 0x4b);
  assert.equal(bytes[2], 0x03);
  assert.equal(bytes[3], 0x04);

  const latinText = new TextDecoder('latin1').decode(bytes);
  assert.match(latinText, /word\/document\.xml/);
  assert.match(latinText, /word\/media\/[^\s]+\.(?:jpg|jpeg)/);
});

test('formatReviewSummary builds a clearly labelled local review draft summary', () => {
  const summary = formatReviewSummary(SAMPLE_ANALYSIS, {
    projectName: 'Sweet Crust Bakery',
    reviewDecisions: { R1: 'ACCEPTED', R2: 'REJECTED', Q1: 'ACCEPTED' },
    reviewNotes: { R1: 'Approved for Phase 1' },
    overallReviewNote: 'Ready for developer kickoff.',
  });

  assert.match(summary, /LOCAL REVIEW DRAFT ONLY/);
  assert.match(summary, /Accepted: 2 \| Unresolved: 1 \| Rejected: 1/);
  assert.match(summary, /\[R1\] Edited Cake Catalog \| Scope: CONFIRMED \| Local Decision: ACCEPTED/);
  assert.match(summary, /Note: Approved for Phase 1/);
  assert.match(summary, /Ready for developer kickoff\./);
});
