// Shared retry and error-classification helpers for AI extraction clients.

export function classifyAiError(err) {
  const message = String(err?.message || '');
  const isTimeout =
    err?.name === 'TimeoutError' || err?.name === 'AbortError' || /timeout|aborted/i.test(message);
  if (isTimeout) return 'timeout';

  const status = err?.status || err?.statusCode;
  if (status === 429 || /rate|quota|429/i.test(message)) return 'rate_limit';

  return 'api_error';
}

// Retries at most once, and ONLY when the model returns invalid JSON or fails schema validation.
export async function runExtractionWithRetry({
  callOnce,
  validate,
  missingKeyMessage,
  requestFailedMessage,
  fallbackErrorMessage,
}) {
  if (typeof callOnce !== 'function') {
    return { ok: false, reason: 'missing_key', message: missingKeyMessage };
  }

  for (let attempt = 0; attempt < 2; attempt += 1) {
    let rawText;
    try {
      rawText = await callOnce();
    } catch (err) {
      return {
        ok: false,
        reason: classifyAiError(err),
        message: requestFailedMessage,
      };
    }

    const validated = validate(rawText);
    if (validated.ok) {
      return { ok: true, data: validated.data };
    }
    if (attempt === 1) {
      return { ok: false, reason: 'invalid_json', message: validated.error };
    }
  }

  return { ok: false, reason: 'api_error', message: fallbackErrorMessage };
}
