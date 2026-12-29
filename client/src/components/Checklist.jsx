// Tickable checklist separating work that can start now from work waiting on answers.
export default function Checklist({ checklist, checkedIds, onToggle }) {
  const ready = (checklist || []).filter((item) => item.group === 'ready');
  const waiting = (checklist || []).filter((item) => item.group === 'waiting');

  function renderGroup(title, items, emptyText) {
    return (
      <section className="checklist-group" aria-label={title}>
        <div className="section-heading-row">
          <h3 className="section-heading">{title}</h3>
          <span className="section-count">{items.length}</span>
        </div>
        {items.length === 0 ? (
          <p className="empty-state">{emptyText}</p>
        ) : (
          <ul className="checklist-items">
            {items.map((item) => {
              const isDone = Boolean(checkedIds[item.id]);
              return (
                <li key={item.id} className={`checklist-item${isDone ? ' done' : ''}`}>
                  <label>
                    <input
                      type="checkbox"
                      checked={isDone}
                      onChange={() => onToggle(item.id)}
                    />
                    <div>
                      <span>{item.text}</span>
                      {item.blockedBy && item.blockedBy.length > 0 && (
                        <p className="point-reason">
                          Waiting on: {item.blockedBy.join('; ')}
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
      {renderGroup('Can start now', ready, 'No work items are ready to start yet.')}
      {renderGroup(
        'Waiting for an answer',
        waiting,
        'No work items are waiting on open questions.'
      )}
    </div>
  );
}
