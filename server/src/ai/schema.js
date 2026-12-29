// Defines the JSON schema for Gemini structured output and validates/sanitizes AI responses.
export const POINT_TYPES = ['deliverable', 'feature', 'constraint', 'date', 'responsibility'];

export const POINT_FIELDS = [
  'business',
  'pages',
  'text_writer',
  'photos',
  'deadline',
  'design_style',
  'contact_method',
  'feature',
  'constraint',
  'other',
];

const POINT_TYPE_SET = new Set(POINT_TYPES);
const POINT_FIELD_SET = new Set(POINT_FIELDS);

// Standard JSON Schema passed via responseJsonSchema in @google/genai.
export const EXTRACTION_RESPONSE_SCHEMA = {
  type: 'object',
  properties: {
    isWebsiteRequest: {
      type: 'boolean',
      description: 'True if the message discusses a website, web page, or web store request.',
    },
    points: {
      type: 'array',
      description: 'Extracted requirement items copied with exact verbatim quotes. Empty if none.',
      items: {
        type: 'object',
        properties: {
          type: {
            type: 'string',
            enum: POINT_TYPES,
          },
          field: {
            type: 'string',
            enum: POINT_FIELDS,
          },
          text: {
            type: 'string',
            description: 'Short plain description supported strictly by quote.',
          },
          quote: {
            type: 'string',
            description: 'Exact verbatim words copied from the client message.',
          },
          doubt: {
            type: 'boolean',
            description: 'True if hedged, vague, conditional, questioned, or unclear.',
          },
          doubtReason: {
            type: 'string',
            description: 'Short reason when doubt is true; empty string otherwise.',
          },
        },
        required: ['type', 'field', 'text', 'quote', 'doubt', 'doubtReason'],
      },
    },
  },
  required: ['isWebsiteRequest', 'points'],
};

export function parseAndValidateExtraction(rawText) {
  if (typeof rawText !== 'string' || !rawText.trim()) {
    return { ok: false, error: 'Empty AI response.' };
  }

  let parsed;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    return { ok: false, error: 'AI response was not valid JSON.' };
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return { ok: false, error: 'AI response root must be an object.' };
  }

  if (!Array.isArray(parsed.points)) {
    return { ok: false, error: 'AI response is missing a points array.' };
  }

  if (parsed.points.length > 100) {
    return { ok: false, error: 'AI response returned too many points.' };
  }

  const sanitizedPoints = [];
  for (const item of parsed.points) {
    if (!item || typeof item !== 'object' || Array.isArray(item)) {
      return { ok: false, error: 'AI response contains an invalid point entry.' };
    }
    const text = typeof item.text === 'string' ? item.text.trim() : '';
    const quote = typeof item.quote === 'string' ? item.quote.trim() : '';
    const type = POINT_TYPE_SET.has(item.type) ? item.type : 'feature';
    const field = POINT_FIELD_SET.has(item.field) ? item.field : 'other';
    const doubt = Boolean(item.doubt);
    const doubtReason = typeof item.doubtReason === 'string' ? item.doubtReason.trim() : '';

    if (!text) continue;

    // Deliberately drop any label/source/needsReview fields the AI might try to inject.
    sanitizedPoints.push({
      type,
      field,
      text: text.slice(0, 300),
      quote: quote.slice(0, 600),
      doubt,
      doubtReason: doubtReason.slice(0, 240),
    });
  }

  return {
    ok: true,
    data: {
      isWebsiteRequest:
        typeof parsed.isWebsiteRequest === 'boolean'
          ? parsed.isWebsiteRequest
          : sanitizedPoints.length > 0,
      points: sanitizedPoints,
    },
  };
}
