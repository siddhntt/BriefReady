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

function detectNonWebsiteOnly(messageNorm, aiIsWebsiteRequest) {
  const hasWebsiteSignal = WEBSITE_INDICATORS.some((phrase) => {
    const escaped = phrase.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\s+/g, '\\s+');
    return new RegExp(`(?<![\\p{L}\\p{N}])${escaped}(?![\\p{L}\\p{N}])`, 'iu').test(messageNorm);
  });
  const hasNonWebsiteSignal = NON_WEBSITE_INDICATORS.some((phrase) => {
    const escaped = phrase.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\s+/g, '\\s+');
    return new RegExp(`(?<![\\p{L}\\p{N}])${escaped}(?![\\p{L}\\p{N}])`, 'iu').test(messageNorm);
  });

  if (hasNonWebsiteSignal && !hasWebsiteSignal) return true;
  if (aiIsWebsiteRequest === false && !hasWebsiteSignal && hasNonWebsiteSignal) return true;
  return false;
}

function classifySinglePoint(rawPoint, parsed, source) {
  const qCheck = checkQuote(rawPoint, parsed.messageNorm);
  if (!qCheck.ok) {
    return { drop: true, dropReason: qCheck.reason };
  }

  const occurrenceOutcomes = [];
  for (const occ of qCheck.occurrences) {
    const matchingClauses = findClausesForRange(parsed.clauses, occ.start, occ.end);
    const clause = matchingClauses[0] || { normText: '', text: '', isQuestion: false };

    const refusal = evaluateRefusal(clause, qCheck.quoteNorm);
    const uncertainty = evaluateUncertainty(clause, rawPoint.quote);

    if (refusal.status === 'unclear_negation' || refusal.status === 'uncertain_reach') {
      occurrenceOutcomes.push({
        status: 'unclear',
        needsReview: true,
        reason: refusal.reason,
        vagueWord: uncertainty.vagueWord,
      });
    } else if (refusal.status === 'excluded') {
      occurrenceOutcomes.push({
        status: 'excluded',
        needsReview: false,
        reason: refusal.reason,
        vagueWord: null,
      });
    } else if (uncertainty.uncertain) {
      occurrenceOutcomes.push({
        status: 'unclear',
        needsReview: uncertainty.needsReview,
        reason: uncertainty.reason,
        vagueWord: uncertainty.vagueWord,
      });
    } else {
      occurrenceOutcomes.push({
        status: 'confirmed',
        needsReview: false,
        reason: '',
        vagueWord: null,
      });
    }
  }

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
  const dedupedPoints = mergeDuplicates(afterContradictions.points).sort(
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

  const publicPoints = points.map(
    ({ messagePos: _pos, vagueWord: _vw, contradiction: _c, ...rest }) => rest
  );
  const publicExcluded = excluded.map(({ field: _f, type: _t, ...rest }) => rest);

  return {
    points: publicPoints,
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
  let notice = '';
  let rawPoints = [];
  let source = 'ai';
  let aiIsWebsiteRequest = true;

  if (aiClient && typeof aiClient.extractRequirements === 'function') {
    const extraction = await aiClient.extractRequirements(maskedText);
    if (extraction?.ok && extraction.data) {
      rawPoints = extraction.data.points || [];
      aiIsWebsiteRequest = extraction.data.isWebsiteRequest;
    } else {
      mode = 'partial';
      notice = PARTIAL_NOTICE;
      source = 'keyword';
      rawPoints = fallbackExtract(maskedText);
    }
  } else {
    mode = 'partial';
    notice = PARTIAL_NOTICE;
    source = 'keyword';
    rawPoints = fallbackExtract(maskedText);
  }

  const messageNorm = normalizeForMatch(maskedText);
  if (detectNonWebsiteOnly(messageNorm, aiIsWebsiteRequest)) {
    return {
      mode,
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
    notice,
    ...brief,
  };
}
