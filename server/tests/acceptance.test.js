// Main acceptance test for the bakery client request flow using a fixed fake AI reply.
import { describe, expect, it } from 'vitest';
import { reviewMessage, recomputeBrief } from '../src/core/classify.js';

const BAKERY_INPUT =
  "Hi! Need a modern website for our bakery, jaldi chahiye. It should have a menu and contact page. Maybe online ordering later. We'll send photos.";

function makeFakeBakeryAI() {
  return {
    isConfigured: true,
    async extractRequirements() {
      return {
        ok: true,
        data: {
          isWebsiteRequest: true,
          points: [
            {
              type: 'deliverable',
              field: 'business',
              text: 'Website for a bakery',
              quote: 'website for our bakery',
              doubt: false,
              doubtReason: '',
              label: 'Confirmed', // Should be ignored by code
            },
            {
              type: 'constraint',
              field: 'design_style',
              text: 'Modern style',
              quote: 'modern',
              doubt: false, // Rule must still mark Unclear because "modern" is inside quote
              doubtReason: '',
            },
            {
              type: 'date',
              field: 'deadline',
              text: 'Delivery date (jaldi chahiye)',
              quote: 'jaldi chahiye',
              doubt: false, // Rule must still mark Unclear because "jaldi" is inside quote
              doubtReason: '',
            },
            {
              type: 'deliverable',
              field: 'pages',
              text: 'Menu page',
              quote: 'menu',
              doubt: false,
              doubtReason: '',
            },
            {
              type: 'deliverable',
              field: 'pages',
              text: 'Contact page',
              quote: 'contact page',
              doubt: false,
              doubtReason: '',
            },
            {
              type: 'feature',
              field: 'feature',
              text: 'Online ordering',
              quote: 'online ordering',
              doubt: false, // Rule must catch "Maybe ... later" in clause
              doubtReason: '',
            },
            {
              type: 'responsibility',
              field: 'photos',
              text: 'Client sends photos',
              quote: "We'll send photos",
              doubt: false,
              doubtReason: '',
            },
          ],
        },
      };
    },
  };
}

describe('Bakery acceptance test', () => {
  it('produces expected labels, missing fields, ordered questions, and startable work', async () => {
    const result = await reviewMessage({
      maskedText: BAKERY_INPUT,
      aiClient: makeFakeBakeryAI(),
    });

    expect(result.mode).toBe('full');

    const confirmedTexts = result.points.filter((p) => p.label === 'Confirmed').map((p) => p.text);
    const unclearTexts = result.points.filter((p) => p.label === 'Unclear').map((p) => p.text);
    const missingFields = result.points.filter((p) => p.label === 'Missing').map((p) => p.field);

    expect(confirmedTexts).toEqual([
      'Website for a bakery',
      'Menu page',
      'Contact page',
      'Client sends photos',
    ]);
    expect(unclearTexts).toEqual([
      'Modern style',
      'Delivery date (jaldi chahiye)',
      'Online ordering',
    ]);
    expect(missingFields).toEqual(['text_writer', 'contact_method']);

    expect(result.questions.length).toBe(5);
    expect(result.questions[0].blocks.sort()).toEqual(['page_contact', 'page_menu']);
    expect(result.questions[0].text.toLowerCase()).toContain('write');
    expect(result.questions[1].category).toBe('deadline');
    expect(result.questions[1].text).toContain('jaldi chahiye');
    expect(result.questions[2].text.toLowerCase()).toContain('online ordering');
    expect(result.questions[3].text.toLowerCase()).toContain('phone');
    expect(result.questions[3].text.toLowerCase()).toContain('form');
    expect(result.questions[4].text.toLowerCase()).toContain('modern');

    const canStart = result.work.filter((w) => w.canStart).map((w) => w.title);
    expect(canStart).toEqual(['Page layout and navigation']);

    expect(result.doneWhen.some((d) => d.includes('Menu page is done when'))).toBe(true);
    expect(result.doneWhen.some((d) => d.includes('Contact page is done when'))).toBe(true);
    expect(result.doneWhen.some((d) => d.includes('Website for a bakery'))).toBe(false);
    expect(result.doneWhen.some((d) => d.toLowerCase().includes('online ordering'))).toBe(false);

    const ready = result.checklist.filter((c) => c.group === 'ready');
    const waiting = result.checklist.filter((c) => c.group === 'waiting');
    expect(ready.map((r) => r.text)).toEqual(['Page layout and navigation']);
    expect(waiting.length).toBeGreaterThanOrEqual(4);

    // Recompute preserves user edits and updates ordering when blocker links change
    const updatedLinks = [
      { questionId: result.questions[4].id, workId: 'page_menu' },
      { questionId: result.questions[4].id, workId: 'page_contact' },
      { questionId: result.questions[4].id, workId: 'visual_design' },
    ];
    const editedPoints = result.points.map((p) =>
      p.text === 'Online ordering' ? { ...p, label: 'Confirmed', source: 'user' } : p
    );
    const recomputed = recomputeBrief({
      points: editedPoints,
      excluded: result.excluded,
      links: updatedLinks,
    });
    expect(recomputed.questions[0].text.toLowerCase()).toContain('modern');
    expect(recomputed.doneWhen.some((d) => d.toLowerCase().includes('online ordering'))).toBe(true);
  });
});
