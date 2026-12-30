// Editable brief view grouping Confirmed, Unclear, Missing, Excluded, and Done-when into distinct cards.
import { useState } from 'react';
import PointRow from './PointRow.jsx';
import ExcludedList from './ExcludedList.jsx';
import { splitDoneWhenSegments } from '../lib/pointHelpers.js';

function BriefSection({
  title,
  subhint,
  tone,
  ariaLabel,
  items,
  emptyText,
  activeQuotes,
  onSelectQuote,
  onUpdatePoint,
  onUpdateText,
  onChangeLabel,
  onDelete,
}) {
  return (
    <section className={`brief-card brief-card-${tone}`} aria-label={ariaLabel}>
      <div className="section-heading-row">
        <div>
          <h3 className="section-heading">{title}</h3>
          {subhint && <p className="section-subhint">{subhint}</p>}
        </div>
        <span className="section-count-badge">{items.length}</span>
      </div>
      {items.length === 0 ? (
        <p className="empty-state">{emptyText}</p>
      ) : (
        <div className="point-list">
          {items.map((p) => (
            <PointRow
              key={p.id}
              point={p}
              activeQuotes={activeQuotes}
              onSelectQuote={onSelectQuote}
              onUpdatePoint={onUpdatePoint}
              onUpdateText={onUpdateText}
              onChangeLabel={onChangeLabel}
              onDelete={onDelete}
            />
          ))}
        </div>
      )}
    </section>
  );
}

export default function BriefPanel({
  points,
  excluded,
  doneWhen,
  activeQuotes,
  onSelectQuote,
  onUpdatePoint,
  onUpdateText,
  onChangeLabel,
  onDelete,
  onAddPoint,
  onRestoreExcluded,
  onNextTab,
}) {
  const [showAddForm, setShowAddForm] = useState(false);
  const [newText, setNewText] = useState('');
  const [newType, setNewType] = useState('feature');
  const [newLabel, setNewLabel] = useState('Unclear');

  const confirmed = points.filter((p) => p.label === 'Confirmed');
  const unclear = points.filter((p) => p.label === 'Unclear');
  const missing = points.filter((p) => p.label === 'Missing');

  const rowHandlers = {
    activeQuotes,
    onSelectQuote,
    onUpdatePoint,
    onUpdateText,
    onChangeLabel,
    onDelete,
  };

  function handleAdd(e) {
    e.preventDefault();
    const cleaned = newText.trim();
    if (!cleaned || !onAddPoint) return;
    onAddPoint({ text: cleaned, type: newType, label: newLabel });
    setNewText('');
    setShowAddForm(false);
  }

  return (
    <div className="brief-stack">
      <div className="panel-guide">
        <strong>Step 1 — Verify the extracted brief:</strong> Check each item against the
        client&rsquo;s original message on the left. Fix any label, edit wording, or add missing
        points below.
      </div>

      <BriefSection
        title="Confirmed requirements"
        subhint="Matched directly to the client's words — safe to include in scope."
        tone="confirmed"
        ariaLabel="Confirmed points"
        items={confirmed}
        emptyText="No items confirmed yet."
        {...rowHandlers}
      />

      <BriefSection
        title="Unclear / Needs clarification"
        subhint="Vague words, maybe/later phrasing, or conditions — confirm before quoting."
        tone="unclear"
        ariaLabel="Unclear points"
        items={unclear}
        emptyText="No unclear points."
        {...rowHandlers}
      />

      <BriefSection
        title="Missing details"
        subhint="Not mentioned in the message — turned into questions for the client."
        tone="missing"
        ariaLabel="Missing fields"
        items={missing}
        emptyText="All required Round 2 fields are covered."
        {...rowHandlers}
      />

      <ExcludedList
        excluded={excluded}
        activeQuotes={activeQuotes}
        onSelectQuote={onSelectQuote}
        onRestore={onRestoreExcluded}
      />

      <section className="brief-card brief-card-neutral" aria-label="Done when criteria">
        <div className="section-heading-row">
          <div>
            <h3 className="section-heading">Finish criteria (&ldquo;Done when&rdquo;)</h3>
            <p className="section-subhint">
              Generated only from Confirmed items — unconfirmed details stay marked until answered.
            </p>
          </div>
          <span className="section-count-badge">{doneWhen.length}</span>
        </div>
        {doneWhen.length === 0 ? (
          <p className="empty-state">To be confirmed once deliverables are confirmed.</p>
        ) : (
          <ul className="done-when-list">
            {doneWhen.map((line, idx) => (
              <li key={idx}>
                {splitDoneWhenSegments(line).map((seg, segIdx) =>
                  seg.isTbc ? (
                    <span key={segIdx} className="tbc-pill">
                      {seg.text}
                    </span>
                  ) : (
                    <span key={segIdx}>{seg.text}</span>
                  )
                )}
              </li>
            ))}
          </ul>
        )}
      </section>

      <div className="brief-footer-actions">
        {onAddPoint && (
          <div className="brief-add-wrap">
            {!showAddForm ? (
              <button type="button" className="btn btn-small" onClick={() => setShowAddForm(true)}>
                + Add a point
              </button>
            ) : (
              <form
                className="add-point-form brief-card"
                onSubmit={handleAdd}
                aria-label="Add a point manually"
              >
                <div className="section-heading-row">
                  <span className="input-label">Add a point</span>
                  <button
                    type="button"
                    className="link-btn"
                    onClick={() => {
                      setShowAddForm(false);
                      setNewText('');
                    }}
                  >
                    Cancel
                  </button>
                </div>
                <div className="add-point-fields">
                  <label htmlFor="new-point-text" className="sr-only">
                    New point text
                  </label>
                  <input
                    id="new-point-text"
                    type="text"
                    value={newText}
                    onChange={(e) => setNewText(e.target.value)}
                    placeholder="e.g. Client wants PDF menu download"
                    maxLength={300}
                    autoFocus
                  />
                  <label htmlFor="new-point-type" className="sr-only">
                    Point type
                  </label>
                  <select
                    id="new-point-type"
                    value={newType}
                    onChange={(e) => setNewType(e.target.value)}
                  >
                    <option value="deliverable">Deliverable</option>
                    <option value="feature">Feature</option>
                    <option value="constraint">Constraint</option>
                    <option value="date">Date</option>
                    <option value="responsibility">Responsibility</option>
                  </select>
                  <label htmlFor="new-point-label" className="sr-only">
                    Point label
                  </label>
                  <select
                    id="new-point-label"
                    value={newLabel}
                    onChange={(e) => setNewLabel(e.target.value)}
                  >
                    <option value="Unclear">Unclear</option>
                    <option value="Confirmed">Confirmed</option>
                    <option value="Missing">Missing</option>
                  </select>
                  <button
                    type="submit"
                    className="btn btn-primary btn-small"
                    disabled={!newText.trim()}
                  >
                    Add
                  </button>
                </div>
              </form>
            )}
          </div>
        )}

        {onNextTab && !showAddForm && (
          <button type="button" className="btn btn-primary btn-small" onClick={onNextTab}>
            Next: See questions to ask &rarr;
          </button>
        )}
      </div>
    </div>
  );
}
