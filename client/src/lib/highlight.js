// Maps quotes (including masked placeholders) to safe highlighted segments in the original message.
import { restorePlaceholders } from './mask.js';

const WORD_CHAR_RE = /[\p{L}\p{N}]/u;

function normalizeChar(ch) {
  if (/[\u2018\u2019\u2032\u02BC]/.test(ch)) return "'";
  if (/[\u201C\u201D\u2033]/.test(ch)) return '"';
  if (/[\s\u00A0\u2000-\u200B\u202F\u205F\u3000]/.test(ch)) return ' ';
  return ch.toLowerCase();
}

function buildNormalizedWithMap(str) {
  let norm = '';
  const startMap = [];
  const endMap = [];
  let pendingSpace = false;

  for (let i = 0; i < str.length; i += 1) {
    const ch = normalizeChar(str[i]);
    if (ch === ' ') {
      if (norm.length > 0) pendingSpace = true;
      continue;
    }
    if (pendingSpace) {
      norm += ' ';
      startMap.push(i);
      endMap.push(i);
      pendingSpace = false;
    }
    norm += ch;
    startMap.push(i);
    endMap.push(i + 1);
  }

  return { norm, startMap, endMap };
}

function normalizeQuery(str) {
  return str
    .replace(/[\u2018\u2019\u2032\u02BC]/g, "'")
    .replace(/[\u201C\u201D\u2033]/g, '"')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

function findRanges(originalText, quoteList) {
  const { norm, startMap, endMap } = buildNormalizedWithMap(originalText);
  const ranges = [];

  for (const rawQuote of quoteList) {
    if (!rawQuote || !rawQuote.trim()) continue;
    const needle = normalizeQuery(rawQuote);
    if (!needle) continue;

    let idx = 0;
    while (idx <= norm.length - needle.length) {
      const hit = norm.indexOf(needle, idx);
      if (hit === -1) break;
      const hitEnd = hit + needle.length;
      const prevChar = hit > 0 ? norm[hit - 1] : '';
      const nextChar = hitEnd < norm.length ? norm[hitEnd] : '';
      const validStart = !prevChar || !WORD_CHAR_RE.test(prevChar);
      const validEnd = !nextChar || !WORD_CHAR_RE.test(nextChar);

      if (validStart && validEnd) {
        ranges.push({
          start: startMap[hit],
          end: endMap[hitEnd - 1],
        });
      }
      idx = hit + 1;
    }
  }

  if (ranges.length === 0) return [];
  ranges.sort((a, b) => a.start - b.start || a.end - b.end);

  const merged = [ranges[0]];
  for (let i = 1; i < ranges.length; i += 1) {
    const prev = merged[merged.length - 1];
    const curr = ranges[i];
    if (curr.start <= prev.end) {
      prev.end = Math.max(prev.end, curr.end);
    } else {
      merged.push(curr);
    }
  }
  return merged;
}

export function buildHighlightSegments(originalText, activeQuotes, maskMap = {}) {
  if (!originalText) return [];
  const rawList = Array.isArray(activeQuotes) ? activeQuotes : activeQuotes ? [activeQuotes] : [];
  if (rawList.length === 0) {
    return [{ text: originalText, highlighted: false }];
  }

  const restored = rawList.map((q) => restorePlaceholders(q, maskMap));
  const ranges = findRanges(originalText, restored);
  if (ranges.length === 0) {
    return [{ text: originalText, highlighted: false }];
  }

  const segments = [];
  let cursor = 0;
  for (const r of ranges) {
    if (r.start > cursor) {
      segments.push({ text: originalText.slice(cursor, r.start), highlighted: false });
    }
    segments.push({ text: originalText.slice(r.start, r.end), highlighted: true });
    cursor = r.end;
  }
  if (cursor < originalText.length) {
    segments.push({ text: originalText.slice(cursor), highlighted: false });
  }
  return segments;
}
