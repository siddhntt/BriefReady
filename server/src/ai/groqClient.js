// Calls Groq Chat Completions API as a backup JSON extractor when Gemini is unavailable or fails.
import { JSON_SYSTEM_INSTRUCTION, buildExtractionPrompt } from './prompt.js';
import { parseAndValidateExtraction } from './schema.js';

const GROQ_CHAT_COMPLETIONS_URL = 'https://api.groq.com/openai/v1/chat/completions';

export function createGroqClient({
  apiKey,
  model = 'openai/gpt-oss-120b',
  timeoutMs = 20000,
  fetchFn = globalThis.fetch,
}) {
  const configured = Boolean(apiKey && typeof fetchFn === 'function');

  async function callOnce(maskedText) {
    const signal = AbortSignal.timeout(timeoutMs);
    const response = await fetchFn(GROQ_CHAT_COMPLETIONS_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model,
        temperature: 0,
        response_format: { type: 'json_object' },
        messages: [
          { role: 'system', content: JSON_SYSTEM_INSTRUCTION },
          { role: 'user', content: buildExtractionPrompt(maskedText) },
        ],
      }),
      signal,
    });

    if (!response.ok) {
      const err = new Error(`Groq request failed (${response.status}).`);
      err.status = response.status;
      throw err;
    }

    const payload = await response.json();
    return payload?.choices?.[0]?.message?.content ?? '';
  }

  return {
    isConfigured: configured,
    async extractRequirements(maskedText) {
      if (!configured) {
        return { ok: false, reason: 'missing_key', message: 'Groq API key is not configured.' };
      }

      // Retry at most once, and ONLY when the model returns invalid JSON / schema mismatch.
      for (let attempt = 0; attempt < 2; attempt += 1) {
        let rawText;
        try {
          rawText = await callOnce(maskedText);
        } catch (err) {
          const isTimeout =
            err?.name === 'TimeoutError' ||
            err?.name === 'AbortError' ||
            /timeout|aborted/i.test(String(err?.message || ''));
          const status = err?.status || err?.statusCode;
          const isRateLimit = status === 429 || /rate|quota|429/i.test(String(err?.message || ''));
          return {
            ok: false,
            reason: isTimeout ? 'timeout' : isRateLimit ? 'rate_limit' : 'api_error',
            message: 'Backup AI extraction request failed.',
          };
        }

        const validated = parseAndValidateExtraction(rawText);
        if (validated.ok) {
          return { ok: true, data: validated.data };
        }
        if (attempt === 1) {
          return { ok: false, reason: 'invalid_json', message: validated.error };
        }
      }

      return { ok: false, reason: 'api_error', message: 'Backup AI extraction failed.' };
    },
  };
}
