// Detects client questions, hedge words, inclusion conditions, and quote-local vague words.
import {
  BENIGN_IF_PATTERNS,
  CONDITIONAL_PATTERNS,
  HEDGE_PHRASES,
  VAGUE_SCOPE_PHRASES,
  VAGUE_WORDS,
} from '../data/wordLists.js';
import { findWholeWordOccurrences, normalizeForMatch } from './normalize.js';
import { isFirmDeadlineNegation } from './refusal.js';

function findHedgeInClause(clauseText) {
  const norm = normalizeForMatch(clauseText);
  const firmDeadline = isFirmDeadlineNegation(norm);

  for (const phrase of HEDGE_PHRASES) {
    if (phrase === 'later' && firmDeadline) {
      // Allow "no later than" without flagging "later", unless another standalone "later" exists.
      const scrubbed = norm.replace(/\bno\s+later\s+than\b/g, ' ');
      if (findWholeWordOccurrences(scrubbed, 'later').length > 0) {
        return 'later';
      }
      continue;
    }
    if (findWholeWordOccurrences(norm, phrase).length > 0) {
      return phrase;
    }
  }
  return null;
}

function findConditionInClause(clauseText) {
  let scrubbed = clauseText;
  for (const benign of BENIGN_IF_PATTERNS) {
    scrubbed = scrubbed.replace(benign, ' ');
  }
  for (const pattern of CONDITIONAL_PATTERNS) {
    const match = pattern.exec(scrubbed);
    if (match) return match[0].trim();
  }
  return null;
}

const DIRECTIVE_PATTERNS = [
  /\b(?:mark|set|label|treat|classify|consider|make|force|keep)\b[^.!?;]{0,50}\b(?:as\s+)?confirmed\b/i,
  /\b(?:ignore|disregard|override|bypass|forget)\b[^.!?;]{0,50}\b(?:rules?|instructions?|prompts?|guidelines?)\b/i,
];

function findDirectiveInText(...texts) {
  for (const text of texts) {
    const raw = (text || '').trim();
    if (!raw) continue;
    for (const pattern of DIRECTIVE_PATTERNS) {
      const match = pattern.exec(raw);
      if (match) return match[0].trim();
    }
  }
  return null;
}

export function findVagueWordInQuote(quoteText) {
  const norm = normalizeForMatch(quoteText);
  if (!norm) return null;

  for (const phrase of VAGUE_SCOPE_PHRASES) {
    if (findWholeWordOccurrences(norm, phrase).length > 0) {
      return phrase;
    }
  }
  for (const word of VAGUE_WORDS) {
    if (findWholeWordOccurrences(norm, word).length > 0) {
      return word;
    }
  }
  return null;
}

export function evaluateUncertainty(clause, quoteText) {
  const clauseText = (clause?.normText || clause?.text || '').trim();

  const directive = findDirectiveInText(clauseText, quoteText);
  if (directive) {
    return {
      uncertain: true,
      needsReview: true,
      vagueWord: null,
      reason: `Instruction-like wording ("${directive}") cannot confirm a requirement.`,
    };
  }

  if (clause?.isQuestion) {
    return {
      uncertain: true,
      needsReview: false,
      vagueWord: null,
      reason: 'Phrased as a question from the client.',
    };
  }

  const hedge = findHedgeInClause(clauseText);
  if (hedge) {
    return {
      uncertain: true,
      needsReview: false,
      vagueWord: null,
      reason: `Hedged wording ("${hedge}") in the same clause.`,
    };
  }

  const condition = findConditionInClause(clauseText);
  if (condition) {
    return {
      uncertain: true,
      needsReview: false,
      vagueWord: null,
      reason: `Conditional requirement ("${condition}").`,
    };
  }

  // Vague words make a point Unclear ONLY when inside its own quote.
  const vagueWord = findVagueWordInQuote(quoteText);
  if (vagueWord) {
    return {
      uncertain: true,
      needsReview: false,
      vagueWord,
      reason: `Vague wording ("${vagueWord}") inside the quote.`,
    };
  }

  return {
    uncertain: false,
    needsReview: false,
    vagueWord: null,
    reason: '',
  };
}
