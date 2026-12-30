// Tickable action checklist with visual progress bar separating ready vs. waiting work.
export default function Checklist({ checklist, checkedIds, onToggle, onPrevTab }) {
  const items = checklist || [];
  const ready = items.filter((item) => item.group === 'ready');
  const waiting = items.filter((item) => item.group === 'waiting');
  const doneCount = items.filter((item) => checkedIds[item.id]).length;
  const pct = items.length > 0 ? Math.round((doneCount / items.length) * 100) : 0;

  function renderGroup(title, subhint, groupItems, emptyText) {
    return (
      <section className="checklist-group" aria-label={title}>
        <div className="section-heading-row">
          <div>
            <h3 className="section-heading">{title}</h3>
            <p className="section-subhint">{subhint}</p>
          </div>
          <span className="section-count">{groupItems.length}</span>
        </div>
        {groupItems.length === 0 ? (
          <p className="empty-state">{emptyText}</p>
        ) : (
          <ul className="checklist-items">
            {groupItems.map((item) => {
              const isDone = Boolean(checkedIds[item.id]);
              return (
                <li key={item.id} className={`checklist-item${isDone ? ' done' : ''}`}>
                  <label>
                    <input type="checkbox" checked={isDone} onChange={() => onToggle(item.id)} />
                    <div>
                      <span>{item.text}</span>
                      {item.blockedBy && item.blockedBy.length > 0 && (
                        <p className="point-reason">
                          <span className="meta-label">Waiting on:</span>{' '}
                          {item.blockedBy.join('; ')}
                        </p>
                      )}
                    </div>
                  </label>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    );
  }

  return (
    <div className="tab-panel">
      <div className="panel-guide">
        <strong>Step 4 — Start work &amp; track progress:</strong> Begin unblocked tasks now, or
        copy everything above to send to your client.
      </div>

      {items.length > 0 && (
        <div className="checklist-progress-row">
          <div className="checklist-progress-bar" aria-hidden="true">
            <div className="checklist-progress-fill" style={{ width: `${pct}%` }} />
          </div>
          <span className="checklist-progress-text" aria-live="polite">
            {doneCount} of {items.length} checked off
          </span>
        </div>
      )}
      {renderGroup(
        'Can start now',
        'No open questions are blocking these tasks.',
        ready,
        'No work items are ready to start yet.'
      )}
      {renderGroup(
        'Waiting for an answer',
        'Blocked until the client replies to the linked question(s).',
        waiting,
        'No work items are waiting on open questions.'
      )}

      {onPrevTab && (
        <div className="panel-next-bar">
          <button type="button" className="btn btn-small" onClick={onPrevTab}>
            &larr; Back to Blocker map
          </button>
        </div>
      )}
    </div>
  );
}
