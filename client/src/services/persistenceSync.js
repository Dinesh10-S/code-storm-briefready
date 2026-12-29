import { createRemoteReview, deleteRemoteProject, upsertRemoteProject } from './persistenceApi.js';

const pendingByProject = new Map();
const PENDING_DELETIONS_KEY = 'briefready.persistence.pending-deletions.v1';

function toPersistenceRecord(project) {
  return {
    id: project.id,
    name: project.name,
    projectType: project.projectType || 'Website',
    requestText: project.requestText || '',
    analysis: project.analysis ?? null,
    localDrafts: project.localDrafts || {},
  };
}

/** Serialize snapshot writes per project so a slower earlier save cannot overwrite a newer one. */
async function syncRemoteReview(project, options = {}) {
  const drafts = project?.localDrafts || {};
  const reviewDecisions = drafts.reviewDecisions && typeof drafts.reviewDecisions === 'object'
    ? drafts.reviewDecisions : {};
  const reviewNotes = drafts.reviewNotes && typeof drafts.reviewNotes === 'object'
    ? drafts.reviewNotes : {};
  const overallReviewNote = typeof drafts.overallReviewNote === 'string'
    ? drafts.overallReviewNote : '';
  const hasReviewData = Object.keys(reviewDecisions).length > 0
    || Object.keys(reviewNotes).length > 0
    || Boolean(overallReviewNote.trim());

  if (!hasReviewData) return null;

  // A stable project-scoped ID makes this endpoint an idempotent snapshot sync,
  // not a new review row on every autosave.
  const reviewId = `review_${String(project.id).slice(0, 150)}`;
  return createRemoteReview({
    id: reviewId,
    projectId: project.id,
    reviewDecisions,
    reviewNotes,
    overallReviewNote,
    status: 'DRAFT',
  }, options);
}

export function syncRemoteProject(project, options = {}) {
  if (!project?.id || !project?.name) {
    return Promise.reject(new Error('A saved project with an ID and name is required for remote sync.'));
  }
  const key = project.id;
  const previous = pendingByProject.get(key) || Promise.resolve();
  const next = previous
    .catch(() => undefined)
    .then(async () => {
      const result = await upsertRemoteProject(key, toPersistenceRecord(project), options);
      await syncRemoteReview(project, options);
      return result;
    });
  pendingByProject.set(key, next);
  return next.finally(() => {
    if (pendingByProject.get(key) === next) pendingByProject.delete(key);
  });
}


function resolveStorage(storageOverride) {
  if (storageOverride !== undefined) return storageOverride;
  try {
    return typeof window !== 'undefined' ? window.localStorage : null;
  } catch {
    return null;
  }
}

function readPendingDeletions(storage) {
  if (!storage) return [];
  try {
    const value = JSON.parse(storage.getItem(PENDING_DELETIONS_KEY) || '[]');
    return Array.isArray(value) ? value.filter((item) => typeof item === 'string') : [];
  } catch {
    return [];
  }
}

function writePendingDeletions(ids, storage) {
  if (!storage) return;
  try {
    if (ids.length) storage.setItem(PENDING_DELETIONS_KEY, JSON.stringify([...new Set(ids)]));
    else storage.removeItem(PENDING_DELETIONS_KEY);
  } catch {
    // If browser storage is unavailable, local deletion still completes; the stale
    // remote copy may need manual cleanup after connectivity is restored.
  }
}

/** Delete immediately when the API is reachable; queue a tombstone for retry otherwise. */
export async function deleteRemoteProjectWithRetry(projectId, options = {}) {
  if (!projectId) return true;
  const storage = resolveStorage(options.storage);
  try {
    await deleteRemoteProject(projectId, options);
    writePendingDeletions(readPendingDeletions(storage).filter((id) => id !== projectId), storage);
    return true;
  } catch (error) {
    if (error?.status === 404) {
      writePendingDeletions(readPendingDeletions(storage).filter((id) => id !== projectId), storage);
      return true;
    }
    writePendingDeletions([...readPendingDeletions(storage), projectId], storage);
    return false;
  }
}

/** Retry queued deletions before remote projects are imported at application startup. */
export async function flushPendingRemoteDeletions(options = {}) {
  const storage = resolveStorage(options.storage);
  const pending = readPendingDeletions(storage);
  const remaining = [];
  for (const projectId of pending) {
    try {
      await deleteRemoteProject(projectId, options);
    } catch (error) {
      if (error?.status !== 404) remaining.push(projectId);
    }
  }
  writePendingDeletions(remaining, storage);
  return new Set(remaining);
}
