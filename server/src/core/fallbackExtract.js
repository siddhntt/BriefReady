// Rule-based keyword fallback extractor used when Gemini is unavailable, fails, or has no key.
import {
  CONCEPT_SYNONYMS,
  PAGE_CONCEPTS,
  VAGUE_SCOPE_PHRASES,
  VAGUE_STYLE_WORDS,
  VAGUE_TIME_WORDS,
} from '../data/wordLists.js';
import { findWholeWordOccurrences, normalizeForMatch } from './normalize.js';

const FEATURE_KEYS = [
  'online_ordering',
  'online_payment',
  'login',
  'booking',
  'cart',
  'search',
  'newsletter',
  'whatsapp',
  'map',
  'admin_panel',
  'dark_mode',
  'multilingual',
  'chat',
  'seo',
  'analytics',
  'video',
];

const DEADLINE_PATTERNS = [
  /\bno\s+later\s+than\s+[A-Za-z0-9,\s/-]{2,24}/gi,
  /\bby\s+(?:this\s+|next\s+)?(?:monday|tuesday|wednesday|thursday|friday|saturday|sunday|tomorrow|weekend|month\s+end|end\s+of\s+(?:the\s+)?(?:week|month)|[0-9]{1,2}(?:st|nd|rd|th)?\s+[A-Za-z]+|[0-9]{1,2}[/-][0-9]{1,2}(?:[/-][0-9]{2,4})?)/gi,
  /\b(?:next\s+week|this\s+week|next\s+month|this\s+friday|tomorrow|kal\s+tak|agle\s+hafte|is\s+hafte|jaldi\s+chahiye|jaldi\s+chaahiye)\b/gi,
];

const PHOTO_RESPONSIBILITY_RE =
  /\b(?:we'?ll|we\s+will|i'?ll|i\s+will|client\s+will|hum|main)\s+(?:send|share|provide|give|bhej(?:\w*)?)\s+(?:the\s+|our\s+)?(?:photos?|pictures?|images?|pics?|tasveer\w*)/gi;

const TEXT_RESPONSIBILITY_RE =
  /\b(?:we'?ll|we\s+will|i'?ll|i\s+will|client\s+will|you\s+(?:can|will|should)|hum|main)\s+(?:write|send|share|provide|likh\w*)\s+(?:the\s+|our\s+)?(?:text|content|copy|write-?up|descriptions?)/gi;

const WEBSITE_BUSINESS_RE =
  /\b(?:website|web\s+site|landing\s+page|online\s+store|online\s+shop|ecommerce|e-commerce|site)\s+(?:for|of)\s+(?:our\s+|my\s+|a\s+|an\s+)?[A-Za-z0-9'&-]+(?:\s+[A-Za-z0-9'&-]+){0,2}/gi;

const HINGLISH_WEBSITE_RE =
  /\b(?:humare|hamare|mere|apne|ek)\s+[A-Za-z0-9'&-]+(?:\s+[A-Za-z0-9'&-]+){0,2}\s+(?:ke\s+liye\s+)?(?:website|site|webpage)\b/gi;

function sliceOriginalAt(rawText, rawRegex) {
  const results = [];
  rawRegex.lastIndex = 0;
  let m;
  while ((m = rawRegex.exec(rawText)) !== null) {
    results.push({ quote: m[0].trim(), index: m.index });
  }
  return results;
}

function findRawPhraseMatch(rawText, phrase) {
  const rawNorm = normalizeForMatch(rawText);
  const phraseNorm = normalizeForMatch(phrase);
  const hits = findWholeWordOccurrences(rawNorm, phraseNorm);
  if (hits.length === 0) return null;
  // Extract substring directly from rawText (case-insensitive whole word) for clean verbatim quotes.
  const escaped = phrase.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\s+/g, '\\s+');
  const re = new RegExp(`(?<![\\p{L}\\p{N}])${escaped}(?![\\p{L}\\p{N}])`, 'giu');
  const match = re.exec(rawText);
  return match ? match[0] : null;
}

function formatConceptLabel(key) {
  return key.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
}

