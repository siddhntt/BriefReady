// Orchestrates quote checks, clause rules, refusals, uncertainty, contradictions, merging, and brief recomputation.
import { NON_WEBSITE_INDICATORS, WEBSITE_INDICATORS } from '../data/wordLists.js';
import { findClausesForRange, parseClauses } from './clauses.js';
import { checkQuote } from './quoteCheck.js';
import { evaluateRefusal } from './refusal.js';
import { evaluateUncertainty } from './uncertainty.js';
import { extractConcepts, normalizeForMatch } from './normalize.js';
import { buildMissingFields } from './missingFields.js';
import { buildQuestionsAndWork } from './questions.js';
import { buildDoneWhen } from './doneWhen.js';
import { buildChecklist } from './checklist.js';
import { fallbackExtract } from './fallbackExtract.js';
import { extractPageKeysFromPoint } from './blockers.js';

export const PARTIAL_NOTICE =
  'The AI was unavailable. This is a partial, rule-based review. Check the original message.';
export const NON_WEBSITE_NOTICE =
  'This version covers website requests only. No website brief was generated from this message.';
export const EMPTY_POINTS_NOTICE =
  'No website requirements were found in this message. Review the missing fields below or add points manually.';

const CONTRADICTION_CONCEPTS = new Set([
  'menu',
  'contact',
  'about',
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
  'video',
]);

const EXPLICIT_WEBSITE_REFUSAL_RE =
  /\b(?:no|not|without)\s+(?:a\s+|any\s+)?(?:website|web\s+site|site)\b|\b(?:website|site)\s+(?:nahi|nhi)(?:\s+chahiye)?\b/i;

const SINGLE_PAGE_RE = /\b(?:single[- ]page|one[- ]page|one[- ]pager|1[- ]page)\b/i;
const MULTI_PAGE_WORD_RE = /\b(?:pages|separate)\b/i;
const PAGE_WORD_RE = /\b(?:page|pages|separate)\b/i;

function hasWholeWordPhrase(messageNorm, phrases) {
  return phrases.some((phrase) => {
    const escaped = phrase.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\s+/g, '\\s+');
    return new RegExp(`(?<![\\p{L}\\p{N}])${escaped}(?![\\p{L}\\p{N}])`, 'iu').test(messageNorm);
  });
}

function detectNonWebsiteOnly(messageNorm, aiIsWebsiteRequest) {
  const hasWebsiteSignal = hasWholeWordPhrase(messageNorm, WEBSITE_INDICATORS);
  const hasNonWebsiteSignal = hasWholeWordPhrase(messageNorm, NON_WEBSITE_INDICATORS);
  const explicitlyRefusesWebsite = EXPLICIT_WEBSITE_REFUSAL_RE.test(messageNorm);

  if (!hasNonWebsiteSignal) return false;
  if (!hasWebsiteSignal) return true;
  if (explicitlyRefusesWebsite) return true;
  // Respect explicit AI false when non-website keywords are also present.
  return aiIsWebsiteRequest === false;
}

function evaluateClauseOutcome(clause, quoteNorm, rawQuote) {
  const refusal = evaluateRefusal(clause, quoteNorm);
  const uncertainty = evaluateUncertainty(clause, rawQuote);

  if (refusal.status === 'unclear_negation' || refusal.status === 'uncertain_reach') {
    return {
      status: 'unclear',
      needsReview: true,
      reason: refusal.reason,
      vagueWord: uncertainty.vagueWord,
    };
  }
  if (refusal.status === 'excluded') {
    return {
      status: 'excluded',
      needsReview: false,
      reason: refusal.reason,
      vagueWord: null,
    };
  }
  if (uncertainty.uncertain) {
    return {
      status: 'unclear',
      needsReview: uncertainty.needsReview,
      reason: uncertainty.reason,
      vagueWord: uncertainty.vagueWord,
    };
  }
  return {
    status: 'confirmed',
    needsReview: false,
    reason: '',
    vagueWord: null,
  };
}

