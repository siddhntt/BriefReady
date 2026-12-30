// Step 3 side-by-side blocker map: Q-numbered questions (left) and compact task table (right).
// Editing a task freezes question order in a local draft and saves once on Done so rows never jump.
import { useState } from 'react';
import AddItemForm from './AddItemForm.jsx';

function formatTaskCount(count) {
  if (count === 0) return '0 tasks waiting';
  return `${count} ${count === 1 ? 'task' : 'tasks'} waiting`;
}

function capitalizeFirst(str) {
  const value = (str || '').trim();
  if (!value) return '';
  return value.charAt(0).toUpperCase() + value.slice(1);
}

export default function QuestionsBlockersPanel({
  questions,
  work,
  onSetWorkLinks,
  onAddLink,
  onRemoveLink,
  onAddPoint,
}) {
  const [editingWorkId, setEditingWorkId] = useState(null);
  const [draftQuestionIds, setDraftQuestionIds] = useState([]);
  const [frozenQuestions, setFrozenQuestions] = useState([]);
  const [addMode, setAddMode] = useState(null); // 'task' | 'question' | null
  const [highlightedQId, setHighlightedQId] = useState(null);

  const workList = work || [];
  const questionList = questions || [];

  const qCodeById = new Map();
  questionList.forEach((q, idx) => {
    qCodeById.set(q.id, `Q${idx + 1}`);
  });

  const blockersByWork = new Map();
  for (const q of questionList) {
    for (const workId of q.blocks || []) {
      if (!blockersByWork.has(workId)) blockersByWork.set(workId, []);
      blockersByWork.get(workId).push(q);
    }
  }

  function openEditor(taskId) {
    const currentlyLinked = questionList
      .filter((q) => (q.blocks || []).includes(taskId))
      .map((q) => q.id);
    setEditingWorkId(taskId);
    setDraftQuestionIds(currentlyLinked);
    // Freeze question snapshot + labels while checkboxes are open so nothing re-orders mid-edit.
    setFrozenQuestions(
      questionList.map((q, idx) => ({ id: q.id, text: q.text, code: `Q${idx + 1}` }))
    );
    setAddMode(null);
  }

  function closeEditor() {
    setEditingWorkId(null);
    setDraftQuestionIds([]);
    setFrozenQuestions([]);
  }

  function toggleDraftQuestion(questionId) {
    setDraftQuestionIds((prev) =>
      prev.includes(questionId) ? prev.filter((id) => id !== questionId) : [...prev, questionId]
    );
  }

  function saveEditor(taskId) {
    if (onSetWorkLinks) {
      onSetWorkLinks(taskId, draftQuestionIds);
    } else {
      const prevSet = new Set(
        questionList.filter((q) => (q.blocks || []).includes(taskId)).map((q) => q.id)
      );
      const nextSet = new Set(draftQuestionIds);
      for (const qId of nextSet) {
        if (!prevSet.has(qId) && onAddLink) onAddLink(qId, taskId);
      }
      for (const qId of prevSet) {
        if (!nextSet.has(qId) && onRemoveLink) onRemoveLink(qId, taskId);
      }
    }
    closeEditor();
  }

  function openAddForm(mode) {
    closeEditor();
    setAddMode(mode);
  }

  function jumpToQuestion(questionId) {
    setHighlightedQId(questionId);
    const el = document.getElementById(`question-row-${questionId}`);
    if (el && typeof el.scrollIntoView === 'function') {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }

  return (
    <div className="blocker-split-grid">
      <section className="tab-panel" aria-label="Questions to ask in order">
        <div className="section-heading-row">
          <h3 className="section-heading">Questions to ask (in order)</h3>
          <span className="section-count">{questionList.length}</span>
        </div>
        <p className="section-hint">Ask Q1 first — it holds up the most tasks.</p>

        {questionList.length === 0 ? (
          <p className="empty-state">No open questions right now.</p>
        ) : (
          <ol className="question-list">
            {questionList.map((q) => {
              const code = qCodeById.get(q.id);
              const count = (q.blocks || []).length;
              const isHighlighted = highlightedQId === q.id;
              return (
                <li
                  key={q.id}
                  id={`question-row-${q.id}`}
                  className={`question-row${isHighlighted ? ' is-highlighted' : ''}`}
                >
                  <span className="q-num-badge">{code}</span>
                  <div className="question-body">
                    <span className="question-text">{q.text}</span>
                    <span className="question-meta">
                      {count > 0 ? (
                        <strong>{formatTaskCount(count)}</strong>
                      ) : (
                        formatTaskCount(count)
                      )}
                    </span>
                  </div>
                </li>
              );
            })}
          </ol>
        )}

        {onAddPoint && (
          <div className="inline-add-slot">
            {addMode === 'question' ? (
              <AddItemForm
                key="step3-question"
                mode="question"
                idPrefix="step3-question"
                onAdd={onAddPoint}
                onCancel={() => setAddMode(null)}
              />
            ) : (
              <button
                type="button"
                className="btn btn-small"
                onClick={() => openAddForm('question')}
              >
                + Add a question
              </button>
            )}
          </div>
        )}

        <details className="ordering-details">
          <summary>How is this ordered?</summary>
          <p>
            Questions are ranked by how many tasks wait on them. On a tie: Date &rarr; Feature
            &rarr; Design &rarr; Content (text/photos), with items from the client&rsquo;s message
            before missing fields. Changes update immediately without calling the AI again.
          </p>
        </details>
      </section>

      <section className="tab-panel" aria-label="Your work and what each task waits on">
        <div className="section-heading-row">
          <h3 className="section-heading">Your work</h3>
          <span className="section-count">{workList.length}</span>
        </div>
        <p className="section-hint">
          Each tag links to a question on the left. Click Change to adjust what a task waits on.
        </p>

        {workList.length === 0 ? (
          <p className="empty-state">No tasks yet. Add one below if needed.</p>
        ) : (
          <>
            {questionList.length === 0 && (
              <p className="empty-state">
                Nothing is waiting on a reply — every task is ready to start.
              </p>
            )}

            <div
              className="task-blocker-table"
              role="table"
              aria-label="Tasks and waiting questions"
            >
              <div className="task-blocker-header" role="row">
                <span role="columnheader">Task</span>
                <span role="columnheader">Waiting on</span>
                <span role="columnheader" className="sr-only">
                  Action
                </span>
              </div>

              {workList.map((task) => {
                const displayTitle = capitalizeFirst(task.title);
                const waitingQuestions = blockersByWork.get(task.id) || [];
                const isEditing = editingWorkId === task.id;
                const isReady = task.canStart && waitingQuestions.length === 0;

                return (
                  <div key={task.id} className="task-blocker-item">
                    <div className="task-blocker-row" role="row">
                      <div className="task-name-cell" role="cell">
                        <span className="task-name">{displayTitle}</span>
                      </div>

                      <div className="task-wait-cell" role="cell">
                        {isReady ? (
                          <span className="status-label status-confirmed">
                            <span aria-hidden="true">●</span>
                            <span>Ready now</span>
                          </span>
                        ) : waitingQuestions.length === 0 ? (
                          <span className="task-wait-muted">Needs a confirmed page first</span>
                        ) : (
                          <div className="q-chip-row">
                            {waitingQuestions.map((q) => {
                              const code = qCodeById.get(q.id);
                              return (
                                <button
                                  key={q.id}
                                  type="button"
                                  className="q-chip"
                                  title={q.text}
                                  aria-label={`${code}: ${q.text}`}
                                  onClick={() => jumpToQuestion(q.id)}
                                >
                                  {code}
                                </button>
                              );
                            })}
                          </div>
                        )}
                      </div>

                      <div className="task-action-cell" role="cell">
                        {questionList.length > 0 && (
                          <button
                            type="button"
                            className="btn btn-small"
                            aria-expanded={isEditing}
                            aria-label={
                              isEditing
                                ? `Close waiting questions for ${displayTitle}`
                                : `Change waiting questions for ${displayTitle}`
                            }
                            onClick={() => (isEditing ? closeEditor() : openEditor(task.id))}
                          >
                            {isEditing ? 'Close' : 'Change'}
                          </button>
                        )}
                      </div>
                    </div>

                    {isEditing && frozenQuestions.length > 0 && (
                      <div className="task-editor">
                        <p className="task-editor-prompt">
                          Which question(s) must the client answer before starting{' '}
                          <strong>{displayTitle}</strong>?
                        </p>
                        <ul className="task-checkbox-list">
                          {frozenQuestions.map((q) => {
                            const isLinked = draftQuestionIds.includes(q.id);
                            return (
                              <li key={q.id} className="task-checkbox-item">
                                <label>
                                  <input
                                    type="checkbox"
                                    checked={isLinked}
                                    onChange={() => toggleDraftQuestion(q.id)}
                                  />
                                  <span>
                                    <strong>{q.code}.</strong> {q.text}
                                  </span>
                                </label>
                              </li>
                            );
                          })}
                        </ul>
                        <div className="task-editor-footer">
                          <span className="point-reason">Order updates after you click Save.</span>
                          <div className="copy-actions">
                            <button type="button" className="btn btn-small" onClick={closeEditor}>
                              Cancel
                            </button>
                            <button
                              type="button"
                              className="btn btn-small btn-primary"
                              onClick={() => saveEditor(task.id)}
                            >
                              Save
                            </button>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </>
        )}

        {onAddPoint && (
          <div className="inline-add-slot">
            {addMode === 'task' ? (
              <AddItemForm
                key="step3-task"
                mode="task"
                idPrefix="step3-task"
                onAdd={onAddPoint}
                onCancel={() => setAddMode(null)}
              />
            ) : (
              <button type="button" className="btn btn-small" onClick={() => openAddForm('task')}>
                + Add a task
              </button>
            )}
          </div>
        )}
      </section>
    </div>
  );
}
