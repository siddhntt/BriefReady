// Client unit tests for masking phones/emails and sparing prices, years, dates, and Unicode.
import { describe, expect, it } from 'vitest';
import { maskSensitive, restorePlaceholders } from '../src/lib/mask.js';

describe('client maskSensitive', () => {
  it('masks +91, hyphenated, spaced, landline, and plain 10-digit phones plus emails', () => {
    const msg =
      'Mail hello@shop.co or call +91 98765 43210, 98765-43210, (022) 2345-6789, 011 4567 8901.';
    const { maskedText, map, items } = maskSensitive(msg);

    expect(maskedText).toContain('[EMAIL_1]');
    expect(maskedText).toContain('[PHONE_1]');
    expect(maskedText).toContain('[PHONE_2]');
    expect(maskedText).toContain('[PHONE_3]');
    expect(maskedText).toContain('[PHONE_4]');
    expect(maskedText).not.toContain('hello@shop.co');
    expect(maskedText).not.toContain('98765');
    expect(maskedText).not.toContain('2345-6789');
    expect(maskedText).not.toContain('4567 8901');
    expect(items.length).toBe(5);

    expect(restorePlaceholders(maskedText, map)).toBe(msg);
  });

  it('does not mask prices, years, or dates', () => {
    const msg =
      'Budget ₹50,000, Rs. 15000, $1,200.50, 25000/-. Launch 12/05/2026 or 2026-12-29 in 2026.';
    const { maskedText, items } = maskSensitive(msg);
    expect(maskedText).toBe(msg);
    expect(items).toEqual([]);
  });

  it('handles emoji and Devanagari safely', () => {
    const msg = 'नमस्ते! Bakery 🍰 email: cake@test.in';
    const { maskedText, map } = maskSensitive(msg);
    expect(maskedText).toBe('नमस्ते! Bakery 🍰 email: [EMAIL_1]');
    expect(restorePlaceholders(maskedText, map)).toBe(msg);
  });
});
