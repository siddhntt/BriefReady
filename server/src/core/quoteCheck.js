// Verifies AI quotes exist verbatim as whole words and actually support the stated feature/page.
import { extractConcepts, findWholeWordOccurrences, normalizeForMatch } from './normalize.js';

// Specific feature/page concepts that must be evidenced in the quote if named in point text.
const STRICT_CONCEPTS = new Set([
  'menu',
  'contact',
  'about',
  'home',
  'services',
  'gallery',
  'portfolio',
  'blog',
  'shop',
  'online_ordering',
  'online_payment',
  'login',
  'booking',
  'cart',
  'search',
  'newsletter',
  'whatsapp',
  'map',
  'faq',
  'testimonials',
  'pricing',
  'careers',
  'admin_panel',
  'dark_mode',
  'multilingual',
  'chat',
  'seo',
  'analytics',
  'hosting',
  'domain',
  'video',
  'photos',
]);

// Related concepts that count as supporting each other (e.g., "online ordering" covers "order").
const SUPPORTING_CONCEPTS = {
  online_ordering: ['online_ordering', 'shop'],
  online_payment: ['online_payment'],
  contact: ['contact', 'whatsapp'],
  shop: ['shop', 'online_ordering', 'cart'],
  gallery: ['gallery', 'photos'],
};

const CONTACT_METHOD_EVIDENCE_RE =
  /\b(?:call|phone|email|mail|form|whatsapp|dm|sms|reach|message)\b|\[(?:email|phone)_\d+\]/i;
const PAYMENT_SHORT_RE = /\bpay(?:ment|ing|ments)?\b|\bupi\b|\brazorpay\b|\bstripe\b|\bcheckout\b/i;
const ORDER_SHORT_RE = /\border(?:ing|s)?\b/i;

export function quoteSupportsText(text, quote, field) {
  const textConcepts = extractConcepts(text);
  const quoteConcepts = extractConcepts(quote);
  const quoteNorm = normalizeForMatch(quote);

  for (const concept of textConcepts) {
    if (!STRICT_CONCEPTS.has(concept)) continue;

    // Allow contact_method descriptions like "Contact via phone" when quote has phone/email/call.
    if (
      concept === 'contact' &&
      field === 'contact_method' &&
      CONTACT_METHOD_EVIDENCE_RE.test(quoteNorm)
    ) {
      continue;
    }
    if (concept === 'online_payment' && PAYMENT_SHORT_RE.test(quoteNorm)) continue;
    if (concept === 'online_ordering' && ORDER_SHORT_RE.test(quoteNorm)) continue;

    const allowed = SUPPORTING_CONCEPTS[concept] || [concept];
    const supported = allowed.some((c) => quoteConcepts.has(c));
    if (!supported) {
      return { ok: false, unsupportedConcept: concept };
    }
  }
  return { ok: true, unsupportedConcept: null };
}

export function checkQuote(point, messageNorm) {
  const quoteNorm = normalizeForMatch(point.quote);
  if (!quoteNorm) {
    return { ok: false, occurrences: [], reason: 'Missing quote.' };
  }

  const occurrences = findWholeWordOccurrences(messageNorm, quoteNorm);
  if (occurrences.length === 0) {
    return {
      ok: false,
      occurrences: [],
      reason: 'Quote does not appear in message as whole words.',
    };
  }

  const support = quoteSupportsText(point.text, point.quote, point.field);
  if (!support.ok) {
    return {
      ok: false,
      occurrences,
      reason: `Quote does not support mentioned feature or page "${support.unsupportedConcept}".`,
    };
  }

  return { ok: true, occurrences, quoteNorm };
}
