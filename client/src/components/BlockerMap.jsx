// Two-column blocker map linking questions to waiting work items with editable links.
import { useState } from 'react';

export default function BlockerMap({ questions, work, onAddLink, onRemoveLink }) {
  const [selectedWorkByQuestion, setSelectedWorkByQuestion] = useState({});
  const workById = new Map((work || []).map((w) => [w.id, w]));
  const canStartItems = (work || []).filter((w) => w.canStart);

  function handleAdd(questionId, availableWork) {
    const chosen = selectedWorkByQuestion[questionId] || availableWork[0]?.id;
    if (!chosen) return;
    onAddLink(questionId, chosen);
    setSelectedWorkByQuestion((prev) => ({ ...prev, [questionId]: '' }));
  }

  return (
    <div className="tab-panel">
      <div className="section-heading-row">
        <h3 className="section-heading">Blocker map</h3>
        <span className="section-count">Question order updates when links change</span>
      </div>

      {questions.length === 0 ? (
        <p className="empty-state">No blocking questions right now.</p>
      ) : (
        <div className="blocker-table">
          <div className="blocker-header" aria-hidden="true">
            <span>Question</span>
            <span className="col-waiting">Waiting work</span>
          </div>
          {questions.map((q) => {
            const blockedIds = q.blocks || [];
            const availableWork = (work || []).filter((w) => !blockedIds.includes(w.id));
            const selectedId =
              selectedWorkByQuestion[q.id] || (availableWork[0] ? availableWork[0].id : '');

            return (
              <div key={q.id} className="blocker-row">
                <div>
                  <p className="question-text">{q.text}</p>
                  <span className="question-meta">Category: {q.category}</span>
                </div>
                <div className="blocker-work-items">
                  {blockedIds.length === 0 ? (
                    <span className="point-reason">No work blocked by this question.</span>
                  ) : (
                    blockedIds.map((workId) => {
                      const title = workById.get(workId)?.title || workId;
                      return (
                        <div key={workId} className="blocker-chip">
                          <span>{title}</span>
                          <button
                            type="button"
                            className="btn btn-small"
                            onClick={() => onRemoveLink(q.id, workId)}
                            aria-label={`Remove link from question to ${title}`}
                          >
                            Remove
                          </button>
                        </div>
                      );
                    })
                  )}
                  {availableWork.length > 0 && (
                    <div className="add-link-row">
                      <label htmlFor={`link-select-${q.id}`} className="sr-only">
                        Add blocked work item for question
                      </label>
                      <select
                        id={`link-select-${q.id}`}
                        value={selectedId}
                        onChange={(e) =>
                          setSelectedWorkByQuestion((prev) => ({
                            ...prev,
                            [q.id]: e.target.value,
                          }))
                        }
                      >
                        {availableWork.map((w) => (
                          <option key={w.id} value={w.id}>
                            {w.title}
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        className="btn btn-small"
                        onClick={() => handleAdd(q.id, availableWork)}
                      >
                        Add link
                      </button>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      <section className="section-block" aria-label="Work that can start now">
        <div className="section-heading-row">
          <h3 className="section-heading">Can start now</h3>
          <span className="section-count">{canStartItems.length}</span>
        </div>
        {canStartItems.length === 0 ? (
          <p className="empty-state">
            Nothing can start yet until at least one blocker is cleared.
          </p>
        ) : (
          <ul className="can-start-list">
            {canStartItems.map((w) => (
              <li key={w.id}>{w.title}</li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
