import { AppError } from './errors.js';
import {
  ANALYSIS_RESPONSE_SCHEMA,
  SYSTEM_INSTRUCTION,
  buildUserPrompt,
} from './promptBuilder.js';

const RETRYABLE_STATUSES = new Set([429, 500, 502, 503, 504]);

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function extractCandidateText(payload) {
  const candidate = payload?.candidates?.[0];
  if (!candidate) {
    const blockReason = payload?.promptFeedback?.blockReason;
    if (blockReason) {
      throw new AppError(
        `The AI provider blocked this request (${blockReason}). Please revise the client text and try again.`,
        { status: 400, code: 'AI_CONTENT_BLOCKED' }
      );
    }
    throw new AppError('AI provider returned no analysis candidates.', {
      status: 502,
      code: 'AI_PROVIDER_ERROR',
    });
  }

  const parts = candidate?.content?.parts;
  if (!Array.isArray(parts) || parts.length === 0) {
    throw new AppError('AI provider returned an empty candidate response.', {
      status: 502,
      code: 'AI_PROVIDER_ERROR',
    });
  }

  const text = parts
    .map((p) => (typeof p?.text === 'string' ? p.text : ''))
    .join('')
    .trim();

  if (!text) {
    throw new AppError('AI provider returned no text output.', {
      status: 502,
      code: 'AI_PROVIDER_ERROR',
    });
  }

  return text;
}

/**
 * Call the Gemini REST API with structured JSON output.
 * API key is strictly sent via the x-goog-api-key header (never in URL query params).
 */
export async function callGeminiAnalyze({
  requestText,
  projectType = '',
  config,
  fetchImpl = fetch,
}) {
  if (!config?.geminiApiKey) {
    throw new AppError(
      'AI backend is not configured yet. Set GEMINI_API_KEY in server/.env and restart the server.',
      { status: 503, code: 'AI_NOT_CONFIGURED' }
    );
  }

  const endpoint = `${config.geminiBaseUrl}/models/${encodeURIComponent(config.geminiModel)}:generateContent`;
  const requestBody = {
    system_instruction: {
      parts: [{ text: SYSTEM_INSTRUCTION }],
    },
    contents: [
      {
        role: 'user',
        parts: [{ text: buildUserPrompt(requestText, { projectType }) }],
      },
    ],
    generationConfig: {
      temperature: 0.1,
      topP: 0.9,
      responseMimeType: 'application/json',
      responseSchema: ANALYSIS_RESPONSE_SCHEMA,
    },
  };

  const maxAttempts = Math.max(1, (config.geminiMaxRetries ?? 1) + 1);
  let lastError = null;

  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), config.geminiTimeoutMs || 30000);

    try {
      const response = await fetchImpl(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
          'x-goog-api-key': config.geminiApiKey,
        },
        body: JSON.stringify(requestBody),
        signal: controller.signal,
      });

      const rawText = await response.text();
      let parsed = null;
      if (rawText.trim()) {
        try {
          parsed = JSON.parse(rawText);
        } catch {
          parsed = null;
        }
      }

      if (!response.ok) {
        const providerMsg =
          typeof parsed?.error?.message === 'string' && parsed.error.message.trim()
            ? parsed.error.message.trim()
            : `Upstream HTTP ${response.status}`;

        // Redact any accidental key echo
        const safeMsg = config.geminiApiKey
          ? providerMsg.replaceAll(config.geminiApiKey, '[REDACTED]')
          : providerMsg;

        const err = new AppError(`AI provider error: ${safeMsg}`, {
          status: response.status === 429 ? 429 : 502,
          code: response.status === 429 ? 'RATE_LIMITED' : 'AI_PROVIDER_ERROR',
        });

        if (RETRYABLE_STATUSES.has(response.status) && attempt < maxAttempts) {
          lastError = err;
          await sleep(400 * attempt);
          continue;
        }
        throw err;
      }

      if (!parsed) {
        throw new AppError('AI provider returned non-JSON response payload.', {
          status: 502,
          code: 'AI_PROVIDER_ERROR',
        });
      }

      return extractCandidateText(parsed);
    } catch (err) {
      if (err instanceof AppError) {
        throw err;
      }
      if (err?.name === 'AbortError') {
        const timeoutErr = new AppError(
          'The AI analysis request timed out. Please try again with a shorter request or retry in a moment.',
          { status: 504, code: 'AI_TIMEOUT', cause: err }
        );
        if (attempt < maxAttempts) {
          lastError = timeoutErr;
          await sleep(400 * attempt);
          continue;
        }
        throw timeoutErr;
      }

      const netErr = new AppError(
        'Unable to reach the configured AI provider. Please verify server network connectivity.',
        { status: 502, code: 'AI_PROVIDER_ERROR', cause: err }
      );
      if (attempt < maxAttempts) {
        lastError = netErr;
        await sleep(400 * attempt);
        continue;
      }
      throw netErr;
    } finally {
      clearTimeout(timeoutId);
    }
  }

  throw (
    lastError ||
    new AppError('AI analysis failed after retry attempts.', {
      status: 502,
      code: 'AI_PROVIDER_ERROR',
    })
  );
}
