import { AppError } from './errors.js';
import { callGeminiAnalyze } from './geminiClient.js';
import { safeParseJsonText, validateAndNormalizeAnalysis } from './schemaValidator.js';
import { auditAnalysisIntegrity } from './evidenceAuditor.js';

export function validateRequestPayload(body, config) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw new AppError('Request body must be a JSON object with a "requestText" field.', {
      status: 400,
      code: 'VALIDATION_ERROR',
    });
  }

  if (typeof body.requestText !== 'string') {
    throw new AppError('Field "requestText" is required and must be a string.', {
      status: 400,
      code: 'VALIDATION_ERROR',
    });
  }

  const requestText = body.requestText.trim();
  const minChars = config?.minRequestTextChars ?? 3;
  const maxChars = config?.maxRequestTextChars ?? 20000;

  if (requestText.length < minChars) {
    throw new AppError(
      `Please enter a client project request (at least ${minChars} characters).`,
      { status: 400, code: 'VALIDATION_ERROR' }
    );
  }

  if (requestText.length > maxChars) {
    throw new AppError(
      `Client request is too long (${requestText.length} characters). Maximum allowed is ${maxChars} characters.`,
      { status: 400, code: 'VALIDATION_ERROR' }
    );
  }

  const projectType =
    typeof body.projectType === 'string' && body.projectType.trim()
      ? body.projectType.trim().slice(0, 80)
      : '';

  return { requestText, projectType };
}

/**
 * Full BriefReady 2.0 requirement analysis pipeline:
 * validate input -> call Gemini -> safely parse JSON -> normalize contract -> audit evidence integrity.
 */
export async function analyzeClientRequest({
  body,
  config,
  fetchImpl = fetch,
  aiCaller = callGeminiAnalyze,
}) {
  const { requestText, projectType } = validateRequestPayload(body, config);

  const rawAiText = await aiCaller({
    requestText,
    projectType,
    config,
    fetchImpl,
  });

  const parsedJson = safeParseJsonText(rawAiText);
  const normalized = validateAndNormalizeAnalysis(parsedJson, requestText);
  const { analysis, evidenceAudit, warnings } = auditAnalysisIntegrity(normalized);
  if (!evidenceAudit.qualityGate.valid) {
    throw new AppError('The analysis failed the final validation quality gate.', {
      status: 422,
      code: 'VALIDATION_QUALITY_GATE_FAILED',
      details: evidenceAudit.qualityGate.errors,
    });
  }

  return {
    ...analysis,
    meta: {
      schemaVersion: '2.0',
      provider: 'gemini',
      model: config.geminiModel,
      analysisMode: 'LIVE_AI',
      analyzedAt: new Date().toISOString(),
      evidenceAudit,
      warnings,
    },
  };
}
