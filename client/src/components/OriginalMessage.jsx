// Displays the original unmasked message with clickable quote highlighting and mobile collapse.
import { useEffect, useRef } from 'react';
import { buildHighlightSegments } from '../lib/highlight.js';

export default function OriginalMessage({
  originalText,
  activeQuotes,
  maskMap,
  onClearHighlight,
  isOpenMobile,
  onToggleMobile,
}) {
  const firstMarkRef = useRef(null);
  const segments = buildHighlightSegments(originalText, activeQuotes, maskMap);
  const hasHighlight = segments.some((s) => s.highlighted);

  useEffect(() => {
    if (hasHighlight && firstMarkRef.current?.scrollIntoView) {
      firstMarkRef.current.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }, [hasHighlight, activeQuotes]);

  let assignedRef = false;

  return (
    <aside className="original-column" aria-label="Original client message">
      <div className="original-panel">
        <div className="original-header">
          <div className="original-title-group">
            <h2>Original message</h2>
            <span className="original-sub">Click any quote on the right to highlight it</span>
          </div>
          <button
            type="button"
            className="btn btn-small mobile-toggle-btn"
            aria-expanded={isOpenMobile}
            onClick={onToggleMobile}
          >
            {isOpenMobile ? 'Hide' : 'Show'}
          </button>
        </div>
        <div className={`original-body${isOpenMobile ? '' : ' collapsed'}`}>
          {segments.map((seg, idx) => {
            if (seg.highlighted) {
              const refToUse = !assignedRef ? firstMarkRef : undefined;
              assignedRef = true;
              return (
                <mark key={idx} ref={refToUse} className="quote-highlight">
                  {seg.text}
                </mark>
              );
            }
            return <span key={idx}>{seg.text}</span>;
          })}
        </div>
        <div className="original-footnote">
          <span>Private: stays in your browser only.</span>
          {activeQuotes && activeQuotes.length > 0 && (
            <button type="button" className="link-btn" onClick={onClearHighlight}>
              Clear highlight
            </button>
          )}
        </div>
      </div>
    </aside>
  );
}
