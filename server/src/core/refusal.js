// Distinguishes clear feature refusals from non-refusal negations and uncertain list-refusal reach.
import {
  FIRM_DEADLINE_NEGATION_PATTERNS,
  NON_REFUSAL_NEGATION_PATTERNS,
} from '../data/wordLists.js';

const UNCERTAINTY_NEGATION_GUARD_RE =
  /\b(?:don't|do\s+not|didn't)\s+(?:know|think|remember)\b|\bpata\s+nahi\b|\bpata\s+nhi\b|\bconfirm\s+nahi\b|\bpakka\s+nahi\b/i;

const MISSING_INFO_NO_RE =
  /\bno\s+(?:budget|photos?|images?|pictures?|content|text|copy|deadline|date|logo)\b(?!\s+(?:needed|required|necessary))/i;

const OTHER_NEGATION_RE =
  /\b(?:no|not|nahi|nhi|mat|never|don't|do\s+not|didn't|won't|can't|cannot|isn't|aren't|doesn't|wasn't|weren't)\b/i;

const CLEAR_REFUSAL_PATTERNS = [
  /\b(?:don't|do\s+not|won't|will\s+not|didn't|we\s+don't)\s+(?:need|want|require|include|add)\b/i,
  /\bno\s+need\s+(?:for|of|to)\b/i,
  /\bno\s+(?:[a-z0-9-]+\s+){0,4}(?:needed|required|necessary)\b/i,
  /\bnot\s+(?:needed|required|necessary)\b/i,
  /\b(?:isn't|is\s+not|aren't|are\s+not)\s+(?:needed|required|necessary)\b/i,
  /\bwithout\s+[a-z0-9]/i,
  /\b(?:skip|exclude|omit|drop|remove)\s+(?:the\s+|a\s+|an\s+|any\s+)?[a-z0-9]/i,
  /\bleave\s+out\s+(?:the\s+|a\s+|an\s+|any\s+)?[a-z0-9]/i,
  /\bno\s+[a-z0-9][a-z0-9\s-]{0,36}$/i,
  /\bno\s+(?:online\s+payment|payment|blog|login|shop|store|gallery|cart|newsletter|booking|account|accounts|chat|search|map|faq|menu|contact)\b/i,
  /\bnahi\s+chahiye\b/i,
  /\bnhi\s+chahiye\b/i,
  /\bnahi\s+chaiye\b/i,
  /\bnahi\s+chahie\b/i,
  /\b(?:ki|ka|ke)?\s*zaroorat\s+nahi\b/i,
  /\b(?:ki|ka|ke)?\s*zarurat\s+nahi\b/i,
  /\bmat\s+(?:banana|banao|dalna|daalna|daalo|rakhna|rakho|add\s+karna|lagana|lagao|include\s+karna)\b/i,
  /\bhata\s+do\b/i,
  /\bnahi\s+rakhna\b/i,
  /\bbina\s+[a-z0-9]/i,
];

const BARE_LIST_REFUSAL_START_RE =
  /^(?:and\s+|we\s+want\s+|please\s+)?(?:no|without|don't\s+need|do\s+not\s+need|don't\s+want|do\s+not\s+want|skip|exclude)\b/i;
const FINITE_POSITIVE_VERB_RE =
  /\b(?:need|needs|want|wants|should|have|has|include|includes|add|send|provide|make|build|create|give|put|keep|use|prefer|will|we'll|chahiye|bhej|rakhna|banana|hai|hain)\b/i;

export function isFirmDeadlineNegation(clauseText) {
  return FIRM_DEADLINE_NEGATION_PATTERNS.some((re) => re.test(clauseText));
}

function matchesClearRefusal(text) {
  return CLEAR_REFUSAL_PATTERNS.some((re) => re.test(text));
}

export function evaluateRefusal(clause, quoteNorm = '') {
  const text = (clause?.normText || clause?.text || '').trim();
  if (!text) return { status: 'none', needsReview: false, reason: '' };

  // "no later than Friday" is a firm deadline, never a refusal.
  if (isFirmDeadlineNegation(text)) {
    return { status: 'none', needsReview: false, reason: '' };
  }

  // Non-refusal uses of no/not/nahi/mat (e.g., "not only a menu", "don't forget the contact page", "no rush", "why not add a blog").
  if (NON_REFUSAL_NEGATION_PATTERNS.some((re) => re.test(text))) {
    return {
      status: 'unclear_negation',
      needsReview: true,
      reason: 'Contains a negation that is not a clear refusal; please review.',
    };
  }

  // Phrases like "don't know" or "pata nahi" signal uncertainty, not refusal.
  if (UNCERTAINTY_NEGATION_GUARD_RE.test(text)) {
    return { status: 'none', needsReview: false, reason: '' };
  }

  // "no budget yet" / "no photos ready" means info is missing/unclear, not excluded.
  if (MISSING_INFO_NO_RE.test(text)) {
    return {
      status: 'unclear_negation',
      needsReview: true,
      reason: 'States something is missing or unavailable rather than refused.',
    };
  }

  // Questions mentioning refusal words (e.g., "can we skip the blog?") stay Unclear.
  if (clause.isQuestion && matchesClearRefusal(text)) {
    return {
      status: 'unclear_negation',
      needsReview: true,
      reason: 'Client asked a question about leaving this out.',
    };
  }

  if (matchesClearRefusal(text)) {
    // Handle mixed positive+refusal inside one clause only if quote is clearly NOT in the refused tail.
    // Split on "and no " / "with no " / "not " if needed for precision.
    const withNoMatch =
      /\b(?:no|without|don't\s+need|do\s+not\s+need|don't\s+want|skip|exclude)\b/i.exec(text);
    const quoteIdx = quoteNorm ? text.indexOf(quoteNorm) : -1;
    const isHinglishTailRefusal =
      /(?:nahi\s+chahiye|nhi\s+chahiye|nahi\s+chaiye|zaroorat\s+nahi|zarurat\s+nahi|mat\s+\w+|hata\s+do|nahi\s+rakhna)/i.test(
        text
      );

    if (
      withNoMatch &&
      quoteIdx !== -1 &&
      quoteIdx + quoteNorm.length <= withNoMatch.index &&
      !isHinglishTailRefusal
    ) {
      return { status: 'none', needsReview: false, reason: '' };
    }

    return {
      status: 'excluded',
      needsReview: false,
      reason: 'Clearly refused in the client message.',
    };
  }

  // Check list-refusal reach: "no blog, gallery or shop" -> gallery and shop are Unclear + needsReview.
  if (clause.sentenceClauses && clause.clauseIndex > 0 && !clause.afterContrast) {
    for (let i = clause.clauseIndex - 1; i >= 0; i -= 1) {
      const prev = clause.sentenceClauses[i];
      const prevText = (prev.normText || prev.text || '').trim();
      if (
        BARE_LIST_REFUSAL_START_RE.test(prevText) &&
        !NON_REFUSAL_NEGATION_PATTERNS.some((r) => r.test(prevText))
      ) {
        const isShortListFragment =
          clause.text.split(/\s+/).length <= 5 && !FINITE_POSITIVE_VERB_RE.test(text);
        if (isShortListFragment) {
          return {
            status: 'uncertain_reach',
            needsReview: true,
            reason: 'Uncertain refusal reach from earlier item in the same list.',
          };
        }
        break;
      }
      if (prev.afterContrast || FINITE_POSITIVE_VERB_RE.test(prevText)) {
        break;
      }
    }
  }

  // Safety net from the proposal: any remaining use of no, not, or nahi is flagged for review.
  if (OTHER_NEGATION_RE.test(text)) {
    return {
      status: 'unclear_negation',
      needsReview: true,
      reason: 'Contains a negation that is not a clear refusal; please review.',
    };
  }

  return { status: 'none', needsReview: false, reason: '' };
}
