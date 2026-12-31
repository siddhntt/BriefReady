// Generates deduplicated, template-based client questions ordered by blocked work count and category.
import { CATEGORY_PRIORITY, REQUIRED_FIELDS } from '../data/fields.js';
import { buildUnclearQuestion, mapFieldToCategory } from '../data/templates.js';
import { normalizeForMatch } from './normalize.js';
import { applyBlockersToWork, buildDefaultLinks, buildWorkItems } from './blockers.js';

function getMissingTemplate(field) {
  return REQUIRED_FIELDS.find((f) => f.field === field);
}

export function buildQuestionsAndWork(points, userLinks = null) {
  const questionDrafts = [];
  const seenKeys = new Set();

  // First add Unclear points in message order (they appeared directly in the client message).
  const unclearPoints = points.filter((p) => p.label === 'Unclear' && !p.questionDismissed);
  const missingPoints = points.filter((p) => p.label === 'Missing' && !p.questionDismissed);

  unclearPoints.forEach((p, idx) => {
    const customQuestionText = (p.questionText || '').trim();
    const text = customQuestionText || buildUnclearQuestion(p);
    const isPageCountConflict =
      p.contradictionType === 'page_count' ||
      /single-page site alongside separate pages/i.test(p.reason || '');
    const dedupeKey = customQuestionText
      ? `custom::${p.id}`
      : isPageCountConflict
        ? normalizeForMatch(text)
        : `${p.field || 'other'}::${normalizeForMatch(text)}`;
    if (seenKeys.has(dedupeKey)) return;
    seenKeys.add(dedupeKey);

    questionDrafts.push({
      id: `q_${p.id}`,
      pointId: p.id,
      field: p.field || 'other',
      text,
      category: isPageCountConflict ? 'scope' : mapFieldToCategory(p.field, p.type),
      contradictionType: isPageCountConflict ? 'page_count' : p.contradictionType,
      isMissing: false,
      orderIndex: typeof p.messagePos === 'number' ? p.messagePos : idx,
    });
  });

  // Then add Missing field questions (preserving REQUIRED_FIELDS order).
  missingPoints.forEach((p, idx) => {
    const def = getMissingTemplate(p.field);
    const trimmed = (p.text || '').trim();
    const customQuestionText = (p.questionText || '').trim();
    const isCustomQuestion = p.source === 'user' && trimmed.endsWith('?');
    const text =
      customQuestionText ||
      (isCustomQuestion
        ? trimmed
        : def
          ? def.defaultQuestion
          : trimmed.endsWith('?')
            ? trimmed
            : `Could you confirm: ${trimmed}?`);
    const dedupeKey = customQuestionText
      ? `custom::${p.id}`
      : `${p.field || 'other'}::${normalizeForMatch(text)}`;
    if (seenKeys.has(dedupeKey)) return;
    seenKeys.add(dedupeKey);

    questionDrafts.push({
      id: `q_${p.id}`,
      pointId: p.id,
      field: p.field || 'other',
      text,
      category: def ? def.category : mapFieldToCategory(p.field, p.type),
      isMissing: true,
      orderIndex: 100000 + idx,
    });
  });

  const { work: rawWork } = buildWorkItems(points);
  const validQuestionIds = new Set(questionDrafts.map((q) => q.id));
  const validWorkIds = new Set(rawWork.map((w) => w.id));

  // Use explicit user links when supplied (including empty array when user removed all links).
  const activeLinks = Array.isArray(userLinks)
    ? userLinks.filter((l) => validQuestionIds.has(l.questionId) && validWorkIds.has(l.workId))
    : buildDefaultLinks(questionDrafts, rawWork, points);

  const blocksByQuestion = new Map();
  for (const link of activeLinks) {
    if (!blocksByQuestion.has(link.questionId)) {
      blocksByQuestion.set(link.questionId, new Set());
    }
    blocksByQuestion.get(link.questionId).add(link.workId);
  }

  const orderedQuestions = questionDrafts
    .map((q) => ({
      id: q.id,
      pointId: q.pointId,
      text: q.text,
      category: q.category,
      blocks: Array.from(blocksByQuestion.get(q.id) || []),
      _isMissing: q.isMissing,
      _orderIndex: q.orderIndex,
    }))
    .sort((a, b) => {
      if (b.blocks.length !== a.blocks.length) {
        return b.blocks.length - a.blocks.length;
      }
      const prioA = CATEGORY_PRIORITY[a.category] ?? 99;
      const prioB = CATEGORY_PRIORITY[b.category] ?? 99;
      if (prioA !== prioB) return prioA - prioB;
      if (a._isMissing !== b._isMissing) return a._isMissing ? 1 : -1;
      return a._orderIndex - b._orderIndex;
    })
    .map(({ _isMissing, _orderIndex, ...pub }) => pub);

  const work = applyBlockersToWork(rawWork, orderedQuestions, activeLinks);
  return { questions: orderedQuestions, work };
}
