// Tickable checklist separating work that can start now from work waiting on answers.
export default function Checklist({ checklist, checkedIds, onToggle }) {
  const items = checklist || [];
  const ready = items.filter((item) => item.group === 'ready');
  const waiting = items.filter((item) => item.group === 'waiting');
  const doneCount = items.filter((item) => checkedIds[item.id]).length;

  function renderGroup(title, hint, groupItems, emptyText) {
    return (
      <section className="checklist-group" aria-label={title}>
        <div className="section-heading-row">
          <h3 className="section-heading">{title}</h3>
          <span className="section-count">{groupItems.length}</span>
        </div>
        <p className="section-hint">{hint}</p>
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
                        <p className="point-reason">Waiting on: {item.blockedBy.join('; ')}</p>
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
      {items.length > 0 && (
        <p className="checklist-progress" aria-live="polite">
          {doneCount} of {items.length} checked off
        </p>
      )}
      {renderGroup(
        'Can start now',
        'No open question blocks these items, so you can begin them immediately.',
        ready,
        'No work items are ready to start yet.'
      )}
      {renderGroup(
        'Waiting for an answer',
        'Hold these until the client replies to the linked question(s).',
        waiting,
        'No work items are waiting on open questions.'
      )}
    </div>
  );
}
