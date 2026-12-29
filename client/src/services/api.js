const ALLOWED_STATUSES = ['CONFIRMED', 'UNCLEAR', 'MISSING'];
const DEFAULT_TIMEOUT_MS = 35000;
const MAX_REQUEST_TEXT_CHARS = 20000;

/**
 * Custom error class with structured error codes for friendly UI display.
 */
export class ApiError extends Error {
  constructor(message, { code = 'API_ERROR', status = null, cause = null, details = null } = {}) {
    super(message);
    this.name = 'ApiError';
    this.code = code;
    this.status = status;
    if (Array.isArray(details)) this.details = details;
    if (cause) {
      this.cause = cause;
    }
  }
}

/**
 * Normalize VITE_API_BASE_URL (strip whitespace and trailing slashes).
 * Falls back to same-origin relative path when unset.
 */
export function getApiBaseUrl(overrideBaseUrl) {
  const raw =
    overrideBaseUrl !== undefined
      ? overrideBaseUrl
      : typeof import.meta !== 'undefined' && import.meta.env
        ? import.meta.env.VITE_API_BASE_URL
        : '';

  return typeof raw === 'string' ? raw.trim().replace(/\/+$/, '') : '';
}

function isPlainObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

/**
 * Strictly validate and normalize the backend /api/analyze response
 * without renaming fields or fabricating analysis content.
 */
