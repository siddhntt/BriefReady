// Ordered client questions showing human-readable topic, blocked tasks, and next-step navigation.
import { useState } from 'react';
import AddItemForm from './AddItemForm.jsx';
import { formatQuestionCategory } from '../lib/pointHelpers.js';

function capitalizeFirst(str) {
  const value = (str || '').trim();
  if (!value) return '';
  return value.charAt(0).toUpperCase() + value.slice(1);
}

export default function QuestionList({ questions, work, onAddPoint, onPrevTab, onNextTab }) {
  const [showAdd, setShowAdd] = useState(false);
  const workById = new Map((work || []).map((w) => [w.id, capitalizeFirst(w.title)]));

  return (
    <div className="tab-panel">
      <div className="panel-guide">
        <strong>Step 2 — Ask the client in this order:</strong> Questions are ranked so #1 unblocks
        the most project work first.
      </div>

      <div className="section-heading-row">
        <div>
          <h3 className="section-heading">Ordered questions for the client</h3>
          <p className="section-subhint">
            Send these in WhatsApp or email using the Questions copy button above.
          </p>
        </div>
        <span className="section-count">{questions.length}</span>
      </div>

      {questions.length === 0 ? (
        <p className="empty-state">No open questions right now.</p>
      ) : (
        <ol className="question-list">
          {questions.map((q, idx) => {
            const blockedTitles = (q.blocks || []).map((id) => workById.get(id) || id);
            return (
              <li key={q.id} className="question-row">
                <span className="question-num">{idx + 1}</span>
                <div className="question-body">
                  <span className="question-text">{q.text}</span>
                  <div className="chip-wrap">
                    <span className="meta-label">Topic:</span>
                    <span className="category-chip">{formatQuestionCategory(q.category)}</span>
                    {blockedTitles.length > 0 ? (
                      <>
                        <span className="meta-label">Unlocks:</span>
                        {blockedTitles.map((title) => (
                          <span key={title} className="work-chip">
                            Blocks: {title}
                          </span>
                        ))}
                      </>
                    ) : (
                      <span className="point-reason">No task blocked yet</span>
                    )}
                  </div>
                </div>
              </li>
            );
          })}
        </ol>
      )}

      {onAddPoint && (
        <div className="inline-add-slot">
          {showAdd ? (
            <AddItemForm
              key="q-add"
              mode="question"
              idPrefix="q-add"
              onAdd={onAddPoint}
              onCancel={() => setShowAdd(false)}
            />
          ) : (
            <button type="button" className="btn btn-small" onClick={() => setShowAdd(true)}>
              + Add a question
            </button>
          )}
        </div>
      )}

      {(onPrevTab || onNextTab) && (
        <div className="panel-next-bar">
          {onPrevTab ? (
            <button type="button" className="btn btn-small" onClick={onPrevTab}>
              &larr; Back to Brief
            </button>
          ) : (
            <span />
          )}
          {onNextTab && (
            <button type="button" className="btn btn-primary btn-small" onClick={onNextTab}>
              Next: Check blocker map &rarr;
            </button>
          )}
        </div>
      )}
    </div>
  );
}
