// Coordinates primary (Gemini) and backup (Groq) AI clients with clean fallback.
import { createGeminiClient } from './geminiClient.js';
import { createGroqClient } from './groqClient.js';

export function createFallbackAiClient({ primary, backup }) {
  const hasPrimary = Boolean(primary?.isConfigured);
  const hasBackup = Boolean(backup?.isConfigured);

  return {
    isConfigured: hasPrimary || hasBackup,
    hasPrimary,
    hasBackup,
    async extractRequirements(maskedText) {
      let lastFailure = {
        ok: false,
        reason: 'missing_key',
        message: 'No AI provider is configured.',
      };

      if (hasPrimary) {
        const primaryResult = await primary.extractRequirements(maskedText);
        if (primaryResult?.ok) {
          return { ...primaryResult, provider: 'gemini' };
        }
        lastFailure = primaryResult || lastFailure;
      }

      if (hasBackup) {
        const backupResult = await backup.extractRequirements(maskedText);
        if (backupResult?.ok) {
          return { ...backupResult, provider: 'groq' };
        }
        lastFailure = backupResult || lastFailure;
      }

      return lastFailure;
    },
  };
}

export function createAiClient(config) {
  const primary = createGeminiClient({
    apiKey: config.geminiApiKey,
    model: config.geminiModel,
    timeoutMs: config.aiTimeoutMs,
  });
  const backup = createGroqClient({
    apiKey: config.groqApiKey,
    model: config.groqModel,
    timeoutMs: config.aiTimeoutMs,
  });

  return createFallbackAiClient({ primary, backup });
}