function evaluateOccurrenceOutcome(matchingClauses, quoteNorm, rawQuote) {
  const clausesToCheck =
    matchingClauses.length > 0 ? matchingClauses : [{ normText: '', text: '', isQuestion: false }];
  const outcomes = clausesToCheck.map((clause) =>
    evaluateClauseOutcome(clause, quoteNorm, rawQuote)
  );

  if (outcomes.every((o) => o.status === 'excluded')) {
    return outcomes[0];
  }
  const unclearOutcome = outcomes.find((o) => o.status === 'unclear');
  if (unclearOutcome) {
    return {
      ...unclearOutcome,
      needsReview: outcomes.some((o) => o.needsReview),
      vagueWord: outcomes.find((o) => o.vagueWord)?.vagueWord || null,
    };
  }
  // A quote spanning both a positive clause and a refused clause is ambiguous; flag for review.
  if (outcomes.some((o) => o.status === 'excluded')) {
    return {
      status: 'unclear',
      needsReview: true,
      reason: 'This quote spans both requested and refused wording; please review.',
      vagueWord: null,
    };
  }
  return outcomes[0];
}

function classifySinglePoint(rawPoint, parsed, source) {
  const qCheck = checkQuote(rawPoint, parsed.messageNorm);
  if (!qCheck.ok) {
    return { drop: true, dropReason: qCheck.reason };
  }

  const occurrenceOutcomes = qCheck.occurrences.map((occ) => {
    const matchingClauses = findClausesForRange(parsed.clauses, occ.start, occ.end);
    return evaluateOccurrenceOutcome(matchingClauses, qCheck.quoteNorm, rawPoint.quote);
  });

  const allExcluded = occurrenceOutcomes.every((o) => o.status === 'excluded');
  const anyExcluded = occurrenceOutcomes.some((o) => o.status === 'excluded');
  const anyUnclear = occurrenceOutcomes.some((o) => o.status === 'unclear');
  const anyNeedsReview = occurrenceOutcomes.some((o) => o.needsReview);
  const firstPos = qCheck.occurrences[0].start;

  const base = {
    type: rawPoint.type || 'feature',
    field: rawPoint.field || 'other',
    text: rawPoint.text.trim(),
    quote: rawPoint.quote.trim(),
    quotes: [rawPoint.quote.trim()],
    source,
    messagePos: firstPos,
    vagueWord: occurrenceOutcomes.find((o) => o.vagueWord)?.vagueWord || null,
  };

  if (allExcluded) {
    return {
      drop: false,
      bucket: 'excluded',
      item: {
        ...base,
        reason: occurrenceOutcomes[0].reason || 'Refused in the client message.',
      },
    };
  }

  if (anyExcluded) {
    return {
      drop: false,
      bucket: 'point',
      item: {
        ...base,
        label: 'Unclear',
        needsReview: true,
        contradiction: true,
        reason: 'This phrase appears both as a request and as a refusal in the message.',
      },
    };
  }

  if (anyUnclear) {
    const firstUnclear = occurrenceOutcomes.find((o) => o.status === 'unclear');
    return {
      drop: false,
      bucket: 'point',
      item: {
        ...base,
        label: 'Unclear',
        needsReview: anyNeedsReview,
        reason: firstUnclear.reason,
      },
    };
  }

  // Rule 7.5: AI doubt flag always keeps the point Unclear.
  if (rawPoint.doubt && source === 'ai') {
    return {
      drop: false,
      bucket: 'point',
      item: {
        ...base,
        label: 'Unclear',
        needsReview: false,
        reason: rawPoint.doubtReason || 'Flagged as needing clarification during extraction.',
      },
    };
  }

  // Fallback keyword matches are never marked Confirmed automatically.
  if (source === 'keyword') {
    return {
      drop: false,
      bucket: 'point',
      item: {
        ...base,
        label: 'Unclear',
        needsReview: true,
        reason: 'Extracted by fallback rules; check the original message.',
      },
    };
  }

  // Rule 7.7: Only our deterministic code rules reach Confirmed.
  return {
    drop: false,
    bucket: 'point',
    item: {
      ...base,
      label: 'Confirmed',
      needsReview: false,
      reason: '',
    },
  };
}

function resolveContradictions(points, excluded) {
  const remainingExcluded = [];
  const updatedPoints = points.map((p) => ({ ...p, quotes: [...(p.quotes || [p.quote])] }));

  for (const ex of excluded) {
    const exConcepts = [...extractConcepts(`${ex.text} ${ex.quote}`)].filter((c) =>
      CONTRADICTION_CONCEPTS.has(c)
    );
    const matchingPointIdx = updatedPoints.findIndex((p) => {
      const pConcepts = extractConcepts(`${p.text} ${p.quote}`);
      return exConcepts.some((c) => pConcepts.has(c));
    });

    if (matchingPointIdx !== -1) {
      const target = updatedPoints[matchingPointIdx];
      const quoteSet = new Set([...target.quotes, ex.quote].filter(Boolean));
      const combinedQuotes = Array.from(quoteSet);
      updatedPoints[matchingPointIdx] = {
        ...target,
        label: 'Unclear',
        needsReview: true,
        contradiction: true,
        quotes: combinedQuotes,
        quote: combinedQuotes.join(' / '),
        reason: 'Contradictory statements: requested and refused in the same message.',
      };
    } else {
      remainingExcluded.push(ex);
    }
  }

  return { points: updatedPoints, excluded: remainingExcluded };
}

