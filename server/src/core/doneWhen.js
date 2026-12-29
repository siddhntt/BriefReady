// Builds "Done when" acceptance lines strictly from Confirmed items (never Unclear or Excluded).
import { PAGE_CONCEPTS } from '../data/wordLists.js';
import { PAGE_DONE_WHEN_TEMPLATES } from '../data/templates.js';
import { extractConcepts } from './normalize.js';

export function buildDoneWhen(points) {
  const confirmed = points.filter((p) => p.label === 'Confirmed');
  if (confirmed.length === 0) return [];

  const confirmedContactMethodPoint = confirmed.find((p) => p.field === 'contact_method');
  const contactMethod = confirmedContactMethodPoint
    ? confirmedContactMethodPoint.quote || confirmedContactMethodPoint.text
    : '';

  const doneWhen = [];
  const emittedPages = new Set();
  const emittedTextKeys = new Set();

  for (const p of confirmed) {
    if (p.type !== 'deliverable' && p.type !== 'feature' && p.field !== 'pages') continue;

    const concepts = extractConcepts(`${p.text || ''} ${p.quote || ''}`);
    const pageMatches = PAGE_CONCEPTS.filter((k) => {
      if (!concepts.has(k)) return false;
      if (
        k === 'shop' &&
        !/\b(?:shop|store|ecommerce|e-commerce|dukaan)\b/i.test(`${p.text || ''} ${p.quote || ''}`)
      ) {
        return false;
      }
      return true;
    });

    if (pageMatches.length > 0 && (p.field === 'pages' || p.type === 'deliverable')) {
      for (const pageKey of pageMatches) {
        if (emittedPages.has(pageKey)) continue;
        emittedPages.add(pageKey);
        const fn = PAGE_DONE_WHEN_TEMPLATES[pageKey];
        const line = fn ? fn({ contactMethod }) : `${p.text}: To be confirmed`;
        doneWhen.push(line);
      }
      continue;
    }

    // Business website deliverable without a specific page template or standalone confirmed feature.
    const key = (p.text || '').trim().toLowerCase();
    if (!key || emittedTextKeys.has(key)) continue;
    emittedTextKeys.add(key);
    doneWhen.push(`${p.text}: To be confirmed`);
  }

  return doneWhen;
}
