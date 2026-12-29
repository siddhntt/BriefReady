// Lists clearly refused features with clickable quotes and a button to restore as Unclear.
export default function ExcludedList({ excluded, activeQuotes, onSelectQuote, onRestore }) {
  if (!excluded || excluded.length === 0) return null;

  return (
    <section className="section-block" aria-label="Excluded items">
      <div className="section-heading-row">
        <h3 className="section-heading">Excluded</h3>
        <span className="section-count">{excluded.length}</span>
      </div>
      <p className="section-hint">
        Clearly refused by the client (for example, &ldquo;no blog needed&rdquo; or &ldquo;nahi
        chahiye&rdquo;). Restore any item if it was read wrong.
      </p>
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
                    <div>
                      <button
                        type="button"
                        className={`quote-btn${isActive ? ' active' : ''}`}
                        onClick={() => onSelectQuote([item.quote])}
                      >
                        &ldquo;{item.quote}&rdquo;
                      </button>
                    </div>
                  )}
                  {item.reason && <p className="point-reason">{item.reason}</p>}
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
