// Tests Gemini failure/invalid-JSON fallback behavior and partial rule-based extraction.
import { describe, expect, it } from 'vitest';
import { PARTIAL_NOTICE, reviewMessage } from '../src/core/classify.js';
import { parseAndValidateExtraction } from '../src/ai/schema.js';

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
});