export function fallbackExtract(rawText) {
  const points = [];
  const addedKeys = new Set();

  function addItem(dedupeKey, item) {
    if (!item.quote || addedKeys.has(dedupeKey)) return;
    addedKeys.add(dedupeKey);
    points.push({
      ...item,
      doubt: true,
      doubtReason: 'Extracted by fallback keywords; verify in the original message.',
    });
  }

  for (const hit of sliceOriginalAt(rawText, WEBSITE_BUSINESS_RE)) {
    addItem(`business:${hit.quote.toLowerCase()}`, {
      type: 'deliverable',
      field: 'business',
      text: hit.quote,
      quote: hit.quote,
    });
  }

  for (const hit of sliceOriginalAt(rawText, HINGLISH_WEBSITE_RE)) {
    addItem(`business:${hit.quote.toLowerCase()}`, {
      type: 'deliverable',
      field: 'business',
      text: hit.quote,
      quote: hit.quote,
    });
  }

  // Fallback bare website mention if no "website for X" matched.
  if (!points.some((p) => p.field === 'business')) {
    const bareSite =
      findRawPhraseMatch(rawText, 'website') || findRawPhraseMatch(rawText, 'landing page');
    if (bareSite) {
      addItem('business:bare_website', {
        type: 'deliverable',
        field: 'business',
        text: bareSite,
        quote: bareSite,
      });
    }
  }

  // Pages
  for (const pageKey of PAGE_CONCEPTS) {
    const synonyms = CONCEPT_SYNONYMS[pageKey] || [pageKey];
    for (const syn of synonyms) {
      const match = findRawPhraseMatch(rawText, syn);
      if (match) {
        addItem(`page:${pageKey}`, {
          type: 'deliverable',
          field: 'pages',
          text: `${formatConceptLabel(pageKey)} page`,
          quote: match,
        });
        break;
      }
    }
  }

  // Features
  for (const featureKey of FEATURE_KEYS) {
    const synonyms = CONCEPT_SYNONYMS[featureKey] || [featureKey];
    for (const syn of synonyms) {
      const match = findRawPhraseMatch(rawText, syn);
      if (match) {
        addItem(`feature:${featureKey}`, {
          type: 'feature',
          field: 'feature',
          text: formatConceptLabel(featureKey),
          quote: match,
        });
        break;
      }
    }
  }

  // Responsibilities
  for (const hit of sliceOriginalAt(rawText, PHOTO_RESPONSIBILITY_RE)) {
    addItem(`photos:${hit.quote.toLowerCase()}`, {
      type: 'responsibility',
      field: 'photos',
      text: `Photos: ${hit.quote}`,
      quote: hit.quote,
    });
  }

  for (const hit of sliceOriginalAt(rawText, TEXT_RESPONSIBILITY_RE)) {
    addItem(`text_writer:${hit.quote.toLowerCase()}`, {
      type: 'responsibility',
      field: 'text_writer',
      text: `Text content: ${hit.quote}`,
      quote: hit.quote,
    });
  }

  // Deadlines (keep exact phrasing — never convert to calendar date).
  for (const re of DEADLINE_PATTERNS) {
    for (const hit of sliceOriginalAt(rawText, re)) {
      addItem(`deadline:${hit.quote.toLowerCase()}`, {
        type: 'date',
        field: 'deadline',
        text: `Delivery timing: ${hit.quote}`,
        quote: hit.quote,
      });
    }
  }

  for (const word of VAGUE_TIME_WORDS) {
    const match = findRawPhraseMatch(rawText, word);
    if (
      match &&
      !points.some((p) => p.field === 'deadline' && normalizeForMatch(p.quote).includes(word))
    ) {
      addItem(`deadline_vague:${word}`, {
        type: 'date',
        field: 'deadline',
        text: `Timing: ${match}`,
        quote: match,
      });
    }
  }

  // Vague style words
  for (const word of VAGUE_STYLE_WORDS) {
    const match = findRawPhraseMatch(rawText, word);
    if (match) {
      addItem(`style:${word}`, {
        type: 'constraint',
        field: 'design_style',
        text: `Design style: ${match}`,
        quote: match,
      });
    }
  }

  // Vague scope phrases
  for (const phrase of VAGUE_SCOPE_PHRASES) {
    const match = findRawPhraseMatch(rawText, phrase);
    if (match) {
      addItem(`scope:${phrase}`, {
        type: 'constraint',
        field: 'pages',
        text: `Scope note: ${match}`,
        quote: match,
      });
    }
  }

  return points;
}
