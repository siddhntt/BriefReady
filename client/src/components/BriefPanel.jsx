// Minimal editable brief view: Confirmed, Unclear, Missing open; Excluded and Done when collapsed.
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
  onUpdatePoint,
  onUpdateText,
  onChangeLabel,
  onDelete,
}) {
  return (
    <section className="section-block" aria-label={ariaLabel}>
      <div className="section-heading-row">
        <div className="section-title-group">
          <h3 className="section-heading">{title}</h3>
          {hint && <span className="section-inline-hint">{hint}</span>}
        </div>
        <span className="section-count">{items.length}</span>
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
  onRestoreExcluded,
}) {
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

  return (
    <div className="tab-panel">
      <BriefSection
        title="Confirmed"
        hint="Verified by exact quote"
        ariaLabel="Confirmed points"
        items={confirmed}
        emptyText="No items confirmed yet."
        {...rowHandlers}
      />

      <BriefSection
        title="Unclear"
        hint="Needs client reply"
        ariaLabel="Unclear points"
        items={unclear}
        emptyText="No unclear points."
        {...rowHandlers}
      />

      <BriefSection
        title="Missing"
        hint="Not mentioned yet"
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

      <details className="collapsible-section" aria-label="Done when criteria">
        <summary className="collapsible-summary">
          <span className="collapsible-title">Done when</span>
          <span className="section-count">{doneWhen.length}</span>
          <span className="collapsible-hint">When is each item finished?</span>
        </summary>
        <div className="collapsible-body">
          {doneWhen.length === 0 ? (
            <p className="empty-state">To be confirmed once deliverables are confirmed.</p>
          ) : (
            <ul className="done-when-list">
              {doneWhen.map((line, idx) => (
                <li key={idx}>{line}</li>
              ))}
            </ul>
          )}
        </div>
      </details>
    </div>
  );
}
