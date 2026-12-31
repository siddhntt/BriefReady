// API client for /api/review and /api/recompute with timeout and wake-up detection.
const API_BASE = (import.meta.env.VITE_API_URL || 'http://localhost:5000').replace(/\/+$/, '');
const CLIENT_TIMEOUT_MS = 65000;

async function postJson(path, payload, signal) {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(new Error('timeout')), CLIENT_TIMEOUT_MS);

  function forwardAbort() {
    controller.abort(signal.reason);
  }
  if (signal) {
    if (signal.aborted) {
      clearTimeout(timeoutId);
      throw new DOMException('Aborted', 'AbortError');
    }
    signal.addEventListener('abort', forwardAbort, { once: true });
  }

  try {
    const response = await fetch(`${API_BASE}${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      signal: controller.signal,
    });

    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      const err = new Error(data.error || `Request failed (${response.status}).`);
      err.status = response.status;
      err.isClientError = response.status >= 400 && response.status < 500;
      throw err;
    }
    return data;
  } catch (err) {
    if (signal?.aborted) {
      throw new DOMException('Aborted', 'AbortError');
    }
    if (err?.isClientError) throw err;
    const netErr = new Error(
      err?.name === 'AbortError' || err?.message === 'timeout'
        ? 'The server took too long to respond.'
        : 'Could not reach the server.'
    );
    netErr.isNetworkOrWake = true;
    throw netErr;
  } finally {
    clearTimeout(timeoutId);
    if (signal) signal.removeEventListener('abort', forwardAbort);
  }
}

export function requestReview(maskedText, signal) {
  return postJson('/api/review', { maskedText }, signal);
}

export function requestRecompute({ points, excluded, links }, signal) {
  return postJson('/api/recompute', { points, excluded, links }, signal);
}

export async function warmServer(signal) {
  try {
    await fetch(`${API_BASE}/api/health`, { method: 'GET', signal });
  } catch {
    // Silent best-effort pre-warm; never surface background failures to the user.
  }
}
