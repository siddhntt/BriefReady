// Creates and configures the Express application with CORS, body limits, routes, and safe errors.
import express from 'express';
import cors from 'cors';
import { createReviewRouter } from './routes/review.js';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';
import { recomputeBrief, reviewMessage } from './core/classify.js';

export function createApp({
  config,
  aiClient,
  runReview = reviewMessage,
  runRecompute = recomputeBrief,
}) {
  const app = express();

  // Required for accurate per-IP rate limiting behind Render / reverse proxies.
  app.set('trust proxy', 1);

  const allowedSet = new Set(config.allowedOrigins);
  app.use(
    cors({
      origin(origin, callback) {
        // Allow same-origin / non-browser requests (no Origin header) such as health checks.
        if (!origin) return callback(null, true);
        const normalized = origin.replace(/\/+$/, '');
        if (allowedSet.has(normalized)) return callback(null, true);
        return callback(new Error('Not allowed by CORS'));
      },
      methods: ['GET', 'POST', 'OPTIONS'],
      allowedHeaders: ['Content-Type'],
    })
  );

  app.use(express.json({ limit: config.jsonBodyLimit }));

  app.use('/api', createReviewRouter({ config, aiClient, runReview, runRecompute }));

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
