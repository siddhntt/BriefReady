// Editable brief view grouping Confirmed, Unclear, Missing, Excluded, and Done-when lines.
import { useState } from 'react';
import PointRow from './PointRow.jsx';
import ExcludedList from './ExcludedList.jsx';

function BriefSection({
  title,
  hint,
  ariaLabel,
  items,
  emptyText,
  activeQuotes,
  onSelectQuote,
  onUpdateText,
  onChangeLabel,
  onDelete,
}) {
  return (
    <section className="section-block" aria-label={ariaLabel}>
      <div className="section-heading-row">
        <h3 className="section-heading">{title}</h3>
        <span className="section-count">{items.length}</span>
      </div>
      {hint && <p className="section-hint">{hint}</p>}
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
  onUpdateText,
  onChangeLabel,
  onDelete,
  onAddPoint,
  onRestoreExcluded,
}) {
  const [showAddForm, setShowAddForm] = useState(false);
  const [newText, setNewText] = useState('');
  const [newType, setNewType] = useState('feature');
  const [newLabel, setNewLabel] = useState('Unclear');

  const confirmed = points.filter((p) => p.label === 'Confirmed');
  const unclear = points.filter((p) => p.label === 'Unclear');
  const missing = points.filter((p) => p.label === 'Missing');

  const rowHandlers = { activeQuotes, onSelectQuote, onUpdateText, onChangeLabel, onDelete };

  function handleAdd(e) {
    e.preventDefault();
    const cleaned = newText.trim();
    if (!cleaned) return;
    onAddPoint({ text: cleaned, type: newType, label: newLabel });
    setNewText('');
    setShowAddForm(false);
  }

  return (
    <div className="tab-panel">
      <BriefSection
        title="Confirmed"
        hint="Clearly stated in the message and verified against exact quotes."
        ariaLabel="Confirmed points"
        items={confirmed}
        emptyText="No items are confirmed yet. To be confirmed items remain in Unclear or Missing."
        {...rowHandlers}
      />

      <BriefSection
        title="Unclear"
        hint="Hedged (maybe, later), vague (modern, ASAP), conditional, or flagged for review."
        ariaLabel="Unclear points"
        items={unclear}
        emptyText="No unclear points right now."
        {...rowHandlers}
      />

      <BriefSection
        title="Missing"
        hint="Standard website details not mentioned yet. Remove any field that does not apply."
        ariaLabel="Missing fields"
        items={missing}
        emptyText="All required Round 2 fields are covered or dismissed."
        {...rowHandlers}
      />

      <ExcludedList
        excluded={excluded}
        activeQuotes={activeQuotes}
        onSelectQuote={onSelectQuote}
        onRestore={onRestoreExcluded}
      />

      <section className="section-block" aria-label="Done when criteria">
        <div className="section-heading-row">
          <h3 className="section-heading">Done when</h3>
          <span className="section-count">{doneWhen.length}</span>
        </div>
        <p className="section-hint">
          Finish conditions built only from Confirmed items. Unknown details stay &ldquo;To be
          confirmed&rdquo;.
        </p>
        {doneWhen.length === 0 ? (
          <p className="empty-state">To be confirmed once deliverables are confirmed.</p>
        ) : (
          <ul className="done-when-list">
            {doneWhen.map((line, idx) => (
              <li key={idx}>{line}</li>
            ))}
          </ul>
        )}
      </section>

      <div className="add-point-toggle-area">
        {!showAddForm ? (
          <button type="button" className="btn btn-small" onClick={() => setShowAddForm(true)}>
            + Add a point
          </button>
        ) : (
          <form className="add-point-form" onSubmit={handleAdd} aria-label="Add a point manually">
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
    </div>
  );
}
