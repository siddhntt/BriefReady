// Renders a single compact brief point row with status marker, clickable quote, and edit controls.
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
  onUpdateText,
  onChangeLabel,
  onDelete,
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(point.text);

  const quoteList =
    Array.isArray(point.quotes) && point.quotes.length > 0
      ? point.quotes
      : point.quote
        ? [point.quote]
        : [];

  const isQuoteActive = (q) => Array.isArray(activeQuotes) && activeQuotes.includes(q);

  function saveEdit(e) {
    e.preventDefault();
    const cleaned = draft.trim();
    if (!cleaned) return;
    onUpdateText(point.id, cleaned);
    setEditing(false);
  }

  function startEdit() {
    setDraft(point.text);
    setEditing(true);
  }

  return (
    <div className="point-row">
      <div className="point-main">
        <div className="point-text-col">
          {editing ? (
            <form className="edit-row" onSubmit={saveEdit}>
              <label htmlFor={`edit-${point.id}`} className="sr-only">
                Edit requirement text
              </label>
              <input
                id={`edit-${point.id}`}
                type="text"
                className="edit-input"
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                maxLength={300}
              />
              <button type="submit" className="btn btn-small btn-primary">
                Save
              </button>
              <button
                type="button"
                className="btn btn-small"
                onClick={() => setEditing(false)}
              >
                Cancel
              </button>
            </form>
          ) : (
            <div className="point-title-line">
              <StatusBadge label={point.label} />
              <span className="point-text">{point.text}</span>
            </div>
          )}

          <div className="point-meta">
            <span>{point.type}</span>
            {point.source === 'user' && !point.quote && <span>Added by you</span>}
            {point.source === 'user' && point.quote && <span>Edited by you</span>}
            {point.source === 'keyword' && <span>Keyword match</span>}
            {point.needsReview && <span className="privacy-warning">Needs review</span>}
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
          <label htmlFor={`label-${point.id}`} className="sr-only">
            Label for {point.text}
          </label>
          <select
            id={`label-${point.id}`}
            className="label-select"
            value={point.label}
            onChange={(e) => onChangeLabel(point.id, e.target.value)}
          >
            <option value="Confirmed">Confirmed</option>
            <option value="Unclear">Unclear</option>
            <option value="Missing">Missing</option>
          </select>
          {!editing && (
            <button type="button" className="btn btn-small" onClick={startEdit}>
              Edit
            </button>
          )}
          <button
            type="button"
            className="btn btn-small btn-danger-text"
            onClick={() => onDelete(point.id)}
          >
            {point.label === 'Missing' ? 'Remove' : 'Delete'}
          </button>
        </div>
      </div>
    </div>
  );
}
