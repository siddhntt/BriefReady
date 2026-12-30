// Root component guiding users step by step: Paste → Check brief → Questions & blockers → Checklist & copy.
import { useState } from 'react';
import Header from './components/Header.jsx';
import StepIndicator from './components/StepIndicator.jsx';
import RequestInput, { MAX_INPUT_CHARS } from './components/RequestInput.jsx';
import MaskPreview from './components/MaskPreview.jsx';
import OriginalMessage from './components/OriginalMessage.jsx';
import BriefPanel from './components/BriefPanel.jsx';
import QuestionsBlockersPanel from './components/QuestionsBlockersPanel.jsx';
import Checklist from './components/Checklist.jsx';
import CopyBar from './components/CopyBar.jsx';
import Notice from './components/Notice.jsx';
import { useTheme } from './hooks/useTheme.js';
import { useBriefReview } from './hooks/useBriefReview.js';

function scrollTopSmoothly() {
  if (typeof window !== 'undefined' && typeof window.scrollTo === 'function') {
    try {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch {
      window.scrollTo(0, 0);
    }
  }
}

export default function App() {
  const { isDark, toggleTheme } = useTheme();
  const brief = useBriefReview();

  const [currentStep, setCurrentStep] = useState(1);
  const [maxStepVisited, setMaxStepVisited] = useState(1);
  const [activeQuotes, setActiveQuotes] = useState([]);
  const [confirmNewOpen, setConfirmNewOpen] = useState(false);
  const [mobileOriginalOpen, setMobileOriginalOpen] = useState(false);

  function goToStep(stepId) {
    if (stepId === 1) {
      if (brief.review) setConfirmNewOpen(true);
      return;
    }
    if (!brief.review) return;
    setCurrentStep(stepId);
    setMaxStepVisited((prev) => Math.max(prev, stepId));
    setConfirmNewOpen(false);
    scrollTopSmoothly();
  }

  async function handleSubmit() {
    const ok = await brief.submitReview();
    if (ok) {
      setCurrentStep(2);
      setMaxStepVisited(2);
      setActiveQuotes([]);
      setConfirmNewOpen(false);
      scrollTopSmoothly();
    }
  }

  function handleResetConfirmed() {
    brief.resetReview();
    setCurrentStep(1);
    setMaxStepVisited(1);
    setActiveQuotes([]);
    setConfirmNewOpen(false);
    scrollTopSmoothly();
  }

  function handleSelectQuote(quotes) {
    setActiveQuotes(quotes);
    setMobileOriginalOpen(true);
  }

  const review = brief.review;
  const confirmedCount = review ? review.points.filter((p) => p.label === 'Confirmed').length : 0;
  const unclearCount = review ? review.points.filter((p) => p.label === 'Unclear').length : 0;
  const missingCount = review ? review.points.filter((p) => p.label === 'Missing').length : 0;
  const readyWorkCount = review ? review.work.filter((w) => w.canStart).length : 0;
  const waitingWorkCount = review ? review.work.length - readyWorkCount : 0;

  const summaryCounts = review ? (
    <>
      <span>
        <strong>{confirmedCount}</strong> Confirmed
      </span>
      <span>
        <strong>{unclearCount}</strong> Unclear
      </span>
      <span>
        <strong>{missingCount}</strong> Missing
      </span>
      <span>
        <strong>{review.questions.length}</strong> Questions
      </span>
      {brief.recomputing && <span className="updating-pill">Updating...</span>}
    </>
  ) : null;

  return (
    <div className="app-shell">
      <Header
        isDark={isDark}
        onToggleTheme={toggleTheme}
        showNewRequest={Boolean(review)}
        onNewRequest={() => setConfirmNewOpen(true)}
      />

      <main className="main-container">
        <StepIndicator
          currentStep={review ? currentStep : 1}
          maxStepVisited={maxStepVisited}
          hasReview={Boolean(review)}
          onSelectStep={goToStep}
        />

        {!review ? (
          <section
            key="step-1"
            className="start-screen step-panel"
            aria-label="Step 1: Paste client message"
          >
            <div className="step-intro-box">
              <div className="step-kicker">Step 1 of 4</div>
              <h1 className="start-title">Paste the client&rsquo;s message</h1>
              <p className="start-subtitle">
                Start with one message from WhatsApp or email. Your browser hides email addresses
                and phone numbers automatically before anything is sent to the server.
              </p>
            </div>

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
              <span className="point-reason">Nothing is saved on the server.</span>
              <button
                type="button"
                className="btn btn-primary"
                onClick={handleSubmit}
                disabled={brief.loading || brief.rawText.length > MAX_INPUT_CHARS}
              >
                {brief.loading ? 'Reviewing request...' : 'Review request →'}
              </button>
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

            {currentStep === 2 && (
              <div key="step-2" className="step-panel">
                <div className="step-intro-box step-intro-with-counts">
                  <div>
                    <div className="step-kicker">Step 2 of 4</div>
                    <h1 className="step-title">Check the brief</h1>
                    <p className="step-desc">
                      Compare every point with the client&rsquo;s original message on the left. Fix
                      any wrong label, edit wording, or remove missing fields that do not apply.
                    </p>
                  </div>
                  <div className="summary-counts" aria-live="polite">
                    {summaryCounts}
                  </div>
                </div>

                <div className="review-grid">
                  <OriginalMessage
                    originalText={brief.rawText}
                    activeQuotes={activeQuotes}
                    maskMap={brief.masked.map}
                    onClearHighlight={() => setActiveQuotes([])}
                    isOpenMobile={mobileOriginalOpen}
                    onToggleMobile={() => setMobileOriginalOpen((prev) => !prev)}
                  />

                  <div className="right-column">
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
                      onRestoreExcluded={brief.restoreExcluded}
                    />
                  </div>
                </div>

                <div className="step-footer-nav">
                  <button type="button" className="btn" onClick={() => setConfirmNewOpen(true)}>
                    ← Start new request
                  </button>
                  <button type="button" className="btn btn-primary" onClick={() => goToStep(3)}>
                    Next: Blocker map →
                  </button>
                </div>
              </div>
            )}

            {currentStep === 3 && (
              <div key="step-3" className="step-panel">
                <div className="step-intro-box step-intro-with-counts">
                  <div>
                    <div className="step-kicker">Step 3 of 4</div>
                    <h1 className="step-title">
                      Blocker map{' '}
                      <span className="step-title-note">
                        (shows which tasks wait on each question)
                      </span>
                    </h1>
                    <p className="step-desc">
                      See which tasks can start today and which wait on a client reply, so you ask
                      the biggest blocker first.
                    </p>
                  </div>
                  <div className="summary-counts" aria-live="polite">
                    <span>
                      <strong>{readyWorkCount}</strong> ready
                    </span>
                    <span>
                      <strong>{waitingWorkCount}</strong> waiting
                    </span>
                    <span>
                      <strong>{review.questions.length}</strong> questions
                    </span>
                    {brief.recomputing && <span className="updating-pill">Updating...</span>}
                  </div>
                </div>

                <details className="collapsible-section original-peek">
                  <summary className="collapsible-summary">
                    <span className="collapsible-title">Show original message</span>
                    <span className="collapsible-hint">Stays in your browser only</span>
                  </summary>
                  <div className="collapsible-body original-peek-body">{brief.rawText}</div>
                </details>

                <QuestionsBlockersPanel
                  questions={review.questions}
                  work={review.work}
                  onSetWorkLinks={brief.setWorkLinks}
                  onAddLink={brief.addBlockerLink}
                  onRemoveLink={brief.removeBlockerLink}
                  onAddPoint={brief.addPoint}
                />

                <div className="step-footer-nav">
                  <button type="button" className="btn" onClick={() => goToStep(2)}>
                    ← Back: Check brief
                  </button>
                  <button type="button" className="btn btn-primary" onClick={() => goToStep(4)}>
                    Next: Checklist &amp; copy →
                  </button>
                </div>
              </div>
            )}

            {currentStep === 4 && (
              <div key="step-4" className="step-panel step-four-layout">
                <div className="step-intro-box">
                  <div className="step-kicker">Step 4 of 4</div>
                  <h1 className="step-title">Checklist &amp; copy</h1>
                  <p className="step-desc">
                    Copy your final brief or ordered questions to paste into WhatsApp or email, and
                    use the checklist below to track what can start right now.
                  </p>
                </div>

                <CopyBar briefData={review} maskMap={brief.masked.map} summary={summaryCounts} />

                <Checklist
                  checklist={review.checklist}
                  checkedIds={brief.checkedIds}
                  onToggle={brief.toggleChecklistItem}
                />

                <div className="step-footer-nav">
                  <button type="button" className="btn" onClick={() => goToStep(3)}>
                    ← Back: Blocker map
                  </button>
                  <button type="button" className="btn" onClick={() => setConfirmNewOpen(true)}>
                    Start a new request
                  </button>
                </div>
              </div>
            )}
          </section>
        )}
      </main>

      <footer className="footer-note">
        BriefReady · Round 2 prototype · Free AI tier — use made-up client requests only.
      </footer>
    </div>
  );
}
