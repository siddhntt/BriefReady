// Top navigation bar with brand mark, circular theme toggle, and Try it / New request action.
export function BrandMark({ size = 28 }) {
  return (
    <svg
      className="brand-mark"
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      aria-hidden="true"
    >
      <rect width="32" height="32" rx="8" fill="var(--color-accent)" />
      <path
        d="M9 11.5H23M9 16.25H17.5M9 21H13"
        stroke="var(--color-accent-ink)"
        strokeWidth="2.4"
        strokeLinecap="round"
      />
      <circle cx="22.5" cy="21" r="2.5" fill="var(--color-unclear-solid)" />
    </svg>
  );
}

function ThemeIcon({ isDark }) {
  if (isDark) {
    return (
      <svg
        width="16"
        height="16"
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
      width="16"
      height="16"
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

export default function Header({ isDark, onToggleTheme, onNewRequest, showNewRequest, onTryIt }) {
  return (
    <header className="site-header">
      <div className="site-header-inner">
        <div className="brand-group">
          <span className="brand-name-wrap">
            <BrandMark />
            <span className="brand-name">
              BriefReady<span className="brand-dot">.</span>
            </span>
          </span>
        </div>

        <div className="header-actions">
          <button
            type="button"
            className="btn theme-toggle"
            onClick={onToggleTheme}
            aria-pressed={isDark}
            aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
            title={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
          >
            <ThemeIcon isDark={isDark} />
          </button>
          {showNewRequest ? (
            <button type="button" className="btn btn-small header-cta" onClick={onNewRequest}>
              New request
            </button>
          ) : (
            <button type="button" className="btn btn-primary header-cta" onClick={onTryIt}>
              Try it
            </button>
          )}
        </div>
      </div>
    </header>
  );
}
