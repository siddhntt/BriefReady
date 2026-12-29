// Starts the BriefReady HTTP server with validated environment settings.
import { loadConfig } from './config.js';
import { createAiClient } from './ai/aiClient.js';
import { createApp } from './app.js';

const config = loadConfig();
const aiClient = createAiClient(config);

const app = createApp({ config, aiClient });

app.listen(config.port, () => {
  const providers = [];
  if (aiClient.hasPrimary) providers.push(`Gemini: ${config.geminiModel}`);
  if (aiClient.hasBackup) providers.push(`Groq backup: ${config.groqModel}`);
  const modeLabel = providers.length > 0 ? providers.join(', ') : 'partial rule-based (no API key)';
  console.log(`BriefReady server listening on port ${config.port} [${modeLabel}]`);
});