function resolvePageStructureContradictions(points) {
  const singlePageIndices = [];
  const multiPageIndices = [];
  const explicitPageKeys = new Set();
  const explicitPagePointIndices = [];

  points.forEach((p, idx) => {
    const combined = `${p.text || ''} ${p.quote || ''}`;
    if (SINGLE_PAGE_RE.test(combined)) {
      singlePageIndices.push(idx);
    }

    const keys = extractPageKeysFromPoint(p);
    const hasMultiPageCue = keys.length >= 2 && MULTI_PAGE_WORD_RE.test(combined);
    const isExplicitPagePoint =
      p.field === 'pages' ||
      (p.type === 'deliverable' && keys.length > 0 && PAGE_WORD_RE.test(combined));

    if (hasMultiPageCue) {
      multiPageIndices.push(idx);
    }
    if (isExplicitPagePoint) {
      explicitPagePointIndices.push(idx);
      for (const k of keys) explicitPageKeys.add(k);
    }
  });

  if (singlePageIndices.length === 0) return points;

  const hasSeparateMultiPages =
    multiPageIndices.length > 0 ||
    explicitPageKeys.size >= 2 ||
    explicitPagePointIndices.length >= 2;
  if (!hasSeparateMultiPages) return points;

  const affected = new Set([
    ...singlePageIndices,
    ...multiPageIndices,
    ...explicitPagePointIndices,
  ]);
  const reason = 'Conflicting scope: message asks for a single-page site alongside separate pages.';

  return points.map((p, idx) =>
    affected.has(idx)
      ? {
          ...p,
          label: 'Unclear',
          needsReview: true,
          contradiction: true,
          contradictionType: 'page_count',
          reason,
        }
      : p
  );
}

function getMergeKey(point) {
  const normText = normalizeForMatch(point.text);
  const concepts = [...extractConcepts(point.text)].sort();
  if (concepts.length === 1 && (point.field === 'pages' || point.field === 'feature')) {
    return `${point.field}:${concepts[0]}`;
  }
  return `${point.field}:${normText}`;
}

function mergeDuplicates(points) {
  const byKey = new Map();
  const merged = [];

  for (const p of points) {
    const key = getMergeKey(p);
    if (!byKey.has(key)) {
      byKey.set(key, merged.length);
      merged.push(p);
      continue;
    }

    const idx = byKey.get(key);
    const prev = merged[idx];
    const cautiousLabel =
      prev.label === 'Unclear' || p.label === 'Unclear' ? 'Unclear' : 'Confirmed';
    const quoteSet = new Set(
      [...(prev.quotes || [prev.quote]), ...(p.quotes || [p.quote])].filter(Boolean)
    );
    const combinedQuotes = Array.from(quoteSet);

    merged[idx] = {
      ...prev,
      label: cautiousLabel,
      needsReview: Boolean(prev.needsReview || p.needsReview),
      contradiction: Boolean(prev.contradiction || p.contradiction),
      contradictionType: prev.contradictionType || p.contradictionType,
      reason: cautiousLabel === 'Unclear' ? prev.reason || p.reason : '',
      vagueWord: prev.vagueWord || p.vagueWord || null,
      quotes: combinedQuotes,
      quote: prev.label === 'Unclear' ? prev.quote : p.label === 'Unclear' ? p.quote : prev.quote,
      messagePos: Math.min(prev.messagePos ?? 0, p.messagePos ?? 0),
    };
  }

  return merged;
}

