// Limits requests per client IP address using an in-memory window.
import rateLimit from 'express-rate-limit';

export function createRateLimiter(maxPerMinute) {
  return rateLimit({
    windowMs: 60 * 1000,
    max: maxPerMinute,
    standardHeaders: true,
    legacyHeaders: false,
    message: {
      error: 'Too many requests. Please wait a minute and try again.',
    },
  });
}
