// Ordered list of client questions with category and blocked work summary.
export default function QuestionList({ questions, work }) {
  const workById = new Map((work || []).map((w) => [w.id, w.title]));

  return (
    <div className="tab-panel">
      <div className="section-heading-row">
        <h3 className="section-heading">Ordered questions for the client</h3>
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
                <span className="question-num">{idx + 1}.</span>
                <div className="question-body">
                  <span className="question-text">{q.text}</span>
                  <span className="question-meta">
                    Category: {q.category}
                    {blockedTitles.length > 0
                      ? ` · Blocks: ${blockedTitles.join(', ')}`
                      : ' · Blocks: none'}
                  </span>
                </div>
              </li>
            );
          })}
        </ol>
      )}
    </div>
  );
}
