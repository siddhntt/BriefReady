// Displays masked preview tokens before sending text to the server and shows privacy warnings.
function renderMaskedWithTokens(maskedText) {
  const parts = maskedText.split(/(\[(?:EMAIL|PHONE)_\d+\])/g);
  return parts.map((part, idx) =>
    /^\[(?:EMAIL|PHONE)_\d+\]$/.test(part) ? (
      <span key={idx} className="mask-token">
        {part}
      </span>
    ) : (
      <span key={idx}>{part}</span>
    )
  );
}

export default function MaskPreview({ maskedText, items }) {
  const hasContent = maskedText.trim().length > 0;

  return (
    <section className="mask-preview" aria-label="Privacy and masking preview">
      <div className="mask-preview-title">What will be sent to the server</div>
      {hasContent ? (
        <>
          {items.length > 0 ? (
            <ul className="mask-list" aria-label="Masked items">
              {items.map((item) => (
                <li key={item.placeholder}>
                  <span className="mask-token">{item.placeholder}</span> replaces {item.kind}{' '}
                  <strong>{item.original}</strong>
                </li>
              ))}
            </ul>
          ) : (
            <p className="point-reason">
              No email addresses or phone numbers were detected to mask.
            </p>
          )}
          <div className="mask-text-box">{renderMaskedWithTokens(maskedText)}</div>
        </>
      ) : (
        <p className="point-reason">
          Emails and phone numbers are replaced with placeholders in your browser before sending.
        </p>
      )}
      <div className="privacy-notes">
        <p className="privacy-warning">
          Names and addresses are not hidden. Check before sending.
        </p>
        <p>Prototype on a free AI tier: use made-up requests only.</p>
      </div>
    </section>
  );
}
