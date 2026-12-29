// Message input panel with live character limit counter and bakery sample trigger.
export const MAX_INPUT_CHARS = 4000;

export const BAKERY_EXAMPLE =
  "Hi! Need a modern website for our bakery, jaldi chahiye. It should have a menu and contact page. Maybe online ordering later. We'll send photos.";

export default function RequestInput({
  value,
  onChange,
  onUseExample,
  validationError,
  disabled,
}) {
  const length = value.length;
  const overLimit = length > MAX_INPUT_CHARS;

  return (
    <div className="panel">
      <div className="input-header">
        <label htmlFor="client-message-input" className="input-label">
          Client message
        </label>
        <button
          type="button"
          className="link-btn"
          onClick={onUseExample}
          disabled={disabled}
        >
          Try the bakery example
        </button>
      </div>
      <textarea
        id="client-message-input"
        className={`request-textarea${overLimit || validationError ? ' has-error' : ''}`}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder="Paste one message from a client about a website project (English or romanised Hinglish)..."
        aria-describedby="input-counter input-error"
        disabled={disabled}
      />
      <div className="input-meta-row">
        <span
          id="input-error"
          className="inline-error"
          role={validationError || overLimit ? 'alert' : undefined}
        >
          {overLimit
            ? `Message is ${length - MAX_INPUT_CHARS} characters over the ${MAX_INPUT_CHARS} character limit.`
            : validationError || ''}
        </span>
        <span
          id="input-counter"
          className={`char-counter${overLimit ? ' over-limit' : ''}`}
        >
          {length} / {MAX_INPUT_CHARS}
        </span>
      </div>
    </div>
  );
}
