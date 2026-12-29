import { AppError } from './errors.js';

const ALLOWED_STATUSES = new Set(['CONFIRMED', 'UNCLEAR', 'MISSING']);
const ALLOWED_MISSING_TYPES = new Set(['ESSENTIAL', 'OPTIONAL']);
const ALLOWED_PRIORITIES = new Set(['BLOCKER', 'HIGH', 'LATER']);
const ALLOWED_SUGGESTION_PRIORITIES = new Set(['HIGH', 'LATER']);
const ALLOWED_CONFIDENCE = new Set(['HIGH', 'MEDIUM', 'LOW']);
const ALLOWED_SEVERITY = new Set(['HIGH', 'MEDIUM', 'LOW']);
const ALLOWED_RELATIONS = new Set(['DEPENDS_ON', 'BLOCKED_BY', 'BLOCKS']);

function isPlainObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

/**
 * Safely parse JSON returned by an LLM (handles accidental markdown fences or leading text).
 */
export function safeParseJsonText(rawText) {
  if (typeof rawText !== 'string' || !rawText.trim()) {
    throw new AppError('AI provider returned an empty response body.', {
      status: 502,
      code: 'AI_PROVIDER_ERROR',
    });
  }

  const trimmed = rawText.trim();
  try {
    return JSON.parse(trimmed);
  } catch {
    // Attempt extraction from ```json ... ``` fence
    const fenceMatch = trimmed.match(/```(?:json)?\s*([\s\S]*?)\s*```/i);
    if (fenceMatch) {
      try {
        return JSON.parse(fenceMatch[1].trim());
      } catch {
        // continue to brace fallback
      }
    }

    // Attempt extraction of outermost JSON object
    const firstBrace = trimmed.indexOf('{');
    const lastBrace = trimmed.lastIndexOf('}');
    if (firstBrace !== -1 && lastBrace > firstBrace) {
      try {
        return JSON.parse(trimmed.slice(firstBrace, lastBrace + 1));
      } catch {
        // fall through to error
      }
    }

    throw new AppError('AI provider returned malformed JSON that could not be parsed.', {
      status: 502,
      code: 'AI_PROVIDER_ERROR',
    });
  }
}

function cleanString(value, fallback = '') {
  return typeof value === 'string' ? value.trim() : fallback;
}

function cleanStringArray(value) {
  if (!Array.isArray(value)) return [];
  const seen = new Set();
  const out = [];
  for (const item of value) {
    if (typeof item !== 'string') continue;
    const s = item.trim();
    if (!s) continue;
    const key = s.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      out.push(s);
    }
  }
  return out;
}

/**
 * Validate and normalize AI output into the strict BriefReady 2.0 response contract.
 * Always locks originalRequest to the exact trimmed user input.
 */
