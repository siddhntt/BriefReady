// Handles Express errors without leaking stack traces or user request content.
export function notFoundHandler(_req, res) {
  return res.status(404).json({ error: 'Endpoint not found.' });
}

export function errorHandler(err, _req, res, _next) {
  if (err?.type === 'entity.too.large') {
    return res.status(413).json({ error: 'Request payload is too large.' });
  }
  if (err instanceof SyntaxError && err.status === 400 && 'body' in err) {
    return res.status(400).json({ error: 'Invalid JSON in request body.' });
  }
  if (err?.message === 'Not allowed by CORS') {
    return res.status(403).json({ error: 'Origin is not allowed.' });
  }
  console.error('Unhandled server error:', err?.name || 'Error');
  return res.status(500).json({ error: 'Something went wrong on the server. Please try again.' });
}