export function validateAnalysisResponse(payload, fallbackRequestText = '') {
  if (!isPlainObject(payload)) {
    throw new ApiError(
      'The server returned an unexpected response format (expected a JSON object).',
      { code: 'INVALID_RESPONSE' }
    );
  }

  const hasCoreField =
    'requirements' in payload ||
    'summary' in payload ||
    'clientQuestions' in payload ||
    'deliverables' in payload;

  if (!hasCoreField) {
    throw new ApiError(
      'The server response is missing the expected BriefReady analysis fields.',
      { code: 'INVALID_RESPONSE' }
    );
  }

  if (payload.originalRequest !== undefined && typeof payload.originalRequest !== 'string') {
    throw new ApiError('Invalid "originalRequest" field returned by the server.', {
      code: 'INVALID_RESPONSE',
    });
  }

  if (payload.summary !== undefined && typeof payload.summary !== 'string') {
    throw new ApiError('Invalid "summary" field returned by the server.', {
      code: 'INVALID_RESPONSE',
    });
  }

  if (!Array.isArray(payload.requirements)) {
    throw new ApiError('The server response must include a "requirements" array.', {
      code: 'INVALID_RESPONSE',
    });
  }

  if (payload.clientQuestions !== undefined && !Array.isArray(payload.clientQuestions)) {
    throw new ApiError('Invalid "clientQuestions" field returned by the server (expected an array).', {
      code: 'INVALID_RESPONSE',
    });
  }

  if (payload.deliverables !== undefined && !Array.isArray(payload.deliverables)) {
    throw new ApiError('Invalid "deliverables" field returned by the server (expected an array).', {
      code: 'INVALID_RESPONSE',
    });
  }

  const requirements = payload.requirements.map((item, index) => {
    if (!isPlainObject(item)) {
      throw new ApiError(`Requirement at position ${index + 1} is not a valid object.`, {
        code: 'INVALID_RESPONSE',
      });
    }

    const status = typeof item.status === 'string' ? item.status.trim().toUpperCase() : '';
    if (!ALLOWED_STATUSES.includes(status)) {
      throw new ApiError(
        `Requirement "${item.id || `index ${index + 1}`}" has an invalid status "${String(item.status ?? '')}". Expected CONFIRMED, UNCLEAR, or MISSING.`,
        { code: 'INVALID_RESPONSE' }
      );
    }

    const itemObj = {
      id: typeof item.id === 'string' && item.id.trim() ? item.id.trim() : `R${index + 1}`,
      title: typeof item.title === 'string' ? item.title : '',
      status,
      evidence: typeof item.evidence === 'string' ? item.evidence : '',
      reason: typeof item.reason === 'string' ? item.reason : '',
    };

    // Pass through optional intelligence fields ONLY when explicitly provided by backend
    if (typeof item.priority === 'string' && item.priority.trim()) {
      itemObj.priority = item.priority.trim().toUpperCase();
    }
    if (typeof item.confidence === 'string' && item.confidence.trim()) {
      itemObj.confidence = item.confidence.trim().toUpperCase();
    }
    if (typeof item.category === 'string' && item.category.trim()) {
      itemObj.category = item.category.trim();
    }
    if (typeof item.missingType === 'string' && item.missingType.trim()) {
      itemObj.missingType = item.missingType.trim().toUpperCase();
    }
    if (typeof item.whyItMatters === 'string' && item.whyItMatters.trim()) {
      itemObj.whyItMatters = item.whyItMatters.trim();
    }
    if (typeof item.verification === 'string' && item.verification.trim()) {
      itemObj.verification = item.verification.trim();
    }
    if (isPlainObject(item.verification)) {
      itemObj.verification = item.verification;
    }
    if (isPlainObject(item.evidenceQuality)) {
      itemObj.evidenceQuality = item.evidenceQuality;
    }
    if (Array.isArray(item.dependencies)) {
      itemObj.dependencies = item.dependencies.filter((d) => typeof d === 'string' && d.trim());
    }
    if (Array.isArray(item.blockedBy)) {
      itemObj.blockedBy = item.blockedBy.filter((d) => typeof d === 'string' && d.trim());
    }
    if (Array.isArray(item.blocks)) {
      itemObj.blocks = item.blocks.filter((d) => typeof d === 'string' && d.trim());
    }
    if (isPlainObject(item.impacts)) {
      itemObj.impacts = item.impacts;
    }

    return itemObj;
  });

  const clientQuestions = (payload.clientQuestions ?? []).map((item, index) => {
    if (!isPlainObject(item)) {
      throw new ApiError(`Client question at position ${index + 1} is not a valid object.`, {
        code: 'INVALID_RESPONSE',
      });
    }

    const relatedRequirementIds = Array.isArray(item.relatedRequirementIds)
      ? item.relatedRequirementIds.filter((id) => typeof id === 'string' && id.trim().length > 0)
      : [];

    const qObj = {
      id: typeof item.id === 'string' && item.id.trim() ? item.id.trim() : `Q${index + 1}`,
      question: typeof item.question === 'string' ? item.question : '',
      relatedRequirementIds,
    };

    if (typeof item.reason === 'string' && item.reason.trim()) {
      qObj.reason = item.reason.trim();
    }
    if (typeof item.whyItMatters === 'string' && item.whyItMatters.trim()) {
      qObj.whyItMatters = item.whyItMatters.trim();
    }
    if (typeof item.priority === 'string' && item.priority.trim()) {
      qObj.priority = item.priority.trim().toUpperCase();
    }
    if (typeof item.resolved === 'boolean') {
      qObj.resolved = item.resolved;
    }

    return qObj;
  });

  const deliverables = (payload.deliverables ?? []).map((item, index) => {
    if (!isPlainObject(item)) {
      throw new ApiError(`Deliverable at position ${index + 1} is not a valid object.`, {
        code: 'INVALID_RESPONSE',
      });
    }

    return {
      id: typeof item.id === 'string' && item.id.trim() ? item.id.trim() : `D${index + 1}`,
      title: typeof item.title === 'string' ? item.title : '',
      done: Boolean(item.done),
      relatedRequirementIds: Array.isArray(item.relatedRequirementIds)
        ? item.relatedRequirementIds.filter((id) => typeof id === 'string' && id.trim())
        : [],
    };
  });

  const normalized = {
    originalRequest:
      typeof payload.originalRequest === 'string' && payload.originalRequest.length > 0
        ? payload.originalRequest
        : fallbackRequestText,
    summary: typeof payload.summary === 'string' ? payload.summary : '',
    requirements,
    clientQuestions,
    deliverables,
  };

  if (Array.isArray(payload.assumptions)) {
    normalized.assumptions = payload.assumptions.filter((a) => typeof a === 'string' && a.trim());
  }
  if (Array.isArray(payload.doNotAssume)) {
    normalized.doNotAssume = payload.doNotAssume.filter((a) => typeof a === 'string' && a.trim());
  }
  if (Array.isArray(payload.suggestedRequirements)) {
    normalized.suggestedRequirements = payload.suggestedRequirements.filter(isPlainObject);
  }
  if (Array.isArray(payload.contradictions)) {
    normalized.contradictions = payload.contradictions.filter(isPlainObject);
  }
  if (Array.isArray(payload.developerRisks)) {
    normalized.developerRisks = payload.developerRisks.filter(isPlainObject);
  }
  if (Array.isArray(payload.acceptanceCriteria)) {
    normalized.acceptanceCriteria = payload.acceptanceCriteria.filter(
      (a) => typeof a === 'string' || isPlainObject(a)
    );
  }
  if (Array.isArray(payload.dependencies)) {
    normalized.dependencies = payload.dependencies;
  }
  if (isPlainObject(payload.impacts)) {
    normalized.impacts = payload.impacts;
  }
  if (isPlainObject(payload.meta)) {
    normalized.meta = payload.meta;
  }
  if (typeof payload.approvalStatus === 'string' && payload.approvalStatus.trim()) {
    normalized.approvalStatus = payload.approvalStatus.trim();
  }

  return normalized;
}

