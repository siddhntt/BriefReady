// Masks emails and phone numbers in the browser and restores placeholders for local export.
const EXISTING_PLACEHOLDER_RE = /\[(EMAIL|PHONE)_\d+\]/g;
const EMAIL_RE = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g;

const PHONE_CANDIDATE_RE =
  /(?<![A-Za-z0-9₹$€£+\/.])(?:\+\d{1,3}[\s.-]?(?:\(\d{1,5}\)[\s.-]?)?(?:\d[\s.-]?){6,14}\d|\(\d{2,5}\)[\s.-]?\d{3,4}[\s.-]?\d{3,4}|0[6-9]\d{4}[-\s]\d{5}|0\d{2,4}[-\s]\d{3,4}[-\s]?\d{3,4}|[6-9]\d{4}[-\s]\d{5}|(?:91[-\s])?[6-9]\d{9}|0[6-9]\d{9}|\d{3}[-\s]\d{3}[-\s]\d{4}|\d{5}[-\s]\d{5}|\d{10})(?![A-Za-z0-9]|\.\d|-\d|\/[\d-])/g;

const DATE_LIKE_RE = /^(?:\d{4}[-/.]\d{1,2}[-/.]\d{1,2}|\d{1,2}[-/.]\d{1,2}[-/.]\d{2,4})$/;
const CURRENCY_PREFIX_RE = /(?:rs\.?|inr|usd|eur|gbp|mrp|price|cost|budget|[₹$€£])\s*$/i;
const TRAILING_CURRENCY_RE = /^\s*(?:\/-|rs\.?|inr|usd|rupees?|bucks?|dollars?)/i;

function isInsideRanges(start, end, ranges) {
  return ranges.some((r) => start < r.end && end > r.start);
}

function getNormalizedValueKey(kind, original) {
  const key = kind === 'email' ? original.toLowerCase() : original.replace(/[^\d+]/g, '');
  return `${kind}:${key}`;
}

function getNextPlaceholder(kind, original, valueToToken, counters) {
  const mapKey = getNormalizedValueKey(kind, original);
  if (valueToToken.has(mapKey)) return valueToToken.get(mapKey);
  counters[kind] += 1;
  const prefix = kind === 'email' ? 'EMAIL' : 'PHONE';
  const token = `[${prefix}_${counters[kind]}]`;
  valueToToken.set(mapKey, token);
  return token;
}

export function maskSensitive(input, existingMap = {}) {
  const text = typeof input === 'string' ? input : '';
  const protectedRanges = [];
  const matches = [];

  EXISTING_PLACEHOLDER_RE.lastIndex = 0;
  let m;
  while ((m = EXISTING_PLACEHOLDER_RE.exec(text)) !== null) {
    protectedRanges.push({ start: m.index, end: m.index + m[0].length });
  }

  EMAIL_RE.lastIndex = 0;
  while ((m = EMAIL_RE.exec(text)) !== null) {
    const start = m.index;
    const end = start + m[0].length;
    if (!isInsideRanges(start, end, protectedRanges)) {
      matches.push({ start, end, kind: 'email', original: m[0] });
      protectedRanges.push({ start, end });
    }
  }

  PHONE_CANDIDATE_RE.lastIndex = 0;
  while ((m = PHONE_CANDIDATE_RE.exec(text)) !== null) {
    const raw = m[0];
    const start = m.index;
    const end = start + raw.length;
    if (isInsideRanges(start, end, protectedRanges)) continue;

    const trimmed = raw.trim();
    if (DATE_LIKE_RE.test(trimmed)) continue;
    const digitsOnly = trimmed.replace(/\D/g, '');
    if (digitsOnly.length < 7 || digitsOnly.length > 15) continue;
    if (!trimmed.startsWith('+') && digitsOnly.length < 10) continue;

    const before = text.slice(Math.max(0, start - 16), start);
    const after = text.slice(end, Math.min(text.length, end + 16));
    if (CURRENCY_PREFIX_RE.test(before)) continue;
    if (TRAILING_CURRENCY_RE.test(after)) continue;
    if (/^\.\d/.test(after)) continue;
    if (/^-\d|^\/[-0-9]/.test(after)) continue;

    matches.push({ start, end, kind: 'phone', original: raw });
    protectedRanges.push({ start, end });
  }

  matches.sort((a, b) => a.start - b.start);

  const valueToToken = new Map();
  const counters = { email: 0, phone: 0 };
  for (const [token, original] of Object.entries(existingMap || {})) {
    const tokenMatch = /^\[(EMAIL|PHONE)_(\d+)\]$/.exec(token);
    if (!tokenMatch) continue;
    const kind = tokenMatch[1].toLowerCase();
    const num = Number.parseInt(tokenMatch[2], 10);
    if (Number.isFinite(num) && num > counters[kind]) {
      counters[kind] = num;
    }
    if (typeof original === 'string' && original) {
      valueToToken.set(getNormalizedValueKey(kind, original), token);
    }
  }

  const map = { ...(existingMap || {}) };
  const mapAdditions = {};
  const items = [];
  let maskedText = '';
  let cursor = 0;

  for (const hit of matches) {
    const placeholder = getNextPlaceholder(hit.kind, hit.original, valueToToken, counters);
    maskedText += text.slice(cursor, hit.start) + placeholder;
    cursor = hit.end;
    if (!Object.prototype.hasOwnProperty.call(map, placeholder)) {
      map[placeholder] = hit.original;
      mapAdditions[placeholder] = hit.original;
      items.push({ placeholder, kind: hit.kind, original: hit.original });
    }
  }
  maskedText += text.slice(cursor);

  return { maskedText, items, map, mapAdditions };
}

export function restorePlaceholders(text, map = {}) {
  if (typeof text !== 'string' || !text) return '';
  return text.replace(/\[(EMAIL|PHONE)_\d+\]/g, (token) =>
    Object.prototype.hasOwnProperty.call(map, token) ? map[token] : token
  );
}

export function restoreReviewForDisplay(review, map = {}) {
  if (!review) return null;
  if (!map || Object.keys(map).length === 0) return review;

  const restore = (value) => restorePlaceholders(value, map);

  return {
    ...review,
    points: (review.points || []).map((p) => ({
      ...p,
      text: restore(p.text),
      quote: restore(p.quote),
      quotes: Array.isArray(p.quotes) ? p.quotes.map(restore) : p.quotes,
      reason: restore(p.reason),
      ...(p.questionText ? { questionText: restore(p.questionText) } : {}),
    })),
    excluded: (review.excluded || []).map((ex) => ({
      ...ex,
      text: restore(ex.text),
      quote: restore(ex.quote),
      reason: restore(ex.reason),
    })),
    questions: (review.questions || []).map((q) => ({
      ...q,
      text: restore(q.text),
    })),
    work: (review.work || []).map((w) => ({
      ...w,
      title: restore(w.title),
    })),
    checklist: (review.checklist || []).map((item) => ({
      ...item,
      text: restore(item.text),
      blockedBy: Array.isArray(item.blockedBy) ? item.blockedBy.map(restore) : item.blockedBy,
    })),
    doneWhen: (review.doneWhen || []).map(restore),
  };
}
