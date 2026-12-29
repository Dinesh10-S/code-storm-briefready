import { AppError } from '../errors.js';

const VALID_REVIEW_DECISIONS = new Set(['ACCEPTED', 'REJECTED', 'UNRESOLVED']);
const VALID_REVIEW_STATUSES = new Set(['DRAFT', 'PENDING', 'APPROVED', 'REJECTED', 'CHANGES_REQUESTED']);
const VALID_ANSWER_STATUSES = new Set(['ANSWERED', 'NEEDS_CLARIFICATION', 'DECLINED', 'PENDING']);

function isObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function decodeSegment(value) {
  try {
    return decodeURIComponent(value);
  } catch {
    throw new AppError('The requested resource identifier is malformed.', {
      status: 400,
      code: 'VALIDATION_ERROR',
    });
  }
}

function requireWorkspaceId(req) {
  const workspaceId = String(req.headers['x-workspace-id'] || '').trim();
  if (!/^[A-Za-z0-9_-]{8,128}$/.test(workspaceId)) {
    throw new AppError('A valid X-Workspace-Id header is required for workspace persistence.', {
      status: 400,
      code: 'WORKSPACE_ID_REQUIRED',
    });
  }
  return workspaceId;
}

function validateProjectInput(body, config, { partial = false } = {}) {
  if (!isObject(body)) {
    throw new AppError('Request body must be a JSON object.', {
      status: 400,
      code: 'VALIDATION_ERROR',
    });
  }
  const result = {};
  if (!partial || body.name !== undefined) {
    if (typeof body.name !== 'string' || body.name.trim().length < 2 || body.name.trim().length > 120) {
      throw new AppError('Project name must contain 2 to 120 characters.', {
        status: 400,
        code: 'VALIDATION_ERROR',
      });
    }
    result.name = body.name.trim();
  }
  if (!partial || body.projectType !== undefined) {
    if (body.projectType !== undefined && (typeof body.projectType !== 'string' || body.projectType.length > 80)) {
      throw new AppError('Project type must be a string of at most 80 characters.', {
        status: 400,
        code: 'VALIDATION_ERROR',
      });
    }
    result.projectType = body.projectType?.trim() || 'Website';
  }
  if (!partial || body.requestText !== undefined) {
    if (body.requestText !== undefined && typeof body.requestText !== 'string') {
      throw new AppError('Project requestText must be a string.', {
        status: 400,
        code: 'VALIDATION_ERROR',
      });
    }
    const requestText = body.requestText || '';
    if (requestText.length > (config.maxRequestTextChars || 20000)) {
      throw new AppError('Project request text exceeds the configured character limit.', {
        status: 400,
        code: 'VALIDATION_ERROR',
      });
    }
    result.requestText = requestText;
  }
  if (body.analysis !== undefined) {
    if (body.analysis !== null && !isObject(body.analysis)) {
      throw new AppError('Project analysis must be an object or null.', {
        status: 400,
        code: 'VALIDATION_ERROR',
      });
    }
    result.analysis = body.analysis;
  } else if (!partial) {
    result.analysis = null;
  }
  if (body.localDrafts !== undefined) {
    if (!isObject(body.localDrafts)) {
      throw new AppError('Project localDrafts must be an object.', {
        status: 400,
        code: 'VALIDATION_ERROR',
      });
    }
    result.localDrafts = body.localDrafts;
  } else if (!partial) {
    result.localDrafts = {};
  }
  return result;
}

async function readBody(req, readJsonBody, config) {
  const contentType = String(req.headers['content-type'] || '').toLowerCase();
  if (contentType && !contentType.includes('application/json')) {
    throw new AppError('Content-Type must be application/json.', {
      status: 400,
      code: 'VALIDATION_ERROR',
    });
  }
  return readJsonBody(req, config.maxPersistenceBodyBytes || config.maxBodyBytes);
}

function requireId(value, label = 'Resource') {
  if (!value || value.length > 160) {
    throw new AppError(`${label} identifier is invalid.`, {
      status: 400,
      code: 'VALIDATION_ERROR',
    });
  }
  return value;
}

function requireProjectExists(project) {
  if (!project) {
    throw new AppError('Project was not found in this workspace.', {
      status: 404,
      code: 'NOT_FOUND',
    });
  }
  return project;
}

/**
 * Handles workspace persistence endpoints. Returns true when the path belongs
 * to this router. The workspace ID is a browser-generated namespace, not auth.
 */
