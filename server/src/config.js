// Reads and validates server environment configuration with safe defaults.
import 'dotenv/config';

function parsePositiveInt(raw, fallback, name) {
  if (raw === undefined || raw === '') return fallback;
  const parsed = Number.parseInt(raw, 10);
  if (!Number.isFinite(parsed) || parsed <= 0) {
    throw new Error(`Invalid ${name}: expected a positive integer.`);
  }
  return parsed;
}

export function loadConfig(env = process.env) {
  const port = parsePositiveInt(env.PORT, 5000, 'PORT');
  const maxInputChars = parsePositiveInt(env.MAX_INPUT_CHARS, 4000, 'MAX_INPUT_CHARS');
  const rateLimitPerMinute = parsePositiveInt(
    env.RATE_LIMIT_PER_MINUTE,
    10,
    'RATE_LIMIT_PER_MINUTE'
  );
  const rawOrigins = env.ALLOWED_ORIGIN || 'http://localhost:5173';
  const allowedOrigins = rawOrigins
    .split(',')
    .map((o) => o.trim().replace(/\/+$/, ''))
    .filter(Boolean);

  return {
    port,
    nodeEnv: env.NODE_ENV || 'development',
    geminiApiKey: (env.GEMINI_API_KEY || '').trim(),
    geminiModel: (env.GEMINI_MODEL || 'gemini-3.5-flash-lite').trim(),
    groqApiKey: (env.GROQ_API_KEY || '').trim(),
    groqModel: (env.GROQ_MODEL || 'openai/gpt-oss-120b').trim(),
    allowedOrigins,
    maxInputChars,
    rateLimitPerMinute,
    aiTimeoutMs: 20000,
    jsonBodyLimit: '64kb',
  };
}
