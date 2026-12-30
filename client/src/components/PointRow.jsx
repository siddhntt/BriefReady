// Renders a minimal brief row with a status marker, clickable quote, and an expandable Edit panel.
import { useState } from 'react';

const STATUS_META = {
  Confirmed: { cls: 'status-confirmed', marker: '●', text: 'Confirmed' },
  Unclear: { cls: 'status-unclear', marker: '▲', text: 'Unclear' },
  Missing: { cls: 'status-missing', marker: '○', text: 'Missing' },
};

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

  const meta = STATUS_META[point.label] || {
    cls: 'status-excluded',
    marker: '×',
    text: point.label,
  };
  const quoteList =
    Array.isArray(point.quotes) && point.quotes.length > 0
      ? point.quotes
      : point.quote
        ? [point.quote]
        : [];

  const isQuoteActive = (q) => Array.isArray(activeQuotes) && activeQuotes.includes(q);

  function startEdit() {
    setDraftText(point.text);
    setDraftLabel(point.label);
    setEditing(true);
  }

  function saveEdit(e) {
    e.preventDefault();
    const cleaned = draftText.trim();
    if (!cleaned) return;
    if (onUpdatePoint) {
      onUpdatePoint(point.id, { text: cleaned, label: draftLabel });
    } else {
      if (cleaned !== point.text && onUpdateText) onUpdateText(point.id, cleaned);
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
              maxLength={300}
              autoFocus
            />
            <label htmlFor={`label-${point.id}`} className="sr-only">
              Label for {point.text}
            </label>
            <select
              id={`label-${point.id}`}
              className="label-select"
              value={draftLabel}
              onChange={(e) => setDraftLabel(e.target.value)}
            >
              <option value="Confirmed">Confirmed</option>
              <option value="Unclear">Unclear</option>
              <option value="Missing">Missing</option>
            </select>
          </div>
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
                disabled={!draftText.trim()}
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
              <span className={`status-marker ${meta.cls}`} aria-hidden="true">
                {meta.marker}
              </span>
              <span className="sr-only">{meta.text}: </span>
              <span className="point-text">{point.text}</span>
              {point.needsReview && <span className="needs-review-tag">Needs review</span>}
            </div>

            {quoteList.length > 0 && (
              <div className="point-meta">
                {quoteList.map((q, idx) => (
                  <button
                    key={`${point.id}-q-${idx}`}
                    type="button"
                    className={`quote-btn${isQuoteActive(q) ? ' active' : ''}`}
                    onClick={() => onSelectQuote(quoteList)}
                    title="Highlight quote in original message"
                  >
                    &ldquo;{q}&rdquo;
                  </button>
                ))}
              </div>
            )}

            {point.reason && point.label !== 'Confirmed' && (
              <p className="point-reason">{point.reason}</p>
            )}
          </div>

          <div className="point-controls">
            <button
              type="button"
              className="btn btn-small"
              onClick={startEdit}
              aria-label={`Edit ${point.text}`}
            >
              Edit
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
