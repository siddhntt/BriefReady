// Supertest API tests for /api/health, /api/review, /api/recompute, validation, CORS, and masking.
import { describe, expect, it } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';

const baseConfig = {
  port: 5000,
  nodeEnv: 'test',
  geminiApiKey: '',
  geminiModel: 'gemini-3.5-flash-lite',
  allowedOrigins: ['http://localhost:5173'],
  maxInputChars: 4000,
  rateLimitPerMinute: 100,
  aiTimeoutMs: 20000,
  jsonBodyLimit: '64kb',
};

describe('API endpoints', () => {
  it('GET /api/health returns ok', async () => {
    const app = createApp({ config: baseConfig, aiClient: { isConfigured: false } });
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('ok');
  });

  it('rejects empty, whitespace-only, and over-limit inputs on POST /api/review', async () => {
    const app = createApp({ config: baseConfig, aiClient: { isConfigured: false } });

    const r1 = await request(app).post('/api/review').send({ maskedText: '' });
    expect(r1.status).toBe(400);

    const r2 = await request(app).post('/api/review').send({ maskedText: '   \n\t  ' });
    expect(r2.status).toBe(400);

    const r3 = await request(app)
      .post('/api/review')
      .send({ maskedText: 'a'.repeat(4001) });
    expect(r3.status).toBe(400);
  });

  it('applies server-side masking before passing text to the AI extractor', async () => {
    let seenText = '';
    const fakeAI = {
      isConfigured: true,
      async extractRequirements(text) {
        seenText = text;
        return {
          ok: true,
          data: {
            isWebsiteRequest: true,
            points: [
              {
                type: 'deliverable',
                field: 'business',
                text: 'Website for bakery',
                quote: 'website for bakery',
                doubt: false,
                doubtReason: '',
              },
            ],
          },
        };
      },
    };
    const app = createApp({ config: baseConfig, aiClient: fakeAI });
    const res = await request(app)
      .post('/api/review')
      .send({ maskedText: 'Need a website for bakery. Reach me at secret@test.in or 9876543210.' });

    expect(res.status).toBe(200);
    expect(seenText).not.toContain('secret@test.in');
    expect(seenText).not.toContain('9876543210');
    expect(seenText).toContain('[EMAIL_1]');
    expect(seenText).toContain('[PHONE_1]');
    expect(res.body.mode).toBe('full');
  });

  it('handles zero points without crashing and returns missing fields plus notice', async () => {
    const fakeAI = {
      isConfigured: true,
      async extractRequirements() {
        return { ok: true, data: { isWebsiteRequest: true, points: [] } };
      },
    };
    const app = createApp({ config: baseConfig, aiClient: fakeAI });
    const res = await request(app).post('/api/review').send({ maskedText: 'Hello, can we talk?' });
    expect(res.status).toBe(200);
    expect(res.body.notice).toMatch(/no website requirements/i);
    expect(res.body.points.some((p) => p.label === 'Missing')).toBe(true);
  });

  it('detects non-website requests like logo-only or mobile apps', async () => {
    const fakeAI = {
      isConfigured: true,
      async extractRequirements() {
        return { ok: true, data: { isWebsiteRequest: false, points: [] } };
      },
    };
    const app = createApp({ config: baseConfig, aiClient: fakeAI });
    const res = await request(app)
      .post('/api/review')
      .send({ maskedText: 'We need a mobile app for Android and iOS only.' });
    expect(res.status).toBe(200);
    expect(res.body.notice).toMatch(/website requests only/i);
    expect(res.body.points).toEqual([]);
  });

  it('supports POST /api/recompute without calling AI', async () => {
    let aiCalled = false;
    const fakeAI = {
      isConfigured: true,
      async extractRequirements() {
        aiCalled = true;
        return { ok: false, reason: 'api_error' };
      },
    };
    const app = createApp({ config: baseConfig, aiClient: fakeAI });
    const res = await request(app)
      .post('/api/recompute')
      .send({
        points: [
          {
            id: 'pt_1',
            type: 'deliverable',
            field: 'pages',
            text: 'Menu page',
            quote: 'menu',
            label: 'Confirmed',
            source: 'user',
          },
          {
            id: 'missing_text_writer',
            type: 'responsibility',
            field: 'text_writer',
            text: 'Who writes the website text',
            quote: '',
            label: 'Missing',
            source: 'rule',
          },
        ],
        excluded: [],
        links: null,
      });

    expect(res.status).toBe(200);
    expect(aiCalled).toBe(false);
    expect(res.body.questions.length).toBe(1);
    expect(res.body.work.some((w) => w.id === 'page_menu')).toBe(true);
    expect(res.body.doneWhen.some((d) => d.includes('Menu page is done when'))).toBe(true);
  });

  it('enforces ALLOWED_ORIGIN CORS restriction', async () => {
    const app = createApp({ config: baseConfig, aiClient: { isConfigured: false } });
    const blocked = await request(app).get('/api/health').set('Origin', 'https://evil.example.com');
    expect(blocked.status).toBe(403);
    expect(blocked.body.error).toMatch(/origin/i);
  });

  it('returns invalid JSON body error cleanly without stack traces', async () => {
    const app = createApp({ config: baseConfig, aiClient: { isConfigured: false } });
    const res = await request(app)
      .post('/api/review')
      .set('Content-Type', 'application/json')
      .send('{"maskedText": ');
    expect(res.status).toBe(400);
    expect(res.body.stack).toBeUndefined();
  });

  it('allows rapid POST /api/recompute edits without hitting the /api/review rate limit', async () => {
    const app = createApp({
      config: { ...baseConfig, rateLimitPerMinute: 2 },
      aiClient: { isConfigured: false },
    });

    const r1 = await request(app).post('/api/review').send({ maskedText: 'Need a menu page.' });
    const r2 = await request(app).post('/api/review').send({ maskedText: 'Need a menu page.' });
    const r3 = await request(app).post('/api/review').send({ maskedText: 'Need a menu page.' });
    expect(r1.status).toBe(200);
    expect(r2.status).toBe(200);
    expect(r3.status).toBe(429);

    for (let i = 0; i < 12; i += 1) {
      const rc = await request(app).post('/api/recompute').send({ points: [], excluded: [] });
      expect(rc.status).toBe(200);
    }
  });
});
