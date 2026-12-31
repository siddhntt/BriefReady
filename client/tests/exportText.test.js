// Client unit tests for plain-text WhatsApp/email export and placeholder restoration.
import { describe, expect, it } from 'vitest';
import {
  formatBriefText,
  formatEverythingText,
  formatQuestionsText,
} from '../src/lib/exportText.js';

describe('exportText', () => {
  const sampleBrief = {
    points: [
      { id: '1', label: 'Confirmed', text: 'Contact via [PHONE_1]', quote: 'call [PHONE_1]' },
      { id: '2', label: 'Unclear', text: 'Modern style', quote: 'modern' },
      { id: '3', label: 'Missing', text: 'Who writes the website text', quote: '' },
    ],
    excluded: [{ id: 'ex1', text: 'Blog', quote: 'no blog' }],
    work: [{ id: 'layout_nav', title: 'Page layout and navigation', canStart: true }],
    questions: [{ id: 'q1', text: 'Call [PHONE_1] or email [EMAIL_1]?' }],
    doneWhen: ['Contact page is done when it shows [To be confirmed: phone, form or both].'],
    checklist: [
      { id: 'c1', text: 'Page layout and navigation', group: 'ready' },
      { id: 'c2', text: 'Contact page', group: 'waiting' },
    ],
  };
  const maskMap = { '[PHONE_1]': '+91 98765 43210', '[EMAIL_1]': 'owner@bakery.in' };

  it('restores real phone/email locally and preserves "To be confirmed"', () => {
    const briefText = formatBriefText(sampleBrief, maskMap);
    expect(briefText).toContain('+91 98765 43210');
    expect(briefText).not.toContain('[PHONE_1]');
    expect(briefText).toContain('To be confirmed');

    const qText = formatQuestionsText(sampleBrief, maskMap);
    expect(qText).toContain('+91 98765 43210');
    expect(qText).toContain('owner@bakery.in');

    const all = formatEverythingText(sampleBrief, maskMap);
    expect(all).toContain('BRIEF SUMMARY');
    expect(all).toContain('QUESTIONS FOR THE CLIENT');
    expect(all).toContain('CHECKLIST');
  });

  it('marks edited points separately from their original client quote', () => {
    const editedBrief = {
      ...sampleBrief,
      points: [
        {
          id: '1',
          label: 'Confirmed',
          text: 'Menu page with downloadable PDF',
          quote: 'menu page',
          editedByUser: true,
        },
        {
          id: '2',
          label: 'Confirmed',
          text: 'Add Instagram link',
          quote: '',
          source: 'user',
        },
      ],
    };
    const text = formatBriefText(editedBrief, {});
    expect(text).toContain(
      '- Menu page with downloadable PDF (Edited by you; original client quote: "menu page")'
    );
    expect(text).toContain('- Add Instagram link (Added by you)');
  });

  it('includes an ORIGINAL REQUEST section when originalText is supplied', () => {
    const everything = formatEverythingText(
      sampleBrief,
      maskMap,
      'Need a site. Call [PHONE_1] or mail [EMAIL_1].'
    );
    expect(everything).toContain('ORIGINAL REQUEST');
    expect(everything).toContain('Need a site. Call +91 98765 43210 or mail owner@bakery.in.');
  });
});
