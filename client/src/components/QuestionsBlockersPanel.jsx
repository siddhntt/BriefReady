// Combined ordered client questions and editable blocker map in one clutter-free view.
import { useState } from 'react';

export default function QuestionsBlockersPanel({ questions, work, onAddLink, onRemoveLink }) {
  const [editingLinks, setEditingLinks] = useState(false);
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
      <section className="section-block" aria-label="Work that can start now">
        <div className="section-heading-row">
          <h3 className="section-heading">Can start now</h3>
          <span className="section-count">{canStartItems.length}</span>
        </div>
        <p className="section-hint">
          No open question is blocking these items, so work can begin right away.
        </p>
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

      <section className="section-block" aria-label="Ordered questions and blocker links">
        <div className="section-heading-row">
          <h3 className="section-heading">Questions in priority order</h3>
          <div className="copy-actions">
            <span className="section-count">{questions.length}</span>
            {questions.length > 0 && (
              <button
                type="button"
                className="btn btn-small"
                aria-pressed={editingLinks}
                onClick={() => setEditingLinks((prev) => !prev)}
              >
                {editingLinks ? 'Done editing links' : 'Edit blocker links'}
              </button>
            )}
          </div>
        </div>
        <p className="section-hint">
          The blocker map links each question to the work waiting on it, so the question holding up
          the most work moves to #1 (on a tie: deadline &rarr; scope &rarr; design &rarr; other).
        </p>
        {editingLinks && (
          <p className="edit-links-hint">
            Add or remove waiting work below — question order updates automatically without calling
            the AI again.
          </p>
        )}

        {questions.length === 0 ? (
          <p className="empty-state">No open questions right now.</p>
        ) : (
          <ol className="question-list">
            {questions.map((q, idx) => {
              const blockedIds = q.blocks || [];
              const availableWork = (work || []).filter((w) => !blockedIds.includes(w.id));
              const selectedId =
                selectedWorkByQuestion[q.id] || (availableWork[0] ? availableWork[0].id : '');

              return (
                <li key={q.id} className="question-row">
                  <span className="question-num">{idx + 1}.</span>
                  <div className="question-body">
                    <span className="question-text">{q.text}</span>
                    <span className="question-meta">
                      <strong>
                        {blockedIds.length === 0
                          ? 'Blocks nothing yet'
                          : `Blocks ${blockedIds.length} ${blockedIds.length === 1 ? 'item' : 'items'}`}
                      </strong>
                      {!editingLinks &&
                        blockedIds.length > 0 &&
                        ` (${blockedIds.map((id) => workById.get(id)?.title || id).join(', ')})`}
                      {` · Category: ${q.category}`}
                    </span>

                    {editingLinks && (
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
                    )}
                  </div>
                </li>
              );
            })}
          </ol>
        )}
      </section>
    </div>
  );
}