export function validateAndNormalizeAnalysis(rawPayload, originalRequest) {
  if (!isPlainObject(rawPayload)) {
    throw new AppError('AI provider response must be a JSON object.', {
      status: 502,
      code: 'AI_PROVIDER_ERROR',
    });
  }

  if (!Array.isArray(rawPayload.requirements)) {
    throw new AppError('AI provider response is missing the "requirements" array.', {
      status: 502,
      code: 'AI_PROVIDER_ERROR',
    });
  }

  const requirements = [];
  const validationWarnings = [];
  const usedRequirementIds = new Set();

  for (let idx = 0; idx < rawPayload.requirements.length; idx += 1) {
    const item = rawPayload.requirements[idx];
    if (!isPlainObject(item)) {
      validationWarnings.push(`Skipped non-object requirement entry at index ${idx}.`);
      continue;
    }

    const title = cleanString(item.title);
    if (!title) {
      validationWarnings.push(`Skipped requirement at index ${idx} with empty title.`);
      continue;
    }

    const rawStatus = cleanString(item.status).toUpperCase();
    let status = rawStatus;
    if (!ALLOWED_STATUSES.has(status)) {
      // Gracefully map unexpected/unsupported classifications instead of crashing or misleading
      if (status === 'SUGGESTED' || status === 'INFERRED' || status === 'OPTIONAL') {
        validationWarnings.push(
          `Moved requirement "${item.id || `R${idx + 1}`}" with unsupported status "${rawStatus}" into suggestedRequirements.`
        );
        if (!Array.isArray(rawPayload.suggestedRequirements)) {
          rawPayload.suggestedRequirements = [];
        }
        rawPayload.suggestedRequirements.push({
          id: `S${rawPayload.suggestedRequirements.length + 1}`,
          title,
          rationale: cleanString(item.reason) || 'Inferred by AI; not explicitly confirmed by the client.',
          category: cleanString(item.category) || 'General',
          priority: 'LATER',
          source: 'AI_SUGGESTION',
          relatedRequirementIds: [],
        });
        continue;
      }
      throw new AppError(
        `AI requirement "${item.id || `R${idx + 1}`}" has invalid status "${rawStatus}".`,
        { status: 502, code: 'AI_PROVIDER_ERROR' }
      );
    }

    const rawPriority = cleanString(item.priority).toUpperCase();
    const rawConfidence = cleanString(item.confidence).toUpperCase();
    const rawMissingType = cleanString(item.missingType).toUpperCase();

    let requirementId = cleanString(item.id) || `R${requirements.length + 1}`;
    if (usedRequirementIds.has(requirementId)) {
      let suffix = requirements.length + 1;
      while (usedRequirementIds.has(`R${suffix}`)) suffix += 1;
      const replacementId = `R${suffix}`;
      validationWarnings.push(`Replaced duplicate requirement ID "${requirementId}" with stable ID "${replacementId}".`);
      requirementId = replacementId;
    }
    usedRequirementIds.add(requirementId);

    const normalized = {
      id: requirementId,
      title,
      status,
      evidence: typeof item.evidence === 'string' ? item.evidence.trim() : '',
      reason: cleanString(item.reason),
    };

    const whyItMatters = cleanString(item.whyItMatters);
    if (whyItMatters) {
      normalized.whyItMatters = whyItMatters;
    }
    if (status === 'MISSING' && ALLOWED_MISSING_TYPES.has(rawMissingType)) {
      normalized.missingType = rawMissingType;
    }
    if (ALLOWED_PRIORITIES.has(rawPriority)) {
      normalized.priority = rawPriority;
    }
    if (ALLOWED_CONFIDENCE.has(rawConfidence)) {
      normalized.confidence = rawConfidence;
    }
    const category = cleanString(item.category);
    if (category) {
      normalized.category = category;
    }
    if (Array.isArray(item.dependencies)) {
      normalized.dependencies = cleanStringArray(item.dependencies);
    }
    if (Array.isArray(item.blockedBy)) {
      normalized.blockedBy = cleanStringArray(item.blockedBy);
    }
    if (Array.isArray(item.blocks)) {
      normalized.blocks = cleanStringArray(item.blocks);
    }

    requirements.push(normalized);
  }

  const suggestedRequirements = Array.isArray(rawPayload.suggestedRequirements)
    ? rawPayload.suggestedRequirements
        .filter((item) => isPlainObject(item) && cleanString(item.title))
        .map((item, idx) => {
          const rawPriority = cleanString(item.priority).toUpperCase();
          return {
            id: cleanString(item.id) || `S${idx + 1}`,
            title: cleanString(item.title),
            rationale:
              cleanString(item.rationale) ||
              cleanString(item.reason) ||
              'Suggested by AI based on project context; not confirmed by the client.',
            category: cleanString(item.category) || 'General',
            priority: ALLOWED_SUGGESTION_PRIORITIES.has(rawPriority) ? rawPriority : 'LATER',
            source: 'AI_SUGGESTION',
            relatedRequirementIds: cleanStringArray(item.relatedRequirementIds),
          };
        })
    : [];

  const clientQuestions = Array.isArray(rawPayload.clientQuestions)
    ? rawPayload.clientQuestions
        .filter((item) => isPlainObject(item) && cleanString(item.question))
        .map((item, idx) => {
          const qObj = {
            id: cleanString(item.id) || `Q${idx + 1}`,
            question: cleanString(item.question),
            relatedRequirementIds: cleanStringArray(item.relatedRequirementIds),
            resolved: Boolean(item.resolved),
          };
          const priority = cleanString(item.priority).toUpperCase();
          if (ALLOWED_PRIORITIES.has(priority)) {
            qObj.priority = priority;
          }
          const whyItMatters = cleanString(item.whyItMatters);
          if (whyItMatters) {
            qObj.whyItMatters = whyItMatters;
          }
          const reason = cleanString(item.reason);
          if (reason) {
            qObj.reason = reason;
          }
          return qObj;
        })
    : [];

  const deliverables = Array.isArray(rawPayload.deliverables)
    ? rawPayload.deliverables
        .filter((item) => isPlainObject(item) && cleanString(item.title))
        .map((item, idx) => ({
          id: cleanString(item.id) || `D${idx + 1}`,
          title: cleanString(item.title),
          relatedRequirementIds: cleanStringArray(item.relatedRequirementIds),
          done: false, // Initial deliverables are always pending
        }))
    : [];

  const contradictions = Array.isArray(rawPayload.contradictions)
    ? rawPayload.contradictions
        .filter((item) => isPlainObject(item) && (cleanString(item.description) || cleanString(item.title)))
        .map((item, idx) => {
          const severity = cleanString(item.severity).toUpperCase();
          return {
            id: cleanString(item.id) || `C${idx + 1}`,
            title: cleanString(item.title) || `Conflict ${idx + 1}`,
            description: cleanString(item.description),
            conflictingStatements: cleanStringArray(item.conflictingStatements),
            relatedRequirementIds: cleanStringArray(item.relatedRequirementIds),
            clarificationQuestion: cleanString(item.clarificationQuestion),
            severity: ALLOWED_SEVERITY.has(severity) ? severity : 'MEDIUM',
          };
        })
    : [];

  const developerRisks = Array.isArray(rawPayload.developerRisks)
    ? rawPayload.developerRisks
        .filter((item) => isPlainObject(item) && cleanString(item.title))
        .map((item, idx) => {
          const severity = cleanString(item.severity).toUpperCase();
          return {
            id: cleanString(item.id) || `RK${idx + 1}`,
            title: cleanString(item.title),
            detail: cleanString(item.detail),
            severity: ALLOWED_SEVERITY.has(severity) ? severity : 'MEDIUM',
            relatedRequirementIds: cleanStringArray(item.relatedRequirementIds),
          };
        })
    : [];

  const dependencies = Array.isArray(rawPayload.dependencies)
    ? rawPayload.dependencies
        .filter(
          (item) =>
            isPlainObject(item) &&
            cleanString(item.fromRequirementId) &&
            cleanString(item.toRequirementId)
        )
        .map((item) => {
          const rel = cleanString(item.relationType).toUpperCase();
          return {
            fromRequirementId: cleanString(item.fromRequirementId),
            relationType: ALLOWED_RELATIONS.has(rel) ? rel : 'DEPENDS_ON',
            toRequirementId: cleanString(item.toRequirementId),
            reason: cleanString(item.reason),
          };
        })
    : [];

  return {
    originalRequest: String(originalRequest ?? '').trim(),
    summary: cleanString(rawPayload.summary) || 'No project summary returned.',
    requirements,
    suggestedRequirements,
    clientQuestions,
    deliverables,
    assumptions: cleanStringArray(rawPayload.assumptions),
    doNotAssume: cleanStringArray(rawPayload.doNotAssume),
    contradictions,
    developerRisks,
    acceptanceCriteria: cleanStringArray(rawPayload.acceptanceCriteria),
    dependencies,
    ...(validationWarnings.length > 0 ? { _validationWarnings: validationWarnings } : {}),
  };
}
