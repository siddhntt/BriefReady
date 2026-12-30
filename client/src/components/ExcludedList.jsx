// Lists clearly refused features with clickable quotes and Restore as Unclear.
export default function ExcludedList({ excluded, activeQuotes, onSelectQuote, onRestore }) {
  if (!excluded || excluded.length === 0) return null;

  return (
    <section className="brief-card brief-card-excluded" aria-label="Excluded items">
      <div className="section-heading-row">
        <div>
          <h3 className="section-heading">Excluded by client</h3>
          <p className="section-subhint">
            Explicitly refused — kept out of scope unless you restore an item.
          </p>
        </div>
        <span className="section-count-badge">{excluded.length}</span>
      </div>

      <div className="point-list">
        {excluded.map((item) => {
          const isActive =
            item.quote && Array.isArray(activeQuotes) && activeQuotes.includes(item.quote);
          return (
            <div key={item.id} className="point-row">
              <div className="point-main">
                <div className="point-text-col">
                  <div className="point-title-line">
                    <span className="status-label status-excluded">
                      <span aria-hidden="true">×</span>
                      <span>Excluded</span>
                    </span>
                    <span className="point-text">{item.text}</span>
                  </div>
                  {item.quote && (
                    <div className="point-meta">
                      <span className="meta-label">Client wrote:</span>
                      <button
                        type="button"
                        className={`quote-btn${isActive ? ' active' : ''}`}
                        onClick={() => onSelectQuote([item.quote])}
                      >
                        &ldquo;{item.quote}&rdquo;
                      </button>
                    </div>
                  )}
                  {item.reason && (
                    <p className="point-reason">
                      <span className="meta-label">Reason:</span> {item.reason}
                    </p>
                  )}
                </div>
                <div className="point-controls">
                  <button
                    type="button"
                    className="btn btn-small"
                    onClick={() => onRestore(item.id)}
                  >
                    Restore as Unclear
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
