// Slim top header showing the BriefReady wordmark, tagline, theme toggle, and New request action.
function ThemeIcon({ isDark }) {
  if (isDark) {
    return (
      <svg
        width="15"
        height="15"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <circle cx="12" cy="12" r="4" />
        <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41" />
      </svg>
    );
  }
  return (
    <svg
      width="15"
      height="15"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
    </svg>
  );
}

export default function Header({ isDark, onToggleTheme, onNewRequest, showNewRequest }) {
  return (
    <header className="site-header">
      <div className="site-header-inner">
        <div className="brand-group">
          <span className="brand-name">BriefReady</span>
          <span className="brand-tagline">
            Know what you can start, and what to ask, before you say yes.
          </span>
        </div>
        <div className="header-actions">
          <button
            type="button"
            className="btn btn-small theme-toggle"
            onClick={onToggleTheme}
            aria-pressed={isDark}
            aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
          >
            <ThemeIcon isDark={isDark} />
            <span>{isDark ? 'Light mode' : 'Dark mode'}</span>
          </button>
          {showNewRequest && (
            <button type="button" className="btn btn-small" onClick={onNewRequest}>
              New request
            </button>
          )}
        </div>
      </div>
    </header>
  );
}