/**
 * Call POST /api/analyze with the client's raw request text.
 * Never returns mock data; throws ApiError for validation, HTTP, network, or schema failures.
 */
export async function analyzeRequest(
  requestText,
  { fetchImpl = fetch, baseUrl, signal, timeoutMs = DEFAULT_TIMEOUT_MS, projectType } = {}
) {
  const cleanedText = typeof requestText === 'string' ? requestText.trim() : '';

  if (!cleanedText) {
    throw new ApiError('Please paste or type a client project request before analyzing.', {
      code: 'VALIDATION_ERROR',
    });
  }

  if (cleanedText.length > MAX_REQUEST_TEXT_CHARS) {
    throw new ApiError(
      `Client request is too long (${cleanedText.length.toLocaleString()} characters). Please keep it under ${MAX_REQUEST_TEXT_CHARS.toLocaleString()} characters.`,
      { code: 'VALIDATION_ERROR' }
    );
  }

  const resolvedBaseUrl = getApiBaseUrl(baseUrl);
  const endpoint = `${resolvedBaseUrl}/api/analyze`;
  const requestBody =
    typeof projectType === 'string' && projectType.trim()
      ? { requestText: cleanedText, projectType: projectType.trim() }
      : { requestText: cleanedText };

  const timeoutController = new AbortController();
  const timeoutId = setTimeout(() => timeoutController.abort(), timeoutMs);

  let combinedSignal = timeoutController.signal;
  const onExternalAbort = () => timeoutController.abort();
  if (signal) {
    if (signal.aborted) {
      clearTimeout(timeoutId);
      throw new ApiError('Analysis request was cancelled.', { code: 'ABORTED' });
    }
    signal.addEventListener('abort', onExternalAbort, { once: true });
    combinedSignal = timeoutController.signal;
  }

  let response;
  try {
    response = await fetchImpl(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify(requestBody),
      signal: combinedSignal,
    });
  } catch (err) {
    if (err?.name === 'AbortError') {
      if (signal?.aborted) {
        throw new ApiError('Analysis request was cancelled.', { code: 'ABORTED', cause: err });
      }
      throw new ApiError(
        'The analysis request timed out. Please verify the backend service is responsive and try again.',
        { code: 'TIMEOUT_ERROR', cause: err }
      );
    }

    const targetLabel = resolvedBaseUrl || 'the backend API (/api/analyze)';
    throw new ApiError(
      `Unable to reach ${targetLabel}. Confirm the backend server is running and VITE_API_BASE_URL is configured correctly.`,
      { code: 'NETWORK_ERROR', cause: err }
    );
  } finally {
    clearTimeout(timeoutId);
    if (signal) {
      signal.removeEventListener('abort', onExternalAbort);
    }
  }

  const rawBody = await response.text();
  let parsedBody = null;
  let parseError = null;

  if (rawBody.trim().length > 0) {
    try {
      parsedBody = JSON.parse(rawBody);
    } catch (err) {
      parseError = err;
    }
  }

  if (!response.ok) {
    const serverMessage =
      isPlainObject(parsedBody) && typeof parsedBody.error === 'string' && parsedBody.error.trim()
        ? parsedBody.error.trim()
        : isPlainObject(parsedBody) && typeof parsedBody.message === 'string' && parsedBody.message.trim()
          ? parsedBody.message.trim()
          : '';

    const message = serverMessage
      ? `Analysis failed (${response.status}): ${serverMessage}`
      : `Analysis failed with HTTP ${response.status}${response.statusText ? ` ${response.statusText}` : ''}.`;

    const serverCode =
      isPlainObject(parsedBody) && typeof parsedBody.code === 'string' && parsedBody.code.trim()
        ? parsedBody.code.trim()
        : 'HTTP_ERROR';
    const details =
      isPlainObject(parsedBody) && Array.isArray(parsedBody.details)
        ? parsedBody.details.filter((detail) => typeof detail === 'string' && detail.trim())
        : [];

    if (serverCode === 'VALIDATION_QUALITY_GATE_FAILED' && details.length > 0) {
      throw new ApiError(
        `Validation could not accept this brief: ${details.join(' ')}`,
        { code: serverCode, status: response.status, details }
      );
    }

    throw new ApiError(message, {
      code: serverCode,
      status: response.status,
      details,
    });
  }

  if (parseError) {
    throw new ApiError(
      'The server returned invalid JSON that could not be read. Please check the /api/analyze response.',
      { code: 'INVALID_JSON', status: response.status, cause: parseError }
    );
  }

  if (rawBody.trim().length === 0) {
    throw new ApiError(
      'The server returned an empty response body. Expected structured brief JSON.',
      { code: 'INVALID_RESPONSE', status: response.status }
    );
  }

  return validateAnalysisResponse(parsedBody, cleanedText);
}