export async function handlePersistenceRoute({
  req,
  res,
  pathname,
  method,
  config,
  repository,
  readJsonBody,
  sendJson,
}) {
  const isPersistencePath =
    pathname === '/api/projects' || pathname.startsWith('/api/projects/') ||
    pathname === '/api/reviews' || pathname.startsWith('/api/reviews/') ||
    pathname.startsWith('/api/questions/');
  if (!isPersistencePath) return false;

  if (!repository) {
    const configured = Boolean(config.databaseUrl);
    throw new AppError(
      configured
        ? 'PostgreSQL is configured but currently unavailable. Check the connection, SSL settings and migration status, then restart the backend.'
        : 'Shared project persistence is not configured. Set DATABASE_URL to enable PostgreSQL storage.',
      {
        status: 503,
        code: configured ? 'PERSISTENCE_UNAVAILABLE' : 'PERSISTENCE_NOT_CONFIGURED',
      }
    );
  }

  const workspaceId = requireWorkspaceId(req);
  const segments = pathname.split('/').filter(Boolean).map(decodeSegment);
  const body = ['POST', 'PATCH', 'PUT'].includes(method)
    ? await readBody(req, readJsonBody, config)
    : null;

  // Projects collection
  if (segments.length === 2 && segments[1] === 'projects') {
    if (method === 'GET') {
      sendJson(res, 200, { projects: await repository.listProjects(workspaceId) });
      return true;
    }
    if (method === 'POST') {
      const input = validateProjectInput(body, config);
      if (body.id !== undefined) input.id = requireId(String(body.id), 'Project');
      const project = await repository.createProject(workspaceId, input);
      sendJson(res, 201, { project });
      return true;
    }
    throw new AppError('Method not allowed for /api/projects.', {
      status: 405,
      code: 'METHOD_NOT_ALLOWED',
    });
  }

  // Single project and nested project resources
  if (segments[1] === 'projects' && segments.length >= 3) {
    const projectId = requireId(segments[2], 'Project');
    if (segments.length === 3) {
      if (method === 'GET') {
        const project = requireProjectExists(await repository.getProject(workspaceId, projectId));
        sendJson(res, 200, { project });
        return true;
      }
      if (method === 'PATCH') {
        const patch = validateProjectInput(body, config, { partial: true });
        const project = requireProjectExists(await repository.updateProject(workspaceId, projectId, patch));
        sendJson(res, 200, { project });
        return true;
      }
      if (method === 'PUT') {
        const input = validateProjectInput(body, config);
        const project = await repository.upsertProject(workspaceId, projectId, input);
        sendJson(res, 200, { project });
        return true;
      }
      if (method === 'DELETE') {
        const deleted = await repository.deleteProject(workspaceId, projectId);
        if (!deleted) throw new AppError('Project was not found in this workspace.', { status: 404, code: 'NOT_FOUND' });
        sendJson(res, 200, { deleted: true, id: projectId });
        return true;
      }
    }

    if (segments[3] === 'versions' && segments.length === 4) {
      requireProjectExists(await repository.getProject(workspaceId, projectId));
      if (method === 'GET') {
        sendJson(res, 200, { versions: await repository.listVersions(workspaceId, projectId) });
        return true;
      }
      if (method === 'POST') {
        const label = typeof body.label === 'string' && body.label.trim()
          ? body.label.trim().slice(0, 120) : 'Checkpoint';
        const snapshot = body.snapshot === undefined ? undefined : body.snapshot;
        if (snapshot !== undefined && !isObject(snapshot)) {
          throw new AppError('Version snapshot must be a JSON object.', { status: 400, code: 'VALIDATION_ERROR' });
        }
        const id = body.id === undefined ? undefined : requireId(String(body.id), 'Version');
        const version = await repository.createVersion(workspaceId, projectId, { id, label, snapshot });
        if (!version) throw new AppError('Project was not found.', { status: 404, code: 'NOT_FOUND' });
        sendJson(res, 201, { version });
        return true;
      }
    }

    if (segments[3] === 'versions' && segments[5] === 'restore' && segments.length === 6 && method === 'POST') {
      const versionId = requireId(segments[4], 'Version');
      const project = await repository.restoreVersion(workspaceId, projectId, versionId);
      requireProjectExists(project);
      sendJson(res, 200, { project });
      return true;
    }

    if (segments[3] === 'decisions' && segments.length === 4 && method === 'POST') {
      requireProjectExists(await repository.getProject(workspaceId, projectId));
      if (typeof body.requirementId !== 'string' || !body.requirementId.trim() || typeof body.decision !== 'string' || !body.decision.trim()) {
        throw new AppError('requirementId and decision are required.', { status: 400, code: 'VALIDATION_ERROR' });
      }
      if (body.rationale !== undefined && typeof body.rationale !== 'string') {
        throw new AppError('rationale must be a string.', { status: 400, code: 'VALIDATION_ERROR' });
      }
      const project = await repository.saveDecision(workspaceId, projectId, {
        requirementId: body.requirementId.trim(),
        decision: body.decision.trim().toUpperCase(),
        rationale: (body.rationale || '').slice(0, 5000),
      });
      sendJson(res, 200, { project });
      return true;
    }

    if (segments[3] === 'activity' && segments.length === 4) {
      requireProjectExists(await repository.getProject(workspaceId, projectId));
      if (method === 'GET') {
        const limit = Math.min(200, Math.max(1, Number.parseInt(new URL(req.url, 'http://localhost').searchParams.get('limit') || '100', 10) || 100));
        sendJson(res, 200, { events: await repository.listEvents(workspaceId, projectId, limit) });
        return true;
      }
      if (method === 'POST') {
        if (typeof body.title !== 'string' || !body.title.trim()) {
          throw new AppError('Activity title is required.', { status: 400, code: 'VALIDATION_ERROR' });
        }
        const event = await repository.addEvent(workspaceId, projectId, {
          eventType: typeof body.type === 'string' ? body.type.slice(0, 80) : 'NOTE',
          title: body.title.trim().slice(0, 160),
          detail: typeof body.detail === 'string' ? body.detail.slice(0, 2000) : '',
          payload: isObject(body.payload) ? body.payload : {},
        });
        sendJson(res, 201, { event });
        return true;
      }
    }
  }

  // Client review drafts
  if (segments.length === 2 && segments[1] === 'reviews' && method === 'POST') {
    if (!body || typeof body.projectId !== 'string' || !body.projectId.trim()) {
      throw new AppError('projectId is required to create a review.', { status: 400, code: 'VALIDATION_ERROR' });
    }
    requireProjectExists(await repository.getProject(workspaceId, body.projectId.trim()));
    const reviewStatus = typeof body.status === 'string' ? body.status.toUpperCase() : 'DRAFT';
    if (!VALID_REVIEW_STATUSES.has(reviewStatus)) {
      throw new AppError('Review status is invalid.', { status: 400, code: 'VALIDATION_ERROR' });
    }
    const review = await repository.createReview(workspaceId, {
      id: body.id === undefined ? undefined : requireId(String(body.id), 'Review'),
      projectId: body.projectId.trim(),
      reviewDecisions: isObject(body.reviewDecisions) ? body.reviewDecisions : {},
      reviewNotes: isObject(body.reviewNotes) ? body.reviewNotes : {},
      overallReviewNote: typeof body.overallReviewNote === 'string' ? body.overallReviewNote.slice(0, 5000) : '',
      status: reviewStatus,
    });
    sendJson(res, 201, { review });
    return true;
  }

  if (segments.length === 4 && segments[1] === 'reviews' && segments[3] === 'decision' && method === 'PATCH') {
    const reviewId = requireId(segments[2], 'Review');
    if (typeof body.requirementId !== 'string' || !body.requirementId.trim() || !VALID_REVIEW_DECISIONS.has(String(body.decision || '').toUpperCase())) {
      throw new AppError('requirementId and a valid decision (ACCEPTED, REJECTED or UNRESOLVED) are required.', {
        status: 400,
        code: 'VALIDATION_ERROR',
      });
    }
    if (body.note !== undefined && typeof body.note !== 'string') {
      throw new AppError('note must be a string.', { status: 400, code: 'VALIDATION_ERROR' });
    }
    const review = await repository.updateReviewDecision(workspaceId, reviewId, {
      requirementId: body.requirementId.trim(),
      decision: String(body.decision).toUpperCase(),
      note: body.note === undefined ? undefined : body.note.slice(0, 5000),
    });
    if (!review) throw new AppError('Review was not found in this workspace.', { status: 404, code: 'NOT_FOUND' });
    sendJson(res, 200, { review });
    return true;
  }

  // Client answer to a clarification question
  if (segments.length === 4 && segments[1] === 'questions' && segments[3] === 'answer' && method === 'POST') {
    const questionId = requireId(segments[2], 'Question');
    if (typeof body.projectId !== 'string' || !body.projectId.trim() || typeof body.answer !== 'string' || !body.answer.trim()) {
      throw new AppError('projectId and a non-empty answer are required.', { status: 400, code: 'VALIDATION_ERROR' });
    }
    requireProjectExists(await repository.getProject(workspaceId, body.projectId.trim()));
    const status = typeof body.status === 'string' ? body.status.toUpperCase() : 'ANSWERED';
    if (!VALID_ANSWER_STATUSES.has(status)) {
      throw new AppError('Question answer status is invalid.', { status: 400, code: 'VALIDATION_ERROR' });
    }
    const answer = await repository.saveQuestionAnswer(workspaceId, body.projectId.trim(), questionId, {
      answer: body.answer.trim().slice(0, 10000),
      status,
    });
    sendJson(res, 200, { answer });
    return true;
  }

  throw new AppError(`Persistence endpoint ${pathname} not found.`, {
    status: 404,
    code: 'NOT_FOUND',
  });
}
