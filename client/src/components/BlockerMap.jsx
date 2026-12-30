// Interactive Blocker Map showing ready work and which questions block each task.
import { useState } from 'react';
import AddItemForm from './AddItemForm.jsx';

function capitalizeFirst(str) {
  const value = (str || '').trim();
  if (!value) return '';
  return value.charAt(0).toUpperCase() + value.slice(1);
}

export default function BlockerMap({
  questions,
  work,
  onSetWorkLinks,
  onAddLink,
  onRemoveLink,
  onAddPoint,
  onPrevTab,
  onNextTab,
}) {
  const [editingWorkId, setEditingWorkId] = useState(null);
  const [draftQuestionIds, setDraftQuestionIds] = useState([]);
  const [frozenQuestions, setFrozenQuestions] = useState([]);
  const [addMode, setAddMode] = useState(null); // 'task' | 'question' | null

  const workList = work || [];
  const questionList = questions || [];
  const readyWork = workList.filter((w) => w.canStart);

  const qNumberById = new Map();
  questionList.forEach((q, idx) => {
    qNumberById.set(q.id, idx + 1);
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
    setFrozenQuestions(questionList.map((q, idx) => ({ id: q.id, text: q.text, num: idx + 1 })));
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

  return (
    <div className="tab-panel">
      <div className="panel-guide">
        <strong>Step 3 — See what is blocked:</strong> Green tasks can start today. Click{' '}
        <strong>Change</strong> on any task to link or unlink blocking questions.
      </div>

      <div className="ready-banner" aria-label="Work that can start now">
        <span className="ready-banner-title">Can start right now ({readyWork.length})</span>
        {readyWork.length === 0 ? (
          <span className="point-reason">Nothing unlocked until a blocker is cleared.</span>
        ) : (
          <div className="chip-wrap">
            {readyWork.map((w) => (
              <span key={w.id} className="work-chip">
                {capitalizeFirst(w.title)}
              </span>
            ))}
          </div>
        )}
      </div>

      <div className="section-heading-row">
        <div>
          <h3 className="section-heading">Tasks &amp; blocking questions</h3>
          <p className="section-subhint">
            Adjusting links automatically re-orders your client questions.
          </p>
        </div>
        <span className="section-count">{workList.length}</span>
      </div>

      {workList.length === 0 ? (
        <p className="empty-state">No tasks yet. Add one below if needed.</p>
      ) : (
        <div className="task-blocker-table" role="table" aria-label="Tasks and waiting questions">
          <div className="task-blocker-header" role="row">
            <span role="columnheader">Task / Deliverable</span>
            <span role="columnheader">Waiting on client answer</span>
            <span role="columnheader">Link</span>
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
                      waitingQuestions.map((q) => (
                        <div key={q.id} className="task-wait-item">
                          <span className="task-wait-num">#{qNumberById.get(q.id)}</span>
                          <span>{q.text}</span>
                        </div>
                      ))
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
                      Which question(s) block <strong>{displayTitle}</strong>?
                    </p>
                    <ul className="task-checkbox-list">
                      {frozenQuestions.map((q) => (
                        <li key={q.id} className="task-checkbox-item">
                          <label>
                            <input
                              type="checkbox"
                              checked={draftQuestionIds.includes(q.id)}
                              onChange={() => toggleDraftQuestion(q.id)}
                            />
                            <span>
                              <strong>#{q.num}.</strong> {q.text}
                            </span>
                          </label>
                        </li>
                      ))}
                    </ul>
                    <div className="task-editor-footer">
                      <span className="point-reason">Question order updates on Save.</span>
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
      )}

      {onAddPoint && (
        <div className="inline-add-slot">
          {addMode ? (
            <AddItemForm
              key={`bm-${addMode}`}
              mode={addMode}
              idPrefix={`bm-${addMode}`}
              onAdd={onAddPoint}
              onCancel={() => setAddMode(null)}
            />
          ) : (
            <>
              <button
                type="button"
                className="btn btn-small"
                onClick={() => {
                  closeEditor();
                  setAddMode('task');
                }}
              >
                + Add a task
              </button>
              <button
                type="button"
                className="btn btn-small"
                onClick={() => {
                  closeEditor();
                  setAddMode('question');
                }}
              >
                + Add a question
              </button>
            </>
          )}
        </div>
      )}

      <details className="ordering-details">
        <summary>How question priority is calculated</summary>
        <p>
          Questions blocking the most tasks appear first. Ties break by deadline &rarr; scope &rarr;
          design &rarr; other, with client-message items before missing fields.
        </p>
      </details>

      {(onPrevTab || onNextTab) && (
        <div className="panel-next-bar">
          {onPrevTab ? (
            <button type="button" className="btn btn-small" onClick={onPrevTab}>
              &larr; Back to Questions
            </button>
          ) : (
            <span />
          )}
          {onNextTab && (
            <button type="button" className="btn btn-primary btn-small" onClick={onNextTab}>
              Next: Open checklist &rarr;
            </button>
          )}
        </div>
      )}
    </div>
  );
}
