// Message input panel with sample presets and live character counter.
export const MAX_INPUT_CHARS = 4000;

export const BAKERY_EXAMPLE =
  "Hi! Need a modern website for our bakery, jaldi chahiye. It should have a menu and contact page. Maybe online ordering later. We'll send photos.";

export const SAMPLE_PRESETS = [
  {
    id: 'bakery',
    label: 'Try the bakery example',
    text: BAKERY_EXAMPLE,
  },
  {
    id: 'cafe',
    label: 'Cafe (Hinglish + phone + refusals)',
    text: 'Humare cafe ke liye website banana hai. Menu aur contact page chahiye. Payment ki zaroorat nahi, gallery mat banana. Call 98765-43210 or mail owner@cafe.in. Photos hum bhejenge.',
  },
  {
    id: 'clinic',
    label: 'Clinic (deadline + optional feature)',
    text: 'Website for our dental clinic with home, services, and contact pages. Launch no later than Friday. Add online booking if budget allows. Actually no blog needed. Our staff will write the text.',
  },
];

export default function RequestInput({ value, onChange, onUseExample, validationError, disabled }) {
  const length = value.length;
  const overLimit = length > MAX_INPUT_CHARS;

  return (
    <div className="workspace-sheet">
      <div className="input-header">
        <label htmlFor="client-message-input" className="input-label">
          Client message
        </label>
        <div className="sample-strip" role="group" aria-label="Sample client requests">
          {SAMPLE_PRESETS.map((sample) => (
            <button
              key={sample.id}
              type="button"
              className="sample-chip"
              onClick={() => onUseExample(sample.text)}
              disabled={disabled}
            >
              {sample.label}
            </button>
          ))}
        </div>
      </div>
      <textarea
        id="client-message-input"
        className={`request-textarea${overLimit || validationError ? ' has-error' : ''}`}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder="Paste a WhatsApp or email message from your client (English or Hinglish)..."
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
        <span id="input-counter" className={`char-counter${overLimit ? ' over-limit' : ''}`}>
          {length} / {MAX_INPUT_CHARS}
        </span>
      </div>
    </div>
  );
}
