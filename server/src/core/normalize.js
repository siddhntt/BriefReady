// Normalises text for whole-word quote matching and concept extraction across English and Hinglish.
import { CONCEPT_SYNONYMS } from '../data/wordLists.js';

export function escapeRegExp(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function normalizeQuotesAndLineBreaks(str) {
  if (typeof str !== 'string') return '';
  return str
    .replace(/\r\n?/g, '\n')
    .replace(/[\u2018\u2019\u2032\u02BC]/g, "'")
    .replace(/[\u201C\u201D\u2033]/g, '"')
    .replace(/[\u00A0\u2000-\u200B\u202F\u205F\u3000]/g, ' ');
}

export function normalizeForMatch(str) {
  return normalizeQuotesAndLineBreaks(str)
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

const WORD_CHAR_RE = /[\p{L}\p{N}]/u;

export function isWordBoundary(text, index, isEnd) {
  const neighborIdx = isEnd ? index : index - 1;
  if (neighborIdx < 0 || neighborIdx >= text.length) return true;
  return !WORD_CHAR_RE.test(text[neighborIdx]);
}

export function findWholeWordOccurrences(haystackNorm, needleNorm) {
  const hits = [];
  if (!haystackNorm || !needleNorm) return hits;

  let startAt = 0;
  while (startAt <= haystackNorm.length - needleNorm.length) {
    const idx = haystackNorm.indexOf(needleNorm, startAt);
    if (idx === -1) break;
    const end = idx + needleNorm.length;
    if (isWordBoundary(haystackNorm, idx, false) && isWordBoundary(haystackNorm, end, true)) {
      hits.push({ start: idx, end });
    }
    startAt = idx + 1;
  }
  return hits;
}

export function containsPhrase(text, phrase) {
  const hay = normalizeForMatch(text);
  const needle = normalizeForMatch(phrase);
  if (!hay || !needle) return false;
  return findWholeWordOccurrences(hay, needle).length > 0;
}

export function extractConcepts(text) {
  const norm = normalizeForMatch(text);
  const found = new Set();
  if (!norm) return found;

  for (const [concept, synonyms] of Object.entries(CONCEPT_SYNONYMS)) {
    for (const syn of synonyms) {
      if (findWholeWordOccurrences(norm, syn.toLowerCase()).length > 0) {
        found.add(concept);
        break;
      }
    }
  }
  return found;
}
