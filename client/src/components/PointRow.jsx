// Renders a clearly labeled brief item row with status badge, client quote, explanation, and editing.
import { useState } from 'react';
import { formatPointType } from '../lib/pointHelpers.js';

const STATUS_META = {
  Confirmed: { cls: 'status-confirmed', marker: '●', text: 'Confirmed' },
  Unclear: { cls: 'status-unclear', marker: '▲', text: 'Unclear' },
  Missing: { cls: 'status-missing', marker: '○', text: 'Missing' },
};

function HighlightIcon() {
  return (
    <svg
      width="12"
      height="12"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <circle cx="11" cy="11" r="8" />
      <path d="m21 21-4.3-4.3" />
    </svg>
  );
}

export function StatusBadge({ label }) {
  const meta = STATUS_META[label] || { cls: 'status-excluded', marker: '×', text: label };
  return (
    <span className={`status-label ${meta.cls}`}>
      <span aria-hidden="true">{meta.marker}</span>
      <span>{meta.text}</span>
    </span>
  );
}

export default function PointRow({
  point,
  activeQuotes,
  onSelectQuote,
  onUpdatePoint,
  onUpdateText,
  onChangeLabel,
  onDelete,
}) {
  const [editing, setEditing] = useState(false);
  const [draftText, setDraftText] = useState(point.text);
  const [draftLabel, setDraftLabel] = useState(point.label);

  const quoteList =
    Array.isArray(point.quotes) && point.quotes.length > 0
      ? point.quotes
      : point.quote
        ? [point.quote]
        : [];
  const hasQuotes = quoteList.length > 0;
  const isEditedWithQuote = Boolean(point.editedByUser && hasQuotes);
  const isAddedWithoutQuote = point.source === 'user' && !hasQuotes;

  const isMissingUnanswered = point.label === 'Missing' && !hasQuotes;
  const trimmedDraft = draftText.trim();
  const missingNeedsAnswer =
    isMissingUnanswered &&
    draftLabel === 'Confirmed' &&
    (!trimmedDraft || trimmedDraft.toLowerCase() === (point.text || '').trim().toLowerCase());

  const isQuoteActive = (q) => Array.isArray(activeQuotes) && activeQuotes.includes(q);

  function startEdit() {
    setDraftText(isMissingUnanswered ? '' : point.text);
    setDraftLabel(isMissingUnanswered ? 'Confirmed' : point.label);
    setEditing(true);
  }

  function saveEdit(e) {
    e.preventDefault();
    if (!trimmedDraft || missingNeedsAnswer) return;
    if (onUpdatePoint) {
      onUpdatePoint(point.id, { text: trimmedDraft, label: draftLabel });
    } else {
      if (trimmedDraft !== point.text && onUpdateText) onUpdateText(point.id, trimmedDraft);
      if (draftLabel !== point.label && onChangeLabel) onChangeLabel(point.id, draftLabel);
    }
    setEditing(false);
  }

  return (
    <div className="point-row">
      {editing ? (
        <form className="point-edit-panel" onSubmit={saveEdit} aria-label={`Edit ${point.text}`}>
          <div className="edit-row">
            <label htmlFor={`edit-${point.id}`} className="sr-only">
              Edit requirement text
            </label>
            <input
              id={`edit-${point.id}`}
              type="text"
              className="edit-input"
              value={draftText}
              onChange={(e) => setDraftText(e.target.value)}
              placeholder={
                isMissingUnanswered ? `Type the answer for "${point.text}"...` : undefined
              }
              maxLength={300}
              autoFocus
            />
            <label htmlFor={`edit-label-${point.id}`} className="sr-only">
              Label for {point.text}
            </label>
            <select
              id={`edit-label-${point.id}`}
              className="label-select"
              value={draftLabel}
              onChange={(e) => setDraftLabel(e.target.value)}
            >
              <option value="Confirmed">Confirmed</option>
              <option value="Unclear">Unclear</option>
              <option value="Missing">Missing</option>
            </select>
          </div>
          {missingNeedsAnswer && (
            <p className="point-reason">Type the actual answer before marking this Confirmed.</p>
          )}
          <div className="point-edit-actions">
            <button
              type="button"
              className="btn btn-small btn-danger-text"
              onClick={() => onDelete(point.id)}
            >
              {point.label === 'Missing' ? 'Remove' : 'Delete'}
            </button>
            <div className="copy-actions">
              <button type="button" className="btn btn-small" onClick={() => setEditing(false)}>
                Cancel
              </button>
              <button
                type="submit"
                className="btn btn-small btn-primary"
                disabled={!trimmedDraft || missingNeedsAnswer}
              >
                Save
              </button>
            </div>
          </div>
        </form>
      ) : (
        <div className="point-main">
          <div className="point-text-col">
            <div className="point-title-line">
              <StatusBadge label={point.label} />
              <span className="point-text">{point.text}</span>
              <span className="point-type-tag">{formatPointType(point.type)}</span>
              {isEditedWithQuote && <span className="provenance-tag">Edited by you</span>}
              {isAddedWithoutQuote && <span className="provenance-tag">Added by you</span>}
              {point.needsReview && <span className="needs-review-tag">Needs review</span>}
            </div>

            {hasQuotes && (
              <div className="point-meta">
                <span className="meta-label">
                  {isEditedWithQuote ? 'Original client quote:' : 'Client wrote:'}
                </span>
                {quoteList.map((q, idx) => (
                  <button
                    key={`${point.id}-q-${idx}`}
                    type="button"
                    className={`quote-btn${isQuoteActive(q) ? ' active' : ''}`}
                    onClick={() => onSelectQuote(quoteList)}
                    title="Click to highlight this quote in the original message"
                  >
                    <HighlightIcon />
                    <span>&ldquo;{q}&rdquo;</span>
                  </button>
                ))}
              </div>
            )}

            {point.reason && point.label !== 'Confirmed' && (
              <p className="point-reason">
                <span className="meta-label">
                  {point.label === 'Missing' ? 'Why needed:' : 'Why unclear:'}
                </span>{' '}
                {point.reason}
              </p>
            )}
          </div>

          <div className="point-controls">
            {onChangeLabel && !isMissingUnanswered && (
              <>
                <label htmlFor={`quick-label-${point.id}`} className="sr-only">
                  Status for {point.text}
                </label>
                <select
                  id={`quick-label-${point.id}`}
                  className="label-select"
                  value={point.label}
                  onChange={(e) => onChangeLabel(point.id, e.target.value)}
                >
                  <option value="Confirmed">Confirmed</option>
                  <option value="Unclear">Unclear</option>
                  <option value="Missing">Missing</option>
                </select>
              </>
            )}
            <button
              type="button"
              className="btn btn-small"
              onClick={startEdit}
              aria-label={
                isMissingUnanswered ? `Add answer for ${point.text}` : `Edit ${point.text}`
              }
            >
              {isMissingUnanswered ? 'Add answer' : 'Edit'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
