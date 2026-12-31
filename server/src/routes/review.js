// Express router exposing /api/health, /api/review, and /api/recompute endpoints.
import { Router } from 'express';
import { maskSensitive } from '../core/mask.js';
import { createValidateReview, validateRecompute } from '../middleware/validate.js';
import { createRateLimiter } from '../middleware/rateLimit.js';

export function createReviewRouter({ config, aiClient, runReview, runRecompute }) {
  const router = Router();
  const reviewLimiter = createRateLimiter(config.rateLimitPerMinute);
  const recomputeLimiter = createRateLimiter(Math.max(config.rateLimitPerMinute * 12, 120));
  const validateReview = createValidateReview(config.maxInputChars);

  router.get('/health', (_req, res) => {
    return res.json({ status: 'ok', aiConfigured: Boolean(aiClient?.isConfigured) });
  });

  router.post('/review', reviewLimiter, validateReview, async (req, res, next) => {
    try {
      // Safety net: mask emails/phones again server-side without ever logging message text.
      const { maskedText } = maskSensitive(req.maskedText);
      const result = await runReview({ maskedText, aiClient });
      return res.json(result);
    } catch (err) {
      return next(err);
    }
  });

  router.post('/recompute', recomputeLimiter, validateRecompute, (req, res, next) => {
    try {
      const { points, excluded = [], links = null } = req.body;
      const result = runRecompute({ points, excluded, links });
      return res.json(result);
    } catch (err) {
      return next(err);
    }
  });

  return router;
}
