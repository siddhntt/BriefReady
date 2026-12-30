// Compact privacy notice that expands with masked placeholders only when content is entered.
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
  const hasMaskedItems = items.length > 0;

  if (!hasContent) {
    return (
      <div className="privacy-notes" aria-label="Privacy and masking notes">
        <span className="privacy-warning">
          Names and addresses are not hidden. Check before sending.
        </span>
        <span>Prototype on a free AI tier: use made-up requests only.</span>
      </div>
    );
  }

  return (
    <section className="mask-box" aria-label="Privacy and masking preview">
      {hasMaskedItems ? (
        <>
          <div className="mask-preview-title">
            {items.length} contact detail{items.length === 1 ? '' : 's'} hidden before sending
          </div>
          <ul className="mask-list" aria-label="Masked items">
            {items.map((item) => (
              <li key={item.placeholder}>
                <span className="mask-token">{item.placeholder}</span> replaces {item.kind}{' '}
                <strong>{item.original}</strong>
              </li>
            ))}
          </ul>
          <details className="mask-details">
            <summary>Preview text sent to server</summary>
            <div className="mask-text-box">{renderMaskedWithTokens(maskedText)}</div>
          </details>
        </>
      ) : (
        <details className="mask-details">
          <summary>No emails or phones found — preview text sent to server</summary>
          <div className="mask-text-box">{renderMaskedWithTokens(maskedText)}</div>
        </details>
      )}

      <div className="privacy-notes">
        <span className="privacy-warning">
          Names and addresses are not hidden. Check before sending.
        </span>
        <span>Prototype on a free AI tier: use made-up requests only.</span>
      </div>
    </section>
  );
}
