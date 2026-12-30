// Reusable 2-field form for adding a task or client question in Step 3.
import { useState } from 'react';
import { buildQuestionPayload, buildTaskPayload } from '../lib/pointHelpers.js';

export default function AddItemForm({ mode, idPrefix = 'add-item', onAdd, onCancel }) {
  const isTask = mode === 'task';
  const [text, setText] = useState('');
  const [label, setLabel] = useState(isTask ? 'Confirmed' : 'Missing');

  const inputId = `${idPrefix}-text`;
  const statusId = `${idPrefix}-status`;

  function handleSubmit(e) {
    e.preventDefault();
    const cleaned = text.trim();
    if (!cleaned) return;
    const payload = isTask
      ? buildTaskPayload(cleaned, label)
      : buildQuestionPayload(cleaned, label);
    onAdd(payload);
    setText('');
    onCancel();
  }

  return (
    <form
      className="add-point-form"
      onSubmit={handleSubmit}
      aria-label={isTask ? 'Add a task manually' : 'Add a question manually'}
    >
      <div className="section-heading-row">
        <span className="input-label">{isTask ? 'Add a task' : 'Add a question'}</span>
        <button type="button" className="link-btn" onClick={onCancel}>
          Cancel
        </button>
      </div>
      <p className="section-hint">
        {isTask
          ? 'Updates your brief (Step 2), Your work (Step 3), and Checklist (Step 4).'
          : 'Adds to Missing in your brief (Step 2), Questions to ask (Step 3), and Copy list (Step 4).'}
      </p>
      <div className="add-point-fields">
        <label htmlFor={inputId} className="sr-only">
          {isTask ? 'New task' : 'New question'}
        </label>
        <input
          id={inputId}
          type="text"
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={
            isTask ? 'e.g. Gallery page or PDF menu download' : 'e.g. What is the target budget?'
          }
          maxLength={300}
          autoFocus
        />

        {isTask && (
          <>
            <label htmlFor={statusId} className="sr-only">
              When can this start?
            </label>
            <select id={statusId} value={label} onChange={(e) => setLabel(e.target.value)}>
              <option value="Confirmed">Ready to start</option>
              <option value="Unclear">Ask client first</option>
            </select>
          </>
        )}

        <button type="submit" className="btn btn-primary btn-small" disabled={!text.trim()}>
          {isTask ? 'Add task' : 'Add question'}
        </button>
      </div>
    </form>
  );
}
