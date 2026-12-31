// Builds "Done when" acceptance lines strictly from Confirmed items (never Unclear or Excluded).
import { PAGE_DONE_WHEN_TEMPLATES } from '../data/templates.js';
import { extractPageKeysFromPoint } from './blockers.js';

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
  const businessItems = [];

  for (const p of confirmed) {
    if (p.type !== 'deliverable' && p.type !== 'feature' && p.field !== 'pages') continue;

    if (p.field === 'business') {
      businessItems.push(p);
      continue;
    }

    const pageMatches =
      p.field === 'pages' || p.type === 'deliverable' ? extractPageKeysFromPoint(p) : [];

    if (pageMatches.length > 0) {
      for (const pageKey of pageMatches) {
        if (emittedPages.has(pageKey)) continue;
        emittedPages.add(pageKey);
        const fn = PAGE_DONE_WHEN_TEMPLATES[pageKey];
        if (fn) {
          doneWhen.push(fn({ contactMethod }));
        }
      }
      continue;
    }

    // Custom confirmed page or standalone confirmed feature without a built-in page template.
    const key = (p.text || '').trim().toLowerCase();
    if (!key || emittedTextKeys.has(key)) continue;
    emittedTextKeys.add(key);
    doneWhen.push(`${p.text} is done when [To be confirmed: final scope and finish criteria].`);
  }

  // Show overall-site finish line only when no specific Confirmed pages or features exist yet.
  if (doneWhen.length === 0) {
    for (const b of businessItems) {
      const key = (b.text || '').trim().toLowerCase();
      if (!key || emittedTextKeys.has(key)) continue;
      emittedTextKeys.add(key);
      doneWhen.push(
        `${b.text} is done when [To be confirmed: pages, content, and launch details].`
      );
    }
  }

  return doneWhen;
}
