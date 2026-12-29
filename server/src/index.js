// Starts the BriefReady HTTP server with validated environment settings.
import { loadConfig } from './config.js';
import { createGeminiClient } from './ai/geminiClient.js';
import { createApp } from './app.js';

const config = loadConfig();
const aiClient = createGeminiClient({
  apiKey: config.geminiApiKey,
  model: config.geminiModel,
  timeoutMs: config.aiTimeoutMs,
});

const app = createApp({ config, aiClient });

app.listen(config.port, () => {
  const modeLabel = aiClient.isConfigured
    ? `Gemini (${config.geminiModel})`
    : 'partial rule-based (no API key)';
  console.log(`BriefReady server listening on port ${config.port} [${modeLabel}]`);
});
