// Calls Groq Chat Completions API as a backup JSON extractor when Gemini is unavailable or fails.
import { JSON_SYSTEM_INSTRUCTION, buildExtractionPrompt } from './prompt.js';
import { parseAndValidateExtraction } from './schema.js';
import { runExtractionWithRetry } from './aiHelpers.js';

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

      return runExtractionWithRetry({
        callOnce: () => callOnce(maskedText),
        validate: parseAndValidateExtraction,
        missingKeyMessage: 'Groq API key is not configured.',
        requestFailedMessage: 'Backup AI extraction request failed.',
        fallbackErrorMessage: 'Backup AI extraction failed.',
      });
    },
  };
}
