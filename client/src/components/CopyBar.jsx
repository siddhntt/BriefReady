// Persistent verdict bar with colored summary chips and plain-text copy controls.
import { useEffect, useRef, useState } from 'react';
import { formatBriefText, formatEverythingText, formatQuestionsText } from '../lib/exportText.js';
import { maskSensitive } from '../lib/mask.js';

function CopyIcon() {
  return (
    <svg
      width="14"
      height="14"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <rect x="9" y="9" width="13" height="13" rx="2" ry="2" />
      <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
    </svg>
  );
}

export default function CopyBar({ briefData, maskMap, originalText = '', verdictText, summary }) {
  const [statusMessage, setStatusMessage] = useState('');
  const [fallbackText, setFallbackText] = useState('');
  const [fallbackKind, setFallbackKind] = useState(null);
  const [keepMasked, setKeepMasked] = useState(false);
  const fallbackRef = useRef(null);
  const prevBriefRef = useRef(briefData);

  const hasMaskedItems = Boolean(maskMap && Object.keys(maskMap).length > 0);

  // Clear stale copied status or manual-copy text whenever the brief actually changes.
  useEffect(() => {
    if (prevBriefRef.current === briefData) return;
    prevBriefRef.current = briefData;
    setStatusMessage('');
    setFallbackText('');
    setFallbackKind(null);
  }, [briefData]);

  useEffect(() => {
    if (fallbackText && fallbackRef.current) {
      fallbackRef.current.focus();
      fallbackRef.current.select();
    }
  }, [fallbackText]);

  function buildCopyOutput(kind, maskedMode) {
    const effectiveMap = maskedMode ? {} : maskMap;
    let output = '';
    if (kind === 'brief') output = formatBriefText(briefData, effectiveMap, originalText);
    else if (kind === 'questions') output = formatQuestionsText(briefData, effectiveMap);
    else output = formatEverythingText(briefData, effectiveMap, originalText);
    return maskedMode ? maskSensitive(output).maskedText : output;
  }

  function handleToggleMasked(nextMasked) {
    setKeepMasked(nextMasked);
    setStatusMessage('');
    if (fallbackText && fallbackKind) {
      setFallbackText(buildCopyOutput(fallbackKind, nextMasked));
    }
  }

  async function handleCopy(kind) {
    const output = buildCopyOutput(kind, keepMasked);

    setStatusMessage('');

    try {
      if (!navigator.clipboard || typeof navigator.clipboard.writeText !== 'function') {
        throw new Error('Clipboard unavailable');
      }
      await navigator.clipboard.writeText(output);
      setFallbackText('');
      setFallbackKind(null);
      setStatusMessage(
        kind === 'brief'
          ? 'Brief copied.'
          : kind === 'questions'
            ? 'Questions copied.'
            : 'Everything copied.'
      );
    } catch {
      setFallbackText(output);
      setFallbackKind(kind);
      setStatusMessage('Clipboard blocked — copy the selected text below.');
    }
  }

  return (
    <div className="copy-bar-wrap" role="region" aria-label="Brief summary and copy controls">
      <div className="workbench-top-bar">
        <div className="verdict-group">
          <div className="verdict-headline">{verdictText}</div>
          <div className="summary-counts" aria-live="polite">
            {summary}
          </div>
        </div>

        <div className="copy-actions-panel">
          <span className="copy-bar-label">
            <CopyIcon /> Copy for WhatsApp / email
          </span>
          <div className="copy-actions">
            <button type="button" className="btn btn-small" onClick={() => handleCopy('brief')}>
              Brief
            </button>
            <button type="button" className="btn btn-small" onClick={() => handleCopy('questions')}>
              Questions
            </button>
            <button
              type="button"
              className="btn btn-small btn-primary"
              onClick={() => handleCopy('everything')}
            >
              Everything
            </button>
            {statusMessage && (
              <span className="copy-status" role="status">
                {statusMessage}
              </span>
            )}
          </div>
          {hasMaskedItems && (
            <label className="copy-mask-toggle">
              <input
                type="checkbox"
                checked={keepMasked}
                onChange={(e) => handleToggleMasked(e.target.checked)}
              />
              <span>Keep emails &amp; phones masked when copying</span>
            </label>
          )}
        </div>
      </div>

      {fallbackText && (
        <div className="clipboard-fallback">
          <div className="action-row">
            <label htmlFor="clipboard-fallback-text" className="input-label">
              Copy manually (Ctrl+C / Cmd+C)
            </label>
            <button
              type="button"
              className="btn btn-small"
              onClick={() => {
                setFallbackText('');
                setFallbackKind(null);
              }}
            >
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
