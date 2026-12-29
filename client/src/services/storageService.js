const KEYS = {
  PROJECTS: 'briefready.projects.v1',
  ACTIVE_SESSION: 'briefready.active_session.v1',
  VERSIONS: 'briefready.versions.v1',
};

export const DEFAULT_LOCAL_DRAFTS = {
  dependencies: [],
  impactNotes: {
    design: '',
    data: '',
    cost: '',
    schedule: '',
    integrations: '',
  },
  reviewDecisions: {},
  reviewNotes: {},
  overallReviewNote: '',
  questionNotes: {},
  // Additive Phase 2–4 local workspace drafts (never alters existing stored keys)
  decisionLedger: {},
  intentEvents: [],
  acknowledgedRisks: {},
  acceptanceDrafts: {},
  testCases: {},
  suggestionDecisions: {},
  baselineSnapshot: null,
};

function getSafeStorage(overrideStorage) {
  if (overrideStorage !== undefined) return overrideStorage;
  if (typeof window !== 'undefined' && window.localStorage) {
    return window.localStorage;
  }
  return null;
}

function readJson(key, fallback, storageOverride) {
  const storage = getSafeStorage(storageOverride);
  if (!storage) return fallback;
  try {
    const raw = storage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}

function writeJson(key, value, storageOverride) {
  const storage = getSafeStorage(storageOverride);
  if (!storage) return false;
  try {
    storage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

export function createStableId(prefix = 'id') {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID()}`;
  }
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

export function cloneData(value) {
  if (value === null || value === undefined) return value;
  return JSON.parse(JSON.stringify(value));
}

export function normalizeLocalDrafts(raw) {
  const src = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
  const impactSrc =
    src.impactNotes && typeof src.impactNotes === 'object' && !Array.isArray(src.impactNotes)
      ? src.impactNotes
      : {};

  return {
    dependencies: Array.isArray(src.dependencies)
      ? src.dependencies.filter(
          (d) =>
            d &&
            typeof d === 'object' &&
            typeof d.fromRequirementId === 'string' &&
            typeof d.toRequirementId === 'string'
        )
      : [],
    impactNotes: {
      design: typeof impactSrc.design === 'string' ? impactSrc.design : '',
      data: typeof impactSrc.data === 'string' ? impactSrc.data : '',
      cost: typeof impactSrc.cost === 'string' ? impactSrc.cost : '',
      schedule: typeof impactSrc.schedule === 'string' ? impactSrc.schedule : '',
      integrations: typeof impactSrc.integrations === 'string' ? impactSrc.integrations : '',
    },
    reviewDecisions:
      src.reviewDecisions &&
      typeof src.reviewDecisions === 'object' &&
      !Array.isArray(src.reviewDecisions)
        ? { ...src.reviewDecisions }
        : {},
    reviewNotes:
      src.reviewNotes && typeof src.reviewNotes === 'object' && !Array.isArray(src.reviewNotes)
        ? { ...src.reviewNotes }
        : {},
    overallReviewNote: typeof src.overallReviewNote === 'string' ? src.overallReviewNote : '',
    questionNotes:
      src.questionNotes &&
      typeof src.questionNotes === 'object' &&
      !Array.isArray(src.questionNotes)
        ? { ...src.questionNotes }
        : {},
    decisionLedger:
      src.decisionLedger &&
      typeof src.decisionLedger === 'object' &&
      !Array.isArray(src.decisionLedger)
        ? { ...src.decisionLedger }
        : {},
    intentEvents: Array.isArray(src.intentEvents)
      ? src.intentEvents.filter((ev) => ev && typeof ev === 'object' && typeof ev.title === 'string')
      : [],
    acknowledgedRisks:
      src.acknowledgedRisks &&
      typeof src.acknowledgedRisks === 'object' &&
      !Array.isArray(src.acknowledgedRisks)
        ? { ...src.acknowledgedRisks }
        : {},
    acceptanceDrafts:
      src.acceptanceDrafts &&
      typeof src.acceptanceDrafts === 'object' &&
      !Array.isArray(src.acceptanceDrafts)
        ? { ...src.acceptanceDrafts }
        : {},
    testCases:
      src.testCases &&
      typeof src.testCases === 'object' &&
      !Array.isArray(src.testCases)
        ? { ...src.testCases }
        : {},
    suggestionDecisions:
      src.suggestionDecisions &&
      typeof src.suggestionDecisions === 'object' &&
      !Array.isArray(src.suggestionDecisions)
        ? { ...src.suggestionDecisions }
        : {},
    baselineSnapshot:
      src.baselineSnapshot &&
      typeof src.baselineSnapshot === 'object' &&
      !Array.isArray(src.baselineSnapshot)
        ? src.baselineSnapshot
        : null,
  };
}

function isValidProjectRecord(item) {
  return (
    item &&
    typeof item === 'object' &&
    !Array.isArray(item) &&
    typeof item.id === 'string' &&
    item.id.trim().length > 0 &&
    typeof item.name === 'string'
  );
}

/**
 * List all locally saved projects sorted by updatedAt descending.
 * Safely skips malformed entries.
 */
export function listProjects(storageOverride) {
  const raw = readJson(KEYS.PROJECTS, [], storageOverride);
  if (!Array.isArray(raw)) return [];

  return raw
    .filter(isValidProjectRecord)
    .map((p) => ({
      id: p.id,
      name: p.name.trim() || 'Untitled Project',
      projectType: typeof p.projectType === 'string' ? p.projectType : 'Website',
      requestText: typeof p.requestText === 'string' ? p.requestText : '',
      analysis: p.analysis && typeof p.analysis === 'object' ? p.analysis : null,
      localDrafts: normalizeLocalDrafts(p.localDrafts),
      createdAt: typeof p.createdAt === 'string' ? p.createdAt : new Date().toISOString(),
      updatedAt: typeof p.updatedAt === 'string' ? p.updatedAt : new Date().toISOString(),
      storageScope: 'local',
    }))
    .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());
}

export function getProjectById(projectId, storageOverride) {
  if (!projectId) return null;
  return listProjects(storageOverride).find((p) => p.id === projectId) || null;
}

/**
 * Save a new local project or update an existing one by ID.
 */
export function saveProject(
  { id, name, projectType = 'Website', requestText = '', analysis = null, localDrafts },
  storageOverride
) {
  const cleanedName = typeof name === 'string' ? name.trim() : '';
  if (!cleanedName) {
    throw new Error('Please enter a project name before saving.');
  }

  const now = new Date().toISOString();
  const projects = listProjects(storageOverride);
  const existingIndex = id ? projects.findIndex((p) => p.id === id) : -1;

  let savedRecord;
  if (existingIndex >= 0) {
    const existing = projects[existingIndex];
    savedRecord = {
      ...existing,
      name: cleanedName,
      projectType: projectType || existing.projectType,
      requestText,
      analysis: cloneData(analysis),
      localDrafts: normalizeLocalDrafts(localDrafts),
      updatedAt: now,
      storageScope: 'local',
    };
    projects[existingIndex] = savedRecord;
  } else {
    savedRecord = {
      id: id && typeof id === 'string' && id.trim() ? id.trim() : createStableId('proj'),
      name: cleanedName,
      projectType,
      requestText,
      analysis: cloneData(analysis),
      localDrafts: normalizeLocalDrafts(localDrafts),
      createdAt: now,
      updatedAt: now,
      storageScope: 'local',
    };
    projects.unshift(savedRecord);
  }

  const ok = writeJson(KEYS.PROJECTS, projects, storageOverride);
  if (!ok) {
    throw new Error('Unable to write project to browser local storage.');
  }
  return savedRecord;
}

export function renameProject(projectId, nextName, storageOverride) {
  const cleaned = typeof nextName === 'string' ? nextName.trim() : '';
  if (!cleaned) {
    throw new Error('Project name cannot be empty.');
  }

  const projects = listProjects(storageOverride);
  const idx = projects.findIndex((p) => p.id === projectId);
  if (idx === -1) {
    throw new Error('Saved project could not be found.');
  }

  const updated = {
    ...projects[idx],
    name: cleaned,
    updatedAt: new Date().toISOString(),
  };
  projects[idx] = updated;
  writeJson(KEYS.PROJECTS, projects, storageOverride);
  return updated;
}

export function deleteProject(projectId, storageOverride) {
  const projects = listProjects(storageOverride);
  const next = projects.filter((p) => p.id !== projectId);
  writeJson(KEYS.PROJECTS, next, storageOverride);

  // Also clean up versions scoped to this project
  const allVersions = readJson(KEYS.VERSIONS, {}, storageOverride);
  if (allVersions && typeof allVersions === 'object' && !Array.isArray(allVersions)) {
    if (projectId in allVersions) {
      delete allVersions[projectId];
      writeJson(KEYS.VERSIONS, allVersions, storageOverride);
    }
  }
  return next;
}

/**
 * Active working session draft persistence so browser refreshes preserve edits.
 */
export function loadActiveSession(storageOverride) {
  const raw = readJson(KEYS.ACTIVE_SESSION, null, storageOverride);
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return null;
  }

  return {
    activeProjectId: typeof raw.activeProjectId === 'string' ? raw.activeProjectId : null,
    activeProjectName: typeof raw.activeProjectName === 'string' ? raw.activeProjectName : '',
    projectType: typeof raw.projectType === 'string' ? raw.projectType : 'Website',
    requestText: typeof raw.requestText === 'string' ? raw.requestText : '',
    analysis: raw.analysis && typeof raw.analysis === 'object' ? raw.analysis : null,
    localDrafts: normalizeLocalDrafts(raw.localDrafts),
    updatedAt: typeof raw.updatedAt === 'string' ? raw.updatedAt : null,
  };
}

export function saveActiveSession(session, storageOverride) {
  return writeJson(
    KEYS.ACTIVE_SESSION,
    {
      activeProjectId: session.activeProjectId || null,
      activeProjectName: session.activeProjectName || '',
      projectType: session.projectType || 'Website',
      requestText: session.requestText || '',
      analysis: session.analysis || null,
      localDrafts: normalizeLocalDrafts(session.localDrafts),
      updatedAt: new Date().toISOString(),
    },
    storageOverride
  );
}

export function clearActiveSession(storageOverride) {
  const storage = getSafeStorage(storageOverride);
  if (!storage) return;
  try {
    storage.removeItem(KEYS.ACTIVE_SESSION);
  } catch {
    // ignore cleanly
  }
}

/**
 * Local Version History stored separately from the currently edited draft.
 */
export function listVersions(scopeKey = 'current-session', storageOverride) {
  const all = readJson(KEYS.VERSIONS, {}, storageOverride);
  if (!all || typeof all !== 'object' || Array.isArray(all)) return [];
  const entries = all[scopeKey];
  if (!Array.isArray(entries)) return [];

  return entries
    .filter(
      (v) =>
        v &&
        typeof v === 'object' &&
        typeof v.id === 'string' &&
        typeof v.versionNumber === 'number' &&
        v.analysisSnapshot &&
        typeof v.analysisSnapshot === 'object'
    )
    .sort((a, b) => b.versionNumber - a.versionNumber);
}

export function saveVersion(
  scopeKey = 'current-session',
  { label = '', analysis, projectType = 'Website', localDrafts },
  storageOverride
) {
  if (!analysis || typeof analysis !== 'object') {
    throw new Error('Analyze a request before saving a version snapshot.');
  }

  const all = readJson(KEYS.VERSIONS, {}, storageOverride);
  const safeMap = all && typeof all === 'object' && !Array.isArray(all) ? { ...all } : {};
  const existing = Array.isArray(safeMap[scopeKey]) ? safeMap[scopeKey] : [];
  const maxVersion = existing.reduce(
    (max, item) => (typeof item?.versionNumber === 'number' && item.versionNumber > max ? item.versionNumber : max),
    0
  );

  const nextVersionNumber = maxVersion + 1;
  const record = {
    id: createStableId('ver'),
    versionNumber: nextVersionNumber,
    label: typeof label === 'string' && label.trim() ? label.trim() : `Version ${nextVersionNumber}`,
    savedAt: new Date().toISOString(),
    summary: typeof analysis.summary === 'string' ? analysis.summary : '',
    projectType,
    analysisSnapshot: cloneData(analysis),
    localDraftsSnapshot: normalizeLocalDrafts(localDrafts),
    storageScope: 'local',
  };

  safeMap[scopeKey] = [record, ...existing];
  const ok = writeJson(KEYS.VERSIONS, safeMap, storageOverride);
  if (!ok) {
    throw new Error('Unable to save version snapshot to browser local storage.');
  }
  return record;
}

/** Merge persisted server snapshots into the local version cache by stable ID. */
export function mergeRemoteVersions(scopeKey, remoteVersions, storageOverride) {
  if (!scopeKey || !Array.isArray(remoteVersions) || remoteVersions.length === 0) {
    return listVersions(scopeKey, storageOverride);
  }
  const all = readJson(KEYS.VERSIONS, {}, storageOverride);
  const safeMap = all && typeof all === 'object' && !Array.isArray(all) ? { ...all } : {};
  const current = Array.isArray(safeMap[scopeKey]) ? [...safeMap[scopeKey]] : [];

  for (const remote of remoteVersions) {
    if (
      !remote || typeof remote.id !== 'string' ||
      typeof remote.versionNumber !== 'number' ||
      !remote.analysisSnapshot || typeof remote.analysisSnapshot !== 'object'
    ) continue;

    const normalized = {
      id: remote.id,
      versionNumber: remote.versionNumber,
      label: typeof remote.label === 'string' ? remote.label : `Version ${remote.versionNumber}`,
      savedAt: typeof remote.createdAt === 'string' ? remote.createdAt : new Date().toISOString(),
      summary: typeof remote.analysisSnapshot.summary === 'string' ? remote.analysisSnapshot.summary : '',
      projectType: typeof remote.projectType === 'string' ? remote.projectType : 'Website',
      analysisSnapshot: cloneData(remote.analysisSnapshot),
      localDraftsSnapshot: normalizeLocalDrafts(remote.localDraftsSnapshot),
      storageScope: 'remote',
    };
    const existingIndex = current.findIndex((item) => item?.id === normalized.id);
    if (existingIndex >= 0) current[existingIndex] = normalized;
    else current.push(normalized);
  }

  safeMap[scopeKey] = current;
  writeJson(KEYS.VERSIONS, safeMap, storageOverride);
  return listVersions(scopeKey, storageOverride);
}

export function migrateVersionsScope(fromKey, toKey, storageOverride) {
  if (!fromKey || !toKey || fromKey === toKey) return;
  const all = readJson(KEYS.VERSIONS, {}, storageOverride);
  if (!all || typeof all !== 'object' || Array.isArray(all)) return;

  const sourceList = Array.isArray(all[fromKey]) ? all[fromKey] : [];
  if (sourceList.length === 0) return;

  const destList = Array.isArray(all[toKey]) ? all[toKey] : [];
  const merged = [...destList, ...sourceList];
  all[toKey] = merged;
  delete all[fromKey];
  writeJson(KEYS.VERSIONS, all, storageOverride);
}

export { KEYS as STORAGE_KEYS };
