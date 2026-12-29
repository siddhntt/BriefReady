// Tests Gemini/Groq fallback behavior, Groq client validation, and partial rule-based extraction.
import { describe, expect, it, vi } from 'vitest';
import { PARTIAL_NOTICE, reviewMessage } from '../src/core/classify.js';
import { parseAndValidateExtraction } from '../src/ai/schema.js';
import { createGroqClient } from '../src/ai/groqClient.js';
import { createFallbackAiClient } from '../src/ai/aiClient.js';

describe('Fallback and partial mode', () => {
  it('switches to partial mode with exact notice when Gemini fails or has no key', async () => {
    const failingAI = {
      isConfigured: false,
      async extractRequirements() {
        return { ok: false, reason: 'missing_key', message: 'No key' };
      },
    };
    const msg =
      "Need a website for our bakery, jaldi chahiye. Menu and contact page. Blog nahi chahiye. We'll send photos.";
    const res = await reviewMessage({ maskedText: msg, aiClient: failingAI });

    expect(res.mode).toBe('partial');
    expect(res.notice).toBe(PARTIAL_NOTICE);
    // Non-excluded keyword matches must be Unclear, never Confirmed
    const confirmed = res.points.filter((p) => p.label === 'Confirmed');
    expect(confirmed.length).toBe(0);
    expect(res.points.some((p) => p.label === 'Unclear' && p.source === 'keyword')).toBe(true);
    // Clear refusals may still be Excluded
    expect(res.excluded.some((e) => e.text.toLowerCase().includes('blog'))).toBe(true);
  });

  it('rejects malformed JSON and missing points array in schema validator', () => {
    expect(parseAndValidateExtraction('not json').ok).toBe(false);
    expect(parseAndValidateExtraction('{}').ok).toBe(false);
    expect(parseAndValidateExtraction('[]').ok).toBe(false);
    expect(parseAndValidateExtraction('').ok).toBe(false);
  });

  it('switches to partial mode when AI returns invalid JSON error after retry', async () => {
    const badJsonAI = {
      isConfigured: true,
      async extractRequirements() {
        return { ok: false, reason: 'invalid_json', message: 'AI response was not valid JSON.' };
      },
    };
    const res = await reviewMessage({
      maskedText: 'Need a website with about page and gallery.',
      aiClient: badJsonAI,
    });
    expect(res.mode).toBe('partial');
    expect(res.notice).toBe(PARTIAL_NOTICE);
  });

  it('falls back to Groq when Gemini fails and still enforces deterministic rules', async () => {
    const primary = {
      isConfigured: true,
      extractRequirements: vi.fn().mockResolvedValue({
        ok: false,
        reason: 'rate_limit',
        message: 'Quota exceeded',
      }),
    };

    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        choices: [
          {
            message: {
              content: JSON.stringify({
                isWebsiteRequest: true,
                points: [
                  {
                    type: 'deliverable',
                    field: 'business',
                    text: 'Website for bakery',
                    quote: 'website for our bakery',
                    doubt: false,
                    doubtReason: '',
                    label: 'Confirmed',
                  },
                  {
                    type: 'feature',
                    field: 'feature',
                    text: 'Online ordering',
                    quote: 'online ordering',
                    doubt: false,
                    doubtReason: '',
                    label: 'Confirmed', // Must be overridden by hedge rule
                  },
                ],
              }),
            },
          },
        ],
      }),
    });

    const backup = createGroqClient({
      apiKey: 'gsk_test',
      model: 'llama-3.3-70b-versatile',
      fetchFn: fetchMock,
    });
    const aiClient = createFallbackAiClient({ primary, backup });

    const res = await reviewMessage({
      maskedText: 'Need a website for our bakery. Maybe online ordering later.',
      aiClient,
    });

    expect(primary.extractRequirements).toHaveBeenCalledTimes(1);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(res.mode).toBe('full');
    expect(res.points.find((p) => p.text === 'Website for bakery')?.label).toBe('Confirmed');
    expect(res.points.find((p) => p.text === 'Online ordering')?.label).toBe('Unclear');
  });

  it('retries Groq once on invalid JSON and handles rate limits or missing keys', async () => {
    const unconfigured = createGroqClient({ apiKey: '' });
    expect(unconfigured.isConfigured).toBe(false);
    expect((await unconfigured.extractRequirements('hello')).reason).toBe('missing_key');

    const retryFetch = vi
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ choices: [{ message: { content: 'not valid json' } }] }),
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          choices: [
            {
              message: {
                content: JSON.stringify({
                  isWebsiteRequest: true,
                  points: [],
                }),
              },
            },
          ],
        }),
      });

    const retryClient = createGroqClient({ apiKey: 'gsk_test', fetchFn: retryFetch });
    const retryRes = await retryClient.extractRequirements('Hello');
    expect(retryRes.ok).toBe(true);
    expect(retryFetch).toHaveBeenCalledTimes(2);

    const rateLimitFetch = vi.fn().mockResolvedValue({ ok: false, status: 429 });
    const rateClient = createGroqClient({ apiKey: 'gsk_test', fetchFn: rateLimitFetch });
    const rateRes = await rateClient.extractRequirements('Hello');
    expect(rateRes.ok).toBe(false);
    expect(rateRes.reason).toBe('rate_limit');
  });

  it('drops to partial mode when both Gemini and Groq fail', async () => {
    const primary = {
      isConfigured: true,
      extractRequirements: vi.fn().mockResolvedValue({ ok: false, reason: 'api_error' }),
    };
    const backup = {
      isConfigured: true,
      extractRequirements: vi.fn().mockResolvedValue({ ok: false, reason: 'timeout' }),
    };
    const aiClient = createFallbackAiClient({ primary, backup });

    const res = await reviewMessage({
      maskedText: 'Need a website with menu page.',
      aiClient,
    });

    expect(primary.extractRequirements).toHaveBeenCalledTimes(1);
    expect(backup.extractRequirements).toHaveBeenCalledTimes(1);
    expect(res.mode).toBe('partial');
    expect(res.notice).toBe(PARTIAL_NOTICE);
  });
});
