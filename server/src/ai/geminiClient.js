// Calls Google Gemini via @google/genai with structured JSON output, timeout, and single retry on bad JSON.
import { GoogleGenAI } from '@google/genai';
import { SYSTEM_INSTRUCTION, buildExtractionPrompt } from './prompt.js';
import { EXTRACTION_RESPONSE_SCHEMA, parseAndValidateExtraction } from './schema.js';

export function createGeminiClient({ apiKey, model, timeoutMs = 20000 }) {
  const ai = apiKey
    ? new GoogleGenAI({
        apiKey,
        httpOptions: { timeout: timeoutMs },
      })
    : null;

  async function callOnce(maskedText) {
    const signal = AbortSignal.timeout(timeoutMs);
    const response = await ai.models.generateContent({
      model,
      contents: buildExtractionPrompt(maskedText),
      config: {
        systemInstruction: SYSTEM_INSTRUCTION,
        responseMimeType: 'application/json',
        responseJsonSchema: EXTRACTION_RESPONSE_SCHEMA,
        temperature: 0,
        abortSignal: signal,
      },
    });
    return response?.text ?? '';
  }

  return {
    isConfigured: Boolean(ai),
    async extractRequirements(maskedText) {
      if (!ai) {
        return { ok: false, reason: 'missing_key', message: 'Gemini API key is not configured.' };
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
            message: 'AI extraction request failed.',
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

      return { ok: false, reason: 'api_error', message: 'AI extraction failed.' };
    },
  };
}
