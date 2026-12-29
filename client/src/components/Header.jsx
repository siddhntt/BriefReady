// Slim top header showing the BriefReady wordmark, tagline, and optional action slot.
export default function Header({ onNewRequest, showNewRequest }) {
  return (
    <header className="site-header">
      <div className="site-header-inner">
        <div className="brand-group">
          <span className="brand-name">BriefReady</span>
          <span className="brand-tagline">
            Know what you can start, and what to ask, before you say yes.
          </span>
        </div>
        {showNewRequest && (
          <button type="button" className="btn btn-small" onClick={onNewRequest}>
            New request
          </button>
        )}
      </div>
    </header>
  );
}
