// Pure helper functions for brief points, manual task/question payloads, and blocker links.

const PAGE_KEYWORD_RE =
  /\b(?:page|pages|home|menu|about|services?|gallery|portfolio|blog|shop|faq|testimonials?|pricing|careers?|contact)\b/i;
const EXPLICIT_PAGE_TASK_RE =
  /\bpages?\b|^(?:home|homepage|menu|about(?:\s+us)?|services?|gallery|photo\s+gallery|portfolio|blog|shop|store|faq|testimonials?|pricing|careers?|contact(?:\s+us)?)$/i;
const PHOTO_KEYWORD_RE = /\b(?:photo|photos|picture|pictures|image|images|pics|tasveer)\b/i;
const TEXT_KEYWORD_RE = /\b(?:text|copy|content|write|writer|likh)\b/i;
const STYLE_KEYWORD_RE =
  /\b(?:style|design|modern|simple|clean|minimal|colo[u]?r|theme|font|look|feel|layout)\b/i;
const DEADLINE_KEYWORD_RE = /\b(?:deadline|date|launch|delivery|deliver|week|month|friday|when)\b/i;

export function extractLinksFromQuestions(questions) {
  const links = [];
  for (const q of questions || []) {
    for (const workId of q.blocks || []) {
      links.push({ questionId: q.id, workId });
    }
  }
  return links;
}

export function inferPointField(type, text) {
  const value = text || '';
  if (type === 'date') return 'deadline';
  if (type === 'responsibility') {
    if (PHOTO_KEYWORD_RE.test(value)) return 'photos';
    if (TEXT_KEYWORD_RE.test(value)) return 'text_writer';
    return 'other';
  }
  if (type === 'deliverable') {
    if (PAGE_KEYWORD_RE.test(value)) return 'pages';
    if (/\b(?:website|site|store|business|purpose)\b/i.test(value)) return 'business';
    return 'feature';
  }
  if (type === 'constraint') {
    if (STYLE_KEYWORD_RE.test(value)) return 'design_style';
    return 'constraint';
  }
  if (
    type === 'feature' &&
    /\bcontact\b/i.test(value) &&
    /\b(?:method|phone|form|email|reach)\b/i.test(value)
  ) {
    return 'contact_method';
  }
  return 'feature';
}

export function buildTaskPayload(text, label) {
  const cleaned = (text || '').trim();
  const isPage = EXPLICIT_PAGE_TASK_RE.test(cleaned);
  return {
    text: cleaned,
    type: isPage ? 'deliverable' : 'feature',
    field: isPage ? 'pages' : 'feature',
    label,
  };
}

const POINT_TYPE_LABELS = {
  deliverable: 'Deliverable',
  feature: 'Feature',
  constraint: 'Style / Rule',
  date: 'Timeline',
  responsibility: 'Responsibility',
};

const QUESTION_CATEGORY_LABELS = {
  deadline: 'Timeline',
  scope: 'Scope & Features',
  design: 'Design & Style',
  other: 'Content & Ownership',
};

export function formatPointType(type) {
  return POINT_TYPE_LABELS[type] || 'Item';
}

export function formatQuestionCategory(category) {
  return QUESTION_CATEGORY_LABELS[category] || 'General';
}

export function splitDoneWhenSegments(line) {
  const parts = String(line || '').split(/(\[To be confirmed[^\]]*\])/gi);
  return parts.filter(Boolean).map((part) => ({
    text: part,
    isTbc: /^\[To be confirmed[^\]]*\]$/i.test(part),
  }));
}

export function buildQuestionPayload(text, label) {
  const value = text || '';
  if (PHOTO_KEYWORD_RE.test(value)) {
    return { text, type: 'responsibility', field: 'photos', label };
  }
  if (TEXT_KEYWORD_RE.test(value)) {
    return { text, type: 'responsibility', field: 'text_writer', label };
  }
  if (DEADLINE_KEYWORD_RE.test(value)) {
    return { text, type: 'date', field: 'deadline', label };
  }
  if (/\bcontact\b/i.test(value) && /\b(?:method|phone|form|email|reach)\b/i.test(value)) {
    return { text, type: 'constraint', field: 'contact_method', label };
  }
  if (STYLE_KEYWORD_RE.test(value)) {
    return { text, type: 'constraint', field: 'design_style', label };
  }
  return { text, type: 'constraint', field: 'constraint', label };
}
