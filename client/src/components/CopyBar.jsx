// Copy controls exporting Brief, Questions, or Everything with masked placeholders restored locally.
import { useEffect, useRef, useState } from 'react';
import { formatBriefText, formatEverythingText, formatQuestionsText } from '../lib/exportText.js';

export default function CopyBar({ briefData, maskMap, summary }) {
  const [statusMessage, setStatusMessage] = useState('');
  const [fallbackText, setFallbackText] = useState('');
  const fallbackRef = useRef(null);

  // Clear stale copied status or manual-copy text whenever the brief changes.
  useEffect(() => {
    setStatusMessage('');
    setFallbackText('');
  }, [briefData]);

  useEffect(() => {
    if (fallbackText && fallbackRef.current) {
      fallbackRef.current.focus();
      fallbackRef.current.select();
    }
  }, [fallbackText]);

  async function handleCopy(kind) {
    let output = '';
    if (kind === 'brief') output = formatBriefText(briefData, maskMap);
    else if (kind === 'questions') output = formatQuestionsText(briefData, maskMap);
    else output = formatEverythingText(briefData, maskMap);

    setStatusMessage('');

    try {
      if (!navigator.clipboard || typeof navigator.clipboard.writeText !== 'function') {
        throw new Error('Clipboard unavailable');
      }
      await navigator.clipboard.writeText(output);
      setFallbackText('');
      setStatusMessage(
        kind === 'brief'
          ? 'Brief copied.'
          : kind === 'questions'
            ? 'Questions copied.'
            : 'Everything copied.'
      );
    } catch {
      setFallbackText(output);
      setStatusMessage('Clipboard blocked — copy the selected text below.');
    }
  }

  return (
    <div className="copy-card panel" role="region" aria-label="Copy brief as plain text">
      <div className="section-heading-row">
        <h3 className="section-heading">Copy plain text for WhatsApp or email</h3>
        <div className="summary-counts" aria-live="polite">
          {summary}
        </div>
      </div>
      <p className="section-hint">
        Real emails and phone numbers are restored locally inside your browser only when you copy —
        nothing extra is sent to the server.
      </p>

      <div className="copy-actions copy-card-actions">
        <button type="button" className="btn" onClick={() => handleCopy('brief')}>
          Brief
        </button>
        <button type="button" className="btn" onClick={() => handleCopy('questions')}>
          Questions
        </button>
        <button type="button" className="btn btn-primary" onClick={() => handleCopy('everything')}>
          Everything
        </button>
        {statusMessage && (
          <span className="copy-status" role="status">
            {statusMessage}
          </span>
        )}
      </div>

      {fallbackText && (
        <div className="clipboard-fallback">
          <div className="action-row">
            <label htmlFor="clipboard-fallback-text" className="input-label">
              Copy manually (Ctrl+C / Cmd+C)
            </label>
            <button type="button" className="btn btn-small" onClick={() => setFallbackText('')}>
              Close
            </button>
          </div>
          <textarea
            id="clipboard-fallback-text"
            ref={fallbackRef}
            readOnly
            value={fallbackText}
            onFocus={(e) => e.target.select()}
          />
        </div>
      )}
    </div>
  );
}
