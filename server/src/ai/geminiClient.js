// Calls Google Gemini via @google/genai with structured JSON output, timeout, and single retry on bad JSON.
import { GoogleGenAI } from '@google/genai';
import { SYSTEM_INSTRUCTION, buildExtractionPrompt } from './prompt.js';
import { EXTRACTION_RESPONSE_SCHEMA, parseAndValidateExtraction } from './schema.js';
import { runExtractionWithRetry } from './aiHelpers.js';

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

      return runExtractionWithRetry({
        callOnce: () => callOnce(maskedText),
        validate: parseAndValidateExtraction,
        missingKeyMessage: 'Gemini API key is not configured.',
        requestFailedMessage: 'AI extraction request failed.',
        fallbackErrorMessage: 'AI extraction failed.',
      });
    },
  };
}