export function classifyExtractedPoints(rawText, rawPoints = [], source = 'ai') {
  const parsed = parseClauses(rawText);
  const positiveCandidates = [];
  const excludedCandidates = [];

  for (const rawPoint of rawPoints) {
    if (!rawPoint || typeof rawPoint !== 'object') continue;
    // Always ignore any AI-supplied label/source/needsReview.
    const result = classifySinglePoint(rawPoint, parsed, source);
    if (result.drop) continue;
    if (result.bucket === 'excluded') {
      excludedCandidates.push(result.item);
    } else {
      positiveCandidates.push(result.item);
    }
  }

  const afterContradictions = resolveContradictions(positiveCandidates, excludedCandidates);
  const afterStructureChecks = resolvePageStructureContradictions(afterContradictions.points);
  const dedupedPoints = mergeDuplicates(afterStructureChecks).sort(
    (a, b) => (a.messagePos ?? 0) - (b.messagePos ?? 0)
  );

  // Deduplicate excluded list by normalized text.
  const seenEx = new Set();
  const dedupedExcluded = afterContradictions.excluded
    .filter((ex) => {
      const k = normalizeForMatch(ex.text);
      if (seenEx.has(k)) return false;
      seenEx.add(k);
      return true;
    })
    .sort((a, b) => (a.messagePos ?? 0) - (b.messagePos ?? 0));

  const points = dedupedPoints.map((p, idx) => ({
    id: `pt_${idx + 1}`,
    type: p.type,
    field: p.field,
    text: p.text,
    quote: p.quote,
    quotes: p.quotes,
    label: p.label,
    source: p.source,
    needsReview: Boolean(p.needsReview),
    reason: p.reason || '',
    contradiction: Boolean(p.contradiction),
    ...(p.contradictionType ? { contradictionType: p.contradictionType } : {}),
    vagueWord: p.vagueWord || undefined,
    messagePos: p.messagePos,
  }));

  const excluded = dedupedExcluded.map((ex, idx) => ({
    id: `ex_${idx + 1}`,
    text: ex.text,
    quote: ex.quote,
    reason: ex.reason,
    field: ex.field,
    type: ex.type,
  }));

  return { points, excluded };
}

export function buildBriefOutput(points, excluded, userLinks = null) {
  const { questions, work } = buildQuestionsAndWork(points, userLinks);
  const doneWhen = buildDoneWhen(points);
  const checklist = buildChecklist(work, questions);

  // Preserve metadata needed for consistent question wording and order on subsequent recomputes.
  const publicExcluded = excluded.map(({ field: _f, type: _t, ...rest }) => rest);

  return {
    points,
    excluded: publicExcluded,
    questions,
    work,
    checklist,
    doneWhen,
  };
}

export function recomputeBrief({ points = [], excluded = [], links = null }) {
  // Respect user edits/removals — do NOT overwrite user labels or re-add dismissed Missing items.
  const { questions, work } = buildQuestionsAndWork(points, links);
  const doneWhen = buildDoneWhen(points);
  const checklist = buildChecklist(work, questions);
  return { questions, work, checklist, doneWhen };
}

export async function reviewMessage({ maskedText, aiClient }) {
  let mode = 'full';
  let provider = 'fallback';
  let notice = '';
  let rawPoints = [];
  let source = 'ai';
  let aiIsWebsiteRequest = true;

  if (aiClient && typeof aiClient.extractRequirements === 'function') {
    const extraction = await aiClient.extractRequirements(maskedText);
    if (extraction?.ok && extraction.data) {
      rawPoints = extraction.data.points || [];
      aiIsWebsiteRequest = extraction.data.isWebsiteRequest;
      provider = extraction.provider || 'gemini';
    } else {
      mode = 'partial';
      provider = 'fallback';
      notice = PARTIAL_NOTICE;
      source = 'keyword';
      rawPoints = fallbackExtract(maskedText);
    }
  } else {
    mode = 'partial';
    provider = 'fallback';
    notice = PARTIAL_NOTICE;
    source = 'keyword';
    rawPoints = fallbackExtract(maskedText);
  }

  const messageNorm = normalizeForMatch(maskedText);
  if (detectNonWebsiteOnly(messageNorm, aiIsWebsiteRequest)) {
    return {
      mode,
      provider,
      notice: mode === 'partial' ? `${NON_WEBSITE_NOTICE} (${PARTIAL_NOTICE})` : NON_WEBSITE_NOTICE,
      points: [],
      excluded: [],
      questions: [],
      work: [],
      checklist: [],
      doneWhen: [],
    };
  }

  const { points: classifiedPoints, excluded } = classifyExtractedPoints(
    maskedText,
    rawPoints,
    source
  );

  const missingPoints = buildMissingFields(classifiedPoints, excluded);
  const allPoints = [...classifiedPoints, ...missingPoints];

  if (classifiedPoints.length === 0 && excluded.length === 0) {
    notice = notice ? `${EMPTY_POINTS_NOTICE} ${notice}` : EMPTY_POINTS_NOTICE;
  }

  const brief = buildBriefOutput(allPoints, excluded, null);
  return {
    mode,
    provider,
    notice,
    ...brief,
  };
}
