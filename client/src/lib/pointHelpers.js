// Pure helper functions for brief points and blocker-map link extraction.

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
    if (/\b(?:photo|photos|picture|pictures|image|images|pics|tasveer)\b/i.test(value)) {
      return 'photos';
    }
    if (/\b(?:text|copy|content|write|writer|likh)\b/i.test(value)) {
      return 'text_writer';
    }
    return 'other';
  }
  if (type === 'deliverable') {
    if (
      /\b(?:page|pages|home|menu|about|services?|gallery|portfolio|blog|shop|faq|testimonials?|pricing|careers?|contact)\b/i.test(
        value
      )
    ) {
      return 'pages';
    }
    if (/\b(?:website|site|store|business|purpose)\b/i.test(value)) {
      return 'business';
    }
    return 'feature';
  }
  if (type === 'constraint') {
    if (
      /\b(?:style|design|modern|simple|clean|minimal|colo[u]?r|theme|font|look|feel|layout)\b/i.test(
        value
      )
    ) {
      return 'design_style';
    }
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
