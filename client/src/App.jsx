// Root component: crisp start screen and spacious 4-tab review workbench.
import { useMemo, useState } from 'react';
import Header, { BrandMark } from './components/Header.jsx';
import RequestInput, { BAKERY_EXAMPLE, MAX_INPUT_CHARS } from './components/RequestInput.jsx';
import MaskPreview from './components/MaskPreview.jsx';
import OriginalMessage from './components/OriginalMessage.jsx';
import BriefPanel from './components/BriefPanel.jsx';
import QuestionList from './components/QuestionList.jsx';
import BlockerMap from './components/BlockerMap.jsx';
import Checklist from './components/Checklist.jsx';
import CopyBar from './components/CopyBar.jsx';
import Notice from './components/Notice.jsx';
import { useTheme } from './hooks/useTheme.js';
import { useBriefReview } from './hooks/useBriefReview.js';
import { restoreReviewForDisplay } from './lib/mask.js';

export default function App() {
  const { isDark, toggleTheme } = useTheme();
  const brief = useBriefReview();

  const [activeTab, setActiveTab] = useState('brief'); // 'brief' | 'questions' | 'blockers' | 'checklist'
  const [activeQuotes, setActiveQuotes] = useState([]);
  const [confirmNewOpen, setConfirmNewOpen] = useState(false);
  const [mobileOriginalOpen, setMobileOriginalOpen] = useState(false);

  async function handleSubmit() {
    const ok = await brief.submitReview();
    if (ok) {
      setActiveTab('brief');
      setActiveQuotes([]);
      setConfirmNewOpen(false);
    }
  }

  function handleResetConfirmed() {
    brief.resetReview();
    setActiveTab('brief');
    setActiveQuotes([]);
    setConfirmNewOpen(false);
  }

  function handleSelectQuote(quotes) {
    setActiveQuotes(quotes);
    setMobileOriginalOpen(true);
  }

  function focusWorkspace(loadSample = false) {
    if (loadSample) {
      brief.useExample(BAKERY_EXAMPLE);
    }
    const frame = document.getElementById('workspace-frame');
    frame?.scrollIntoView?.({ behavior: 'smooth', block: 'start' });
    const input = document.getElementById('client-message-input');
    input?.focus?.({ preventScroll: true });
  }

  const review = useMemo(
    () => restoreReviewForDisplay(brief.review, brief.maskMap),
    [brief.review, brief.maskMap]
  );
  const confirmedCount = review ? review.points.filter((p) => p.label === 'Confirmed').length : 0;
  const unclearCount = review ? review.points.filter((p) => p.label === 'Unclear').length : 0;
  const missingCount = review ? review.points.filter((p) => p.label === 'Missing').length : 0;
  const readyCount = review ? review.work.filter((w) => w.canStart).length : 0;
  const briefItemCount = confirmedCount + unclearCount + missingCount;

  const verdictText = review
    ? readyCount > 0
      ? `${readyCount} ${readyCount === 1 ? 'task' : 'tasks'} ready to start · ${review.questions.length} ${review.questions.length === 1 ? 'question' : 'questions'} to ask`
      : `0 tasks ready yet · ${review.questions.length} ${review.questions.length === 1 ? 'question' : 'questions'} to ask`
    : '';

  const summaryCounts = review ? (
    <>
      <span className="count-pill count-confirmed">
        <strong>{confirmedCount}</strong> Confirmed
      </span>
      <span className="count-pill count-unclear">
        <strong>{unclearCount}</strong> Unclear
      </span>
      <span className="count-pill count-missing">
        <strong>{missingCount}</strong> Missing
      </span>
      {review.excluded.length > 0 && (
        <span className="count-pill count-excluded">
          <strong>{review.excluded.length}</strong> Excluded
        </span>
      )}
      {brief.recomputing && <span className="updating-pill">Updating...</span>}
    </>
  ) : null;

  const tabs = review
    ? [
        { id: 'brief', label: '1. Brief', count: briefItemCount },
        { id: 'questions', label: '2. Questions', count: review.questions.length },
        { id: 'blockers', label: '3. Blocker map', count: review.work.length },
        { id: 'checklist', label: '4. Checklist', count: review.checklist.length },
      ]
    : [];

  return (
    <div className="app-shell">
      <Header
        isDark={isDark}
        onToggleTheme={toggleTheme}
        showNewRequest={Boolean(review)}
        onNewRequest={() => setConfirmNewOpen(true)}
        onTryIt={() => focusWorkspace(false)}
      />

      <main className="main-container">
        {!review ? (
          <section className="start-screen" aria-label="Paste client request">
            <div className="hero-section">
              <p className="hero-eyebrow">
                Client brief review for freelancers &amp; small studios
              </p>
              <h1 className="start-title">Turn a messy client message into a clear brief.</h1>
              <p className="start-subtitle">
                Paste a message and BriefReady marks what&rsquo;s confirmed, what&rsquo;s{' '}
                <span className="mark-unclear">unclear</span> and what&rsquo;s missing &mdash; with
                the exact words it came from, the questions to ask first, and a finish line for
                every deliverable.
              </p>
              <div className="hero-cta-row">
                <button
                  type="button"
                  className="btn btn-primary hero-cta"
                  onClick={() => focusWorkspace(true)}
                >
                  Try it with a sample &darr;
                </button>
                <p className="hero-micro">
                  No login &middot; Emails &amp; phones masked &middot; Editable brief
                </p>
              </div>
            </div>

            <div id="workspace-frame" className="workspace-frame">
              <div className="workspace-frame-bar">
                <div className="workspace-frame-title">
                  <BrandMark size={22} />
                  <span>BriefReady workspace</span>
                </div>
                <span className="workspace-frame-privacy">
                  <svg
                    width="14"
                    height="14"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <rect width="18" height="11" x="3" y="11" rx="2" ry="2" />
                    <path d="M7 11V7a5 5 0 0 1 10 0v4" />
                  </svg>
                  Emails &amp; phones masked before review
                </span>
              </div>

              <div className="workspace-frame-body">
                <RequestInput
                  value={brief.rawText}
                  onChange={brief.updateRawText}
                  onUseExample={brief.useExample}
                  validationError={brief.validationError}
                  disabled={brief.loading}
                />

                <MaskPreview maskedText={brief.masked.maskedText} items={brief.masked.items} />

                {brief.slowNotice && (
                  <Notice
                    tone="info"
                    message="Waking the server, this can take up to a minute. Please keep this tab open."
                  />
                )}

                {brief.errorState && (
                  <Notice
                    tone="error"
                    message={brief.errorState.message}
                    actionLabel={brief.errorState.canRetry ? 'Retry' : undefined}
                    onAction={brief.errorState.canRetry ? handleSubmit : undefined}
                  />
                )}

                <div className="action-row">
                  <span className="point-reason">Nothing is stored on the server.</span>
                  <button
                    type="button"
                    className="btn btn-primary"
                    onClick={handleSubmit}
                    disabled={brief.loading || brief.rawText.length > MAX_INPUT_CHARS}
                  >
                    {brief.loading ? 'Reviewing request...' : 'Review request →'}
                  </button>
                </div>
              </div>
            </div>
          </section>
        ) : (
          <section className="review-workspace" aria-label="Brief review workspace">
            {confirmNewOpen && (
              <div
                className="confirm-bar"
                role="alertdialog"
                aria-label="Confirm starting new request"
              >
                <span>Starting a new request will clear your current brief and edits.</span>
                <div className="copy-actions">
                  <button
                    type="button"
                    className="btn btn-small"
                    onClick={() => setConfirmNewOpen(false)}
                  >
                    Keep editing
                  </button>
                  <button
                    type="button"
                    className="btn btn-small btn-danger-text"
                    onClick={handleResetConfirmed}
                  >
                    Clear and start new
                  </button>
                </div>
              </div>
            )}

            {review.mode === 'partial' && (
              <Notice
                tone="warning"
                message={
                  review.notice ||
                  'The AI was unavailable. This is a partial, rule-based review. Check the original message.'
                }
              />
            )}

            {review.mode !== 'partial' && review.notice && (
              <Notice tone="info" message={review.notice} />
            )}

            {brief.recomputeError && <Notice tone="error" message={brief.recomputeError} />}

            <CopyBar
              briefData={brief.review}
              maskMap={brief.maskMap}
              originalText={brief.rawText}
              verdictText={verdictText}
              summary={summaryCounts}
            />

            <div className="review-grid">
              <OriginalMessage
                originalText={brief.rawText}
                activeQuotes={activeQuotes}
                maskMap={brief.maskMap}
                onClearHighlight={() => setActiveQuotes([])}
                isOpenMobile={mobileOriginalOpen}
                onToggleMobile={() => setMobileOriginalOpen((prev) => !prev)}
              />

              <div className="right-column">
                <div className="view-switcher" role="tablist" aria-label="Review sections">
                  {tabs.map((tab) => {
                    const isSelected = activeTab === tab.id;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        role="tab"
                        id={`tab-${tab.id}`}
                        aria-selected={isSelected}
                        aria-controls={`panel-${tab.id}`}
                        className={`view-tab-btn${isSelected ? ' active' : ''}`}
                        onClick={() => setActiveTab(tab.id)}
                      >
                        <span>{tab.label}</span>
                        <span className="view-tab-count">{tab.count}</span>
                      </button>
                    );
                  })}
                </div>

                <div
                  key={activeTab}
                  id={`panel-${activeTab}`}
                  className="tab-panel-animated"
                  role="tabpanel"
                  aria-labelledby={`tab-${activeTab}`}
                >
                  {activeTab === 'brief' && (
                    <BriefPanel
                      points={review.points}
                      excluded={review.excluded}
                      doneWhen={review.doneWhen}
                      activeQuotes={activeQuotes}
                      onSelectQuote={handleSelectQuote}
                      onUpdatePoint={brief.updatePoint}
                      onUpdateText={brief.updatePointText}
                      onChangeLabel={brief.changePointLabel}
                      onDelete={brief.deletePoint}
                      onAddPoint={brief.addPoint}
                      onRestoreExcluded={brief.restoreExcluded}
                      onNextTab={() => setActiveTab('questions')}
                    />
                  )}

                  {activeTab === 'questions' && (
                    <QuestionList
                      questions={review.questions}
                      work={review.work}
                      onAddPoint={brief.addPoint}
                      onUpdateQuestion={brief.updateQuestion}
                      onDeleteQuestion={brief.deleteQuestion}
                      onPrevTab={() => setActiveTab('brief')}
                      onNextTab={() => setActiveTab('blockers')}
                    />
                  )}

                  {activeTab === 'blockers' && (
                    <BlockerMap
                      questions={review.questions}
                      work={review.work}
                      onSetWorkLinks={brief.setWorkLinks}
                      onAddLink={brief.addBlockerLink}
                      onRemoveLink={brief.removeBlockerLink}
                      onAddPoint={brief.addPoint}
                      onPrevTab={() => setActiveTab('questions')}
                      onNextTab={() => setActiveTab('checklist')}
                    />
                  )}

                  {activeTab === 'checklist' && (
                    <Checklist
                      checklist={review.checklist}
                      checkedIds={brief.checkedIds}
                      onToggle={brief.toggleChecklistItem}
                      onPrevTab={() => setActiveTab('blockers')}
                    />
                  )}
                </div>
              </div>
            </div>
          </section>
        )}
      </main>

      <footer className="footer-note">
        BriefReady · Round 2 prototype · Free AI tier — use made-up client requests only.
      </footer>
    </div>
  );
}
