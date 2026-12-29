// Adds Missing points only for required Round 2 fields not covered by any point or exclusion.
import { REQUIRED_FIELDS } from '../data/fields.js';
import { extractConcepts } from './normalize.js';

function hasContactRequest(activePoints) {
  return activePoints.some((item) => {
    if (item.field === 'contact_method') return true;
    if (item.label === 'Missing') return false;
    const concepts = extractConcepts(`${item.text || ''} ${item.quote || ''}`);
    return concepts.has('contact');
  });
}

function getCoveredFields(points, excluded) {
  const covered = new Set();

  for (const p of points) {
    if (p.label === 'Missing') continue;
    if (p.field) covered.add(p.field);

    const text = `${p.text || ''} ${p.quote || ''}`;
    const concepts = extractConcepts(text);
    if (p.type === 'date') covered.add('deadline');
    if (p.field === 'pages') covered.add('pages');
    if (concepts.has('photos')) covered.add('photos');
    if (
      p.field === 'text_writer' ||
      (p.type === 'responsibility' && /\b(?:text|copy|content|write)\b/i.test(text))
    ) {
      covered.add('text_writer');
    }
    if (p.field === 'design_style') covered.add('design_style');
    if (p.field === 'business') covered.add('business');
    if (p.field === 'contact_method') covered.add('contact_method');
  }

  for (const ex of excluded) {
    if (ex.field) covered.add(ex.field);
    const exConcepts = extractConcepts(`${ex.text || ''} ${ex.quote || ''}`);
    if (exConcepts.has('photos')) covered.add('photos');
  }

  return covered;
}

export function buildMissingFields(points, excluded = []) {
  const existingMissing = points.filter((p) => p.label === 'Missing');
  const activePoints = points.filter((p) => p.label !== 'Missing');
  const covered = getCoveredFields(activePoints, excluded);
  const needsContactMethod = hasContactRequest(activePoints);

  // If recomputing after user edits/removals, preserve user-dismissed or user-edited missing items:
  // callers pass the current points list; this helper computes fresh Missing items from active points.
  const missing = [];
  for (const def of REQUIRED_FIELDS) {
    if (def.conditionalOnContact && !needsContactMethod) continue;
    if (covered.has(def.field)) continue;

    // Avoid duplicating an existing Missing item for the same field.
    const alreadyExists = existingMissing.some((m) => m.field === def.field);
    if (alreadyExists) continue;

    missing.push({
      id: `missing_${def.field}`,
      type:
        def.field === 'deadline'
          ? 'date'
          : def.field === 'text_writer' || def.field === 'photos'
            ? 'responsibility'
            : 'constraint',
      field: def.field,
      text: def.missingText,
      quote: '',
      label: 'Missing',
      source: 'rule',
      needsReview: false,
      reason: def.conditionalOnContact
        ? 'Contact page was requested, so contact method details are needed.'
        : 'Not mentioned in the client message.',
    });
  }

  return missing;
}
