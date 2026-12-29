// Splits client messages into sentences and clauses, merging hedge-only clauses into the prior clause.
import { HEDGE_ONLY_WORDS } from '../data/wordLists.js';
import { normalizeQuotesAndLineBreaks } from './normalize.js';

const ABBREVIATION_END_RE = /\b(?:rs|mr|mrs|ms|dr|prof|st|e\.g|i\.e)$/i;
const QUESTION_START_RE =
  /^(?:can|could|would|will|do|does|did|should|is|are|may|might)\s+(?:you|we|it|there|this|they)\b|^kya\s+(?:aap|hum|ye|yeh|is)\b/i;

function isHedgeOnlyClause(text) {
  const cleaned = text
    .toLowerCase()
    .replace(/[^a-z'\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!cleaned) return false;
  const words = cleaned.split(' ').filter(Boolean);
  if (words.length === 0 || words.length > 6) return false;
  // Ignore filler single connector words unless there's at least one actual hedge token.
  const connectors = new Set(['or', 'and', 'to', 'toh', 'if', 'well']);
  const hasRealHedge = words.some((w) => HEDGE_ONLY_WORDS.has(w) && !connectors.has(w));
  return hasRealHedge && words.every((w) => HEDGE_ONLY_WORDS.has(w));
}

function buildNormOffsetMap(preNorm) {
  // Collapse whitespace runs to single spaces and record mapping from preNorm index -> norm index.
  let norm = '';
  const map = new Array(preNorm.length + 1);
  let i = 0;

  while (i < preNorm.length && /\s/.test(preNorm[i])) {
    map[i] = 0;
    i += 1;
  }

  let pendingSpace = false;
  while (i < preNorm.length) {
    const ch = preNorm[i];
    if (/\s/.test(ch)) {
      map[i] = norm.length;
      pendingSpace = norm.length > 0;
    } else {
      if (pendingSpace) {
        norm += ' ';
        pendingSpace = false;
      }
      map[i] = norm.length;
      norm += ch.toLowerCase();
    }
    i += 1;
  }
  map[preNorm.length] = norm.length;
  return { norm, map };
}

function splitSentencesRaw(preNorm) {
  const sentences = [];
  let start = 0;

  for (let i = 0; i < preNorm.length; i += 1) {
    const ch = preNorm[i];
    let isBreak = false;
    let isQuestion = false;

    if (ch === '\n' || ch === ';' || ch === '!' || ch === '?') {
      isBreak = true;
      isQuestion = ch === '?';
    } else if (ch === '.') {
      const prev = i > 0 ? preNorm[i - 1] : '';
      const next = i + 1 < preNorm.length ? preNorm[i + 1] : '';
      const beforeSlice = preNorm.slice(Math.max(0, i - 6), i);
      const isDecimal = /\d/.test(prev) && /\d/.test(next);
      const isEmailDot = /[A-Za-z0-9]/.test(prev) && /[A-Za-z0-9]/.test(next);
      const isAbbrev = ABBREVIATION_END_RE.test(beforeSlice);
      if (!isDecimal && !isEmailDot && !isAbbrev) {
        isBreak = true;
      }
    }

    if (isBreak) {
      const rawEnd = ch === '\n' ? i : i + 1;
      const text = preNorm.slice(start, rawEnd).trim();
      if (text) {
        const leadingTrim = preNorm.slice(start, rawEnd).search(/\S/);
        const sStart = start + (leadingTrim === -1 ? 0 : leadingTrim);
        const sEnd = sStart + text.length;
        sentences.push({
          rawStart: sStart,
          rawEnd: sEnd,
          text,
          isQuestion: isQuestion || QUESTION_START_RE.test(text),
        });
      }
      start = i + 1;
    }
  }

  if (start < preNorm.length) {
    const rawSlice = preNorm.slice(start);
    const text = rawSlice.trim();
    if (text) {
      const leadingTrim = rawSlice.search(/\S/);
      const sStart = start + (leadingTrim === -1 ? 0 : leadingTrim);
      sentences.push({
        rawStart: sStart,
        rawEnd: sStart + text.length,
        text,
        isQuestion: text.endsWith('?') || QUESTION_START_RE.test(text),
      });
    }
  }

  return sentences;
}

const CLAUSE_SPLIT_RE = /,|(?<![\p{L}\p{N}])(?:but|lekin|par)(?![\p{L}\p{N}])/giu;

const LEADING_CONDITION_CLAUSE_RE =
  /^(?:if|agar|only\s+if|depending\s+on|subject\s+to|provided\s+that)\b/i;

function isBenignIfClause(text) {
  return /\blet\s+me\s+know\s+if\b|\bif\s+you\s+have\s+(?:any\s+)?(?:questions?|doubts?|queries)\b|\bif\s+you\s+need\b|\bagar\s+(?:koi\s+)?(?:sawal|doubt|question)\s+ho\b/i.test(
    text
  );
}

function splitSentenceIntoClauses(sentence, sentenceIndex) {
  const raw = sentence.text;
  const parts = [];
  let cursor = 0;
  let afterContrast = false;

  CLAUSE_SPLIT_RE.lastIndex = 0;
  let m;
  while ((m = CLAUSE_SPLIT_RE.exec(raw)) !== null) {
    const slice = raw.slice(cursor, m.index);
    const trimmed = slice.trim();
    if (trimmed) {
      const lead = slice.search(/\S/);
      parts.push({
        rawStart: sentence.rawStart + cursor + (lead === -1 ? 0 : lead),
        rawEnd: sentence.rawStart + cursor + (lead === -1 ? 0 : lead) + trimmed.length,
        text: trimmed,
        afterContrast,
      });
    }
    afterContrast = m[0] !== ',';
    cursor = m.index + m[0].length;
  }

  const tail = raw.slice(cursor);
  const tailTrim = tail.trim();
  if (tailTrim) {
    const lead = tail.search(/\S/);
    parts.push({
      rawStart: sentence.rawStart + cursor + (lead === -1 ? 0 : lead),
      rawEnd: sentence.rawStart + cursor + (lead === -1 ? 0 : lead) + tailTrim.length,
      text: tailTrim,
      afterContrast,
    });
  }

  // Merge hedge-only clauses into the previous clause ("Online ordering, maybe later"),
  // and merge short leading conditional clauses forward ("If budget allows, add a blog").
  const hedgeMerged = [];
  for (const part of parts) {
    if (hedgeMerged.length > 0 && !part.afterContrast && isHedgeOnlyClause(part.text)) {
      const prev = hedgeMerged[hedgeMerged.length - 1];
      prev.rawEnd = part.rawEnd;
      prev.text = `${prev.text}, ${part.text}`;
    } else {
      hedgeMerged.push({ ...part });
    }
  }

  const merged = [];
  for (let i = 0; i < hedgeMerged.length; i += 1) {
    const curr = hedgeMerged[i];
    const next = hedgeMerged[i + 1];
    if (
      next &&
      !next.afterContrast &&
      LEADING_CONDITION_CLAUSE_RE.test(curr.text) &&
      !isBenignIfClause(curr.text) &&
      curr.text.split(/\s+/).length <= 7
    ) {
      merged.push({
        ...curr,
        rawEnd: next.rawEnd,
        text: `${curr.text}, ${next.text}`,
      });
      i += 1;
    } else {
      merged.push(curr);
    }
  }

  return merged.map((c, idx) => ({
    ...c,
    sentenceIndex,
    clauseIndex: idx,
    isQuestion:
      c.text.trim().endsWith('?') ||
      QUESTION_START_RE.test(c.text.trim()) ||
      (sentence.isQuestion && merged.length === 1),
    sentenceIsQuestion: sentence.isQuestion,
    sentenceText: sentence.text,
  }));
}

export function parseClauses(rawText) {
  const preNorm = normalizeQuotesAndLineBreaks(rawText);
  const { norm, map } = buildNormOffsetMap(preNorm);
  const sentences = splitSentencesRaw(preNorm);

  const clauses = [];
  sentences.forEach((sentence, sIdx) => {
    const sentenceClauses = splitSentenceIntoClauses(sentence, sIdx);
    const enriched = sentenceClauses.map((c) => ({
      ...c,
      start: map[c.rawStart],
      end: map[c.rawEnd],
      normText: norm.slice(map[c.rawStart], map[c.rawEnd]),
      sentenceClauses: null,
    }));
    enriched.forEach((c) => {
      c.sentenceClauses = enriched;
      clauses.push(c);
    });
  });

  return { messageNorm: norm, sentences, clauses };
}

export function findClausesForRange(clauses, start, end) {
  const overlapping = clauses.filter((c) => start < c.end && end > c.start);
  if (overlapping.length > 0) return overlapping;
  // Fallback: match nearest clause if a quote spans a separator only.
  return clauses.filter((c) => start >= c.start && start <= c.end).slice(0, 1);
}
