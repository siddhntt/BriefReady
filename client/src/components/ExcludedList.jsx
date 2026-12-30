// Collapsible list of clearly refused features with clickable quotes and Restore as Unclear.
export default function ExcludedList({ excluded, activeQuotes, onSelectQuote, onRestore }) {
  if (!excluded || excluded.length === 0) return null;

  return (
    <details className="collapsible-section" aria-label="Excluded items">
      <summary className="collapsible-summary">
        <span className="collapsible-title">Excluded</span>
        <span className="section-count">{excluded.length}</span>
        <span className="collapsible-hint">Clearly refused by the client</span>
      </summary>

      <div className="collapsible-body">
        <div className="point-list">
          {excluded.map((item) => {
            const isActive =
              item.quote && Array.isArray(activeQuotes) && activeQuotes.includes(item.quote);
            return (
              <div key={item.id} className="point-row">
                <div className="point-main">
                  <div className="point-text-col">
                    <div className="point-title-line">
                      <span className="status-marker status-excluded" aria-hidden="true">
                        ×
                      </span>
                      <span className="sr-only">Excluded: </span>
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
      </div>
    </details>
  );
}