/**
 * Check GET /api/health to verify backend reachability and AI configuration status.
 */
export async function checkBackendHealth({
  fetchImpl = fetch,
  baseUrl,
  timeoutMs = 5000,
} = {}) {
  const resolvedBaseUrl = getApiBaseUrl(baseUrl);
  const endpoint = `${resolvedBaseUrl}/api/health`;
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetchImpl(endpoint, {
      method: 'GET',
      headers: { Accept: 'application/json' },
      signal: controller.signal,
    });
    const text = await response.text();
    let parsed = null;
    try {
      parsed = text.trim() ? JSON.parse(text) : null;
    } catch {
      parsed = null;
    }
    if (!response.ok || !isPlainObject(parsed)) {
      return {
        reachable: response.ok,
        aiConfigured: false,
        status: response.status,
        error: `Unexpected health response (HTTP ${response.status}).`,
      };
    }
    return {
      reachable: true,
      aiConfigured: Boolean(parsed.aiConfigured),
      provider: typeof parsed.provider === 'string' ? parsed.provider : '',
      model: typeof parsed.model === 'string' ? parsed.model : '',
      version: typeof parsed.version === 'string' ? parsed.version : '',
      persistenceConfigured: Boolean(parsed.persistenceConfigured),
      persistenceReady: Boolean(parsed.persistenceReady),
      database: parsed.database && typeof parsed.database === 'object' ? parsed.database : { ready: false },
      status: response.status,
      error: '',
    };
  } catch (err) {
    return {
      reachable: false,
      aiConfigured: false,
      status: null,
      error:
        err?.name === 'AbortError'
          ? 'Health check timed out.'
          : `Unable to reach ${resolvedBaseUrl || '/api/health'}. Ensure the backend server is running.`,
    };
  } finally {
    clearTimeout(timeoutId);
  }
}

export { ALLOWED_STATUSES, MAX_REQUEST_TEXT_CHARS };
