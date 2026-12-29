// Shows masked emails/phones before sending and keeps privacy warnings visible without clutter.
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

  return (
    <section className="mask-preview" aria-label="Privacy and masking preview">
      {hasContent && hasMaskedItems && (
        <>
          <div className="mask-preview-title">
            Masked before sending ({items.length} hidden)
          </div>
          <ul className="mask-list" aria-label="Masked items">
            {items.map((item) => (
              <li key={item.placeholder}>
                <span className="mask-token">{item.placeholder}</span> replaces {item.kind}{' '}
                <strong>{item.original}</strong>
              </li>
            ))}
          </ul>
          <div className="mask-text-box">{renderMaskedWithTokens(maskedText)}</div>
        </>
      )}

      {hasContent && !hasMaskedItems && (
        <details className="mask-details">
          <summary>No emails or phone numbers detected — preview text to be sent</summary>
          <div className="mask-text-box">{renderMaskedWithTokens(maskedText)}</div>
        </details>
      )}

      <div className={`privacy-notes${hasContent ? ' with-divider' : ''}`}>
        <p className="privacy-warning">Names and addresses are not hidden. Check before sending.</p>
        <p>Prototype on a free AI tier: use made-up requests only.</p>
      </div>
    </section>
  );
}
