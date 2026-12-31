// Plain English templates for client questions and "Done when" acceptance lines.
export const PAGE_DONE_WHEN_TEMPLATES = {
  contact: ({ contactMethod }) => {
    const cleanedMethod = (contactMethod || '')
      .trim()
      .replace(/[.,;:!?]+$/, '')
      .trim();
    return cleanedMethod
      ? `Contact page is done when it shows ${cleanedMethod} and messages reach [To be confirmed].`
      : 'Contact page is done when it shows [To be confirmed: phone, form or both] and messages reach [To be confirmed].';
  },
  menu: () => 'Menu page is done when it displays [To be confirmed: what the menu lists].',
  home: () =>
    'Home page is done when it introduces the business and links to [To be confirmed: primary pages or action].',
  about: () =>
    'About page is done when it presents [To be confirmed: business story, team, or background details].',
  services: () =>
    'Services page is done when it lists [To be confirmed: services offered and any details to include].',
  gallery: () =>
    'Gallery page is done when it displays [To be confirmed: approved photos and captions].',
  portfolio: () =>
    'Portfolio page is done when it showcases [To be confirmed: selected projects and descriptions].',
  blog: () =>
    'Blog page is done when it displays [To be confirmed: post format, categories, and initial articles].',
  shop: () =>
    'Shop page is done when it lists [To be confirmed: products, pricing display, and checkout flow].',
  faq: () => 'FAQ page is done when it lists [To be confirmed: approved questions and answers].',
  testimonials: () =>
    'Testimonials section is done when it displays [To be confirmed: approved client quotes].',
  pricing: () =>
    'Pricing page is done when it shows [To be confirmed: plans, prices, or inquiry details].',
  careers: () =>
    'Careers page is done when it shows [To be confirmed: open roles and application method].',
};

export function buildUnclearQuestion(point) {
  const trimmedText = (point.text || '').trim();
  const hasQuote = Boolean((point.quote || '').trim());
  const quote = hasQuote ? `"${point.quote.trim()}"` : `"${trimmedText}"`;
  const lowerText = trimmedText.toLowerCase();

  // Keep manually added questions written in full question form verbatim.
  if (!hasQuote && trimmedText.endsWith('?')) {
    return trimmedText;
  }

  if (
    point.contradictionType === 'page_count' ||
    /single-page site alongside separate pages/i.test(point.reason || '')
  ) {
    return 'You mentioned both a single-page website and separate pages — should this be a single-page layout or multiple pages?';
  }
  if (point.contradiction) {
    return `You mentioned conflicting notes (${quote}). Should this be included or left out?`;
  }
  if (point.field === 'deadline') {
    return `You wrote ${quote} — what exact date or week should we aim for?`;
  }
  if (point.field === 'design_style') {
    const styleWord = point.vagueWord ? `"${point.vagueWord}"` : quote;
    return `What do you mean by ${styleWord} in terms of colours, layout, or example sites you like?`;
  }
  if (point.field === 'text_writer') {
    return `Regarding ${quote}, who will provide the final page text?`;
  }
  if (point.field === 'photos') {
    return `Regarding ${quote}, who will provide the photos and when?`;
  }
  if (point.field === 'contact_method') {
    return `Regarding ${quote}, should the contact page use a phone number, a form, or both — and where should messages go?`;
  }
  if (point.field === 'pages') {
    if (point.reason && /uncertain refusal reach/i.test(point.reason)) {
      return `Should we leave out "${trimmedText}" as well, or include it?`;
    }
    if (point.vagueWord) {
      return `You mentioned ${quote} — which exact pages should be included?`;
    }
    return hasQuote
      ? `Can you confirm whether "${trimmedText}" (${quote}) should be included in this version?`
      : `Can you confirm whether "${trimmedText}" should be included in this version?`;
  }
  if (point.field === 'business') {
    return `Could you clarify ${quote} so we know the main purpose of the website?`;
  }
  if (
    lowerText.includes('online ordering') ||
    (point.quote || '').toLowerCase().includes('ordering')
  ) {
    return `Should online ordering be included in this version or saved for later?`;
  }
  if (point.reason && /uncertain refusal reach/i.test(point.reason)) {
    return `Should we leave out "${trimmedText}" as well, or include it?`;
  }
  if (point.reason && /not a clear refusal|question/i.test(point.reason)) {
    return `Can you confirm whether "${trimmedText}" should be included in this version?`;
  }
  return hasQuote
    ? `Can you clarify "${trimmedText}" (${quote}) — is it required for this version?`
    : `Can you clarify "${trimmedText}"?`;
}

export function mapFieldToCategory(field, type) {
  if (field === 'deadline' || type === 'date') return 'deadline';
  if (field === 'design_style') return 'design';
  if (
    field === 'feature' ||
    field === 'contact_method' ||
    field === 'pages' ||
    field === 'business' ||
    type === 'feature'
  ) {
    return 'scope';
  }
  return 'other';
}
