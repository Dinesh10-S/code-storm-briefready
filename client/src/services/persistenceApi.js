import { ApiError, getApiBaseUrl } from './api.js';

const WORKSPACE_STORAGE_KEY = 'briefready.workspace-id.v1';
const DEFAULT_TIMEOUT_MS = 12000;
let inMemoryWorkspaceId = '';

function makeWorkspaceId() {
  const id = typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
    ? crypto.randomUUID()
    : `${Date.now().toString(36)}_${Math.random().toString(36).slice(2)}_${Math.random().toString(36).slice(2)}`;
  return `ws_${id}`;
}

/**
 * Stable anonymous workspace namespace for server-side project isolation.
 * This is NOT authentication. Do not use it as a substitute for user accounts
 * or authorization in a production multi-user deployment.
 */
export function getWorkspaceId({ storage } = {}) {
  let target = storage;
  if (target === undefined) {
    try {
      target = typeof window !== 'undefined' ? window.localStorage : null;
    } catch {
      target = null;
    }
  }
  if (!target) {
    if (!inMemoryWorkspaceId) inMemoryWorkspaceId = makeWorkspaceId();
    return inMemoryWorkspaceId;
  }

  try {
    const existing = target.getItem(WORKSPACE_STORAGE_KEY);
    if (typeof existing === 'string' && /^[A-Za-z0-9_-]{8,128}$/.test(existing)) return existing;
    const created = makeWorkspaceId();
    target.setItem(WORKSPACE_STORAGE_KEY, created);
    return created;
  } catch {
    if (!inMemoryWorkspaceId) inMemoryWorkspaceId = makeWorkspaceId();
    return inMemoryWorkspaceId;
  }
}

export async function persistenceRequest(
  path,
  {
    method = 'GET',
    body,
    fetchImpl = fetch,
    baseUrl,
    workspaceId,
    storage,
    timeoutMs = DEFAULT_TIMEOUT_MS,
    signal,
  } = {}
) {
  const cleanedPath = typeof path === 'string' ? path.replace(/^\/+/, '') : '';
  if (!cleanedPath || cleanedPath.includes('..')) {
    throw new ApiError('A valid persistence API path is required.', { code: 'VALIDATION_ERROR' });
  }

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);
  const onAbort = () => controller.abort();
  if (signal) {
    if (signal.aborted) {
      clearTimeout(timeoutId);
      throw new ApiError('Persistence request was cancelled.', { code: 'ABORTED' });
    }
    signal.addEventListener('abort', onAbort, { once: true });
  }

  let response;
  try {
    const headers = {
      Accept: 'application/json',
      'X-Workspace-Id': workspaceId || getWorkspaceId({ storage }),
    };
    const init = { method, headers, signal: controller.signal };
    if (body !== undefined) {
      headers['Content-Type'] = 'application/json';
      init.body = JSON.stringify(body);
    }
    response = await fetchImpl(`${getApiBaseUrl(baseUrl)}/api/${cleanedPath}`, init);
  } catch (error) {
    if (error?.name === 'AbortError') {
      throw new ApiError('The workspace request timed out or was cancelled.', {
        code: signal?.aborted ? 'ABORTED' : 'TIMEOUT_ERROR',
        cause: error,
      });
    }
    throw new ApiError('Unable to reach the BriefReady workspace API.', {
      code: 'NETWORK_ERROR',
      cause: error,
    });
  } finally {
    clearTimeout(timeoutId);
    signal?.removeEventListener('abort', onAbort);
  }

  const raw = await response.text();
  let payload = null;
  try {
    payload = raw.trim() ? JSON.parse(raw) : null;
  } catch (error) {
    throw new ApiError('The workspace API returned invalid JSON.', {
      code: 'INVALID_JSON', status: response.status, cause: error,
    });
  }

  if (!response.ok) {
    const message = typeof payload?.error === 'string'
      ? payload.error
      : `Workspace API request failed with HTTP ${response.status}.`;
    throw new ApiError(message, {
      code: typeof payload?.code === 'string' ? payload.code : 'HTTP_ERROR',
      status: response.status,
      details: Array.isArray(payload?.details) ? payload.details : null,
    });
  }

  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    throw new ApiError('The workspace API returned an unexpected response format.', {
      code: 'INVALID_RESPONSE', status: response.status,
    });
  }
  return payload;
}

export const listRemoteProjects = (options = {}) =>
  persistenceRequest('projects', options);

export const createRemoteProject = (project, options = {}) =>
  persistenceRequest('projects', { ...options, method: 'POST', body: project });

export const getRemoteProject = (projectId, options = {}) =>
  persistenceRequest(`projects/${encodeURIComponent(projectId)}`, options);

export const updateRemoteProject = (projectId, patch, options = {}) =>
  persistenceRequest(`projects/${encodeURIComponent(projectId)}`, { ...options, method: 'PATCH', body: patch });

export const upsertRemoteProject = (projectId, project, options = {}) =>
  persistenceRequest(`projects/${encodeURIComponent(projectId)}`, { ...options, method: 'PUT', body: project });

export const deleteRemoteProject = (projectId, options = {}) =>
  persistenceRequest(`projects/${encodeURIComponent(projectId)}`, { ...options, method: 'DELETE' });

export const listRemoteVersions = (projectId, options = {}) =>
  persistenceRequest(`projects/${encodeURIComponent(projectId)}/versions`, options);

export const createRemoteVersion = (projectId, version, options = {}) =>
  persistenceRequest(`projects/${encodeURIComponent(projectId)}/versions`, { ...options, method: 'POST', body: version });

export const restoreRemoteVersion = (projectId, versionId, options = {}) =>
  persistenceRequest(`projects/${encodeURIComponent(projectId)}/versions/${encodeURIComponent(versionId)}/restore`, {
    ...options, method: 'POST', body: {},
  });

export const createRemoteReview = (review, options = {}) =>
  persistenceRequest('reviews', { ...options, method: 'POST', body: review });

export const updateRemoteReviewDecision = (reviewId, decision, options = {}) =>
  persistenceRequest(`reviews/${encodeURIComponent(reviewId)}/decision`, {
    ...options, method: 'PATCH', body: decision,
  });

export const saveRemoteQuestionAnswer = (questionId, answer, options = {}) =>
  persistenceRequest(`questions/${encodeURIComponent(questionId)}/answer`, {
    ...options, method: 'POST', body: answer,
  });

export const saveRemoteRequirementDecision = (projectId, decision, options = {}) =>
  persistenceRequest(`projects/${encodeURIComponent(projectId)}/decisions`, {
    ...options, method: 'POST', body: decision,
  });

export const listRemoteActivity = (projectId, { limit, ...options } = {}) => {
  const query = Number.isInteger(limit) ? `?limit=${Math.min(200, Math.max(1, limit))}` : '';
  return persistenceRequest(`projects/${encodeURIComponent(projectId)}/activity${query}`, options);
};

export const createRemoteActivity = (projectId, event, options = {}) =>
  persistenceRequest(`projects/${encodeURIComponent(projectId)}/activity`, {
    ...options, method: 'POST', body: event,
  });

export { WORKSPACE_STORAGE_KEY };
