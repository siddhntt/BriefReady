// Editable brief view grouping Confirmed, Unclear, Missing, Excluded, and Done-when lines.
import { useState } from 'react';
import PointRow from './PointRow.jsx';
import ExcludedList from './ExcludedList.jsx';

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
  const [newText, setNewText] = useState('');
  const [newType, setNewType] = useState('feature');
  const [newLabel, setNewLabel] = useState('Unclear');

  const confirmed = points.filter((p) => p.label === 'Confirmed');
  const unclear = points.filter((p) => p.label === 'Unclear');
  const missing = points.filter((p) => p.label === 'Missing');

  function handleAdd(e) {
    e.preventDefault();
    const cleaned = newText.trim();
    if (!cleaned) return;
    onAddPoint({ text: cleaned, type: newType, label: newLabel });
    setNewText('');
  }

  return (
    <div className="tab-panel">
      <section className="section-block" aria-label="Confirmed points">
        <div className="section-heading-row">
          <h3 className="section-heading">Confirmed</h3>
          <span className="section-count">{confirmed.length}</span>
        </div>
        {confirmed.length === 0 ? (
          <p className="empty-state">
            No items are confirmed yet. To be confirmed items remain in Unclear or Missing.
          </p>
        ) : (
          <div className="point-list">
            {confirmed.map((p) => (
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

      <section className="section-block" aria-label="Unclear points">
        <div className="section-heading-row">
          <h3 className="section-heading">Unclear</h3>
          <span className="section-count">{unclear.length}</span>
        </div>
        {unclear.length === 0 ? (
          <p className="empty-state">No unclear points right now.</p>
        ) : (
          <div className="point-list">
            {unclear.map((p) => (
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

      <section className="section-block" aria-label="Missing fields">
        <div className="section-heading-row">
          <h3 className="section-heading">Missing</h3>
          <span className="section-count">{missing.length}</span>
        </div>
        {missing.length === 0 ? (
          <p className="empty-state">All required Round 2 fields are covered or dismissed.</p>
        ) : (
          <div className="point-list">
            {missing.map((p) => (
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

      <form className="add-point-form" onSubmit={handleAdd} aria-label="Add a point manually">
        <span className="input-label">Add a point</span>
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
          <button type="submit" className="btn btn-primary btn-small" disabled={!newText.trim()}>
            Add
          </button>
        </div>
      </form>
    </div>
  );
}
