// Client unit tests for quote highlighting including masked email/phone placeholders.
import { describe, expect, it } from 'vitest';
import { maskSensitive } from '../src/lib/mask.js';
import { buildHighlightSegments } from '../src/lib/highlight.js';

describe('buildHighlightSegments', () => {
  it('highlights quotes containing masked placeholders inside the original unmasked text', () => {
    const original = 'Need a contact page. Call me on +91 98765 43210 or email a@b.com.';
    const { map } = maskSensitive(original);
    const segments = buildHighlightSegments(original, ['Call me on [PHONE_1]'], map);
    const highlighted = segments.filter((s) => s.highlighted).map((s) => s.text);
    expect(highlighted).toEqual(['Call me on +91 98765 43210']);
  });

  it('highlights multiple contradiction quotes', () => {
    const original = 'Add a blog please. Actually blog nahi chahiye.';
    const segments = buildHighlightSegments(original, ['Add a blog', 'blog nahi chahiye'], {});
    const highlighted = segments.filter((s) => s.highlighted).map((s) => s.text);
    expect(highlighted).toEqual(['Add a blog', 'blog nahi chahiye']);
  });
});
