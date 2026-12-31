// Validates incoming JSON payloads for review and recompute endpoints.
const VALID_TYPES = new Set(['deliverable', 'feature', 'constraint', 'date', 'responsibility']);
const VALID_LABELS = new Set(['Confirmed', 'Unclear', 'Missing']);
const VALID_SOURCES = new Set(['ai', 'keyword', 'rule', 'user']);

export function createValidateReview(maxInputChars) {
  return function validateReview(req, res, next) {
    if (!req.body || typeof req.body !== 'object' || Array.isArray(req.body)) {
      return res.status(400).json({ error: 'Request body must be a JSON object.' });
    }
    const { maskedText } = req.body;
    if (typeof maskedText !== 'string') {
      return res.status(400).json({ error: 'maskedText must be a string.' });
    }
    if (maskedText.trim().length === 0) {
      return res.status(400).json({ error: 'Please paste a client message before reviewing.' });
    }
    if (maskedText.length > maxInputChars) {
      return res.status(400).json({
        error: `Message is too long (${maskedText.length} characters). Limit is ${maxInputChars} characters.`,
      });
    }
    req.maskedText = maskedText;
    return next();
  };
}

function isPlainString(val, maxLen = 1000) {
  return typeof val === 'string' && val.length <= maxLen;
}

export function validateRecompute(req, res, next) {
  const body = req.body;
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return res.status(400).json({ error: 'Request body must be a JSON object.' });
  }
  const { points, excluded = [], links = null } = body;
  if (!Array.isArray(points) || points.length > 200) {
    return res.status(400).json({ error: 'points must be an array (max 200 items).' });
  }
  if (!Array.isArray(excluded) || excluded.length > 200) {
    return res.status(400).json({ error: 'excluded must be an array (max 200 items).' });
  }

  for (const p of points) {
    if (!p || typeof p !== 'object') {
      return res.status(400).json({ error: 'Each point must be an object.' });
    }
    if (!isPlainString(p.id, 120) || !p.id.trim()) {
      return res.status(400).json({ error: 'Each point requires a valid id.' });
    }
    if (!VALID_TYPES.has(p.type)) {
      return res.status(400).json({ error: `Invalid point type: ${String(p.type)}` });
    }
    if (!VALID_LABELS.has(p.label)) {
      return res.status(400).json({ error: `Invalid point label: ${String(p.label)}` });
    }
    if (p.source !== undefined && !VALID_SOURCES.has(p.source)) {
      return res.status(400).json({ error: `Invalid point source: ${String(p.source)}` });
    }
    if (!isPlainString(p.text, 500) || !isPlainString(p.quote ?? '', 1000)) {
      return res.status(400).json({ error: 'Point text or quote exceeds length limit.' });
    }
    if (p.vagueWord !== undefined && p.vagueWord !== null && !isPlainString(p.vagueWord, 120)) {
      return res.status(400).json({ error: 'Invalid vagueWord field.' });
    }
    if (p.contradiction !== undefined && typeof p.contradiction !== 'boolean') {
      return res.status(400).json({ error: 'Invalid contradiction field.' });
    }
    if (
      p.questionText !== undefined &&
      p.questionText !== null &&
      !isPlainString(p.questionText, 500)
    ) {
      return res.status(400).json({ error: 'Invalid questionText field.' });
    }
    if (p.questionDismissed !== undefined && typeof p.questionDismissed !== 'boolean') {
      return res.status(400).json({ error: 'Invalid questionDismissed field.' });
    }
    if (
      p.messagePos !== undefined &&
      (typeof p.messagePos !== 'number' || !Number.isFinite(p.messagePos) || p.messagePos < 0)
    ) {
      return res.status(400).json({ error: 'Invalid messagePos field.' });
    }
  }

  for (const ex of excluded) {
    if (
      !ex ||
      typeof ex !== 'object' ||
      !isPlainString(ex.id, 120) ||
      !isPlainString(ex.text, 500)
    ) {
      return res.status(400).json({ error: 'Invalid excluded item.' });
    }
  }

  if (links !== null && !Array.isArray(links)) {
    return res.status(400).json({ error: 'links must be an array when provided.' });
  }
  if (Array.isArray(links)) {
    if (links.length > 300) {
      return res.status(400).json({ error: 'Too many blocker links.' });
    }
    for (const link of links) {
      if (
        !link ||
        typeof link !== 'object' ||
        !isPlainString(link.questionId, 160) ||
        !isPlainString(link.workId, 160)
      ) {
        return res.status(400).json({ error: 'Invalid blocker link entry.' });
      }
    }
  }

  return next();
}
