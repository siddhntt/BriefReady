// Root component coordinating message masking, review submission, editing, recompute, and tabs.
import { useEffect, useMemo, useRef, useState } from 'react';
import Header from './components/Header.jsx';
import RequestInput, { BAKERY_EXAMPLE, MAX_INPUT_CHARS } from './components/RequestInput.jsx';
import MaskPreview from './components/MaskPreview.jsx';
import OriginalMessage from './components/OriginalMessage.jsx';
import BriefPanel from './components/BriefPanel.jsx';
import QuestionList from './components/QuestionList.jsx';
import BlockerMap from './components/BlockerMap.jsx';
import Checklist from './components/Checklist.jsx';
import CopyBar from './components/CopyBar.jsx';
import Notice from './components/Notice.jsx';
import { maskSensitive } from './lib/mask.js';
import { requestRecompute, requestReview } from './api/reviewApi.js';

const TABS = [
  { id: 'brief', label: 'Brief' },
  { id: 'questions', label: 'Questions' },
  { id: 'blockers', label: 'Blocker map' },
  { id: 'checklist', label: 'Checklist' },
];

function extractLinksFromQuestions(questions) {
  const links = [];
  for (const q of questions || []) {
    for (const workId of q.blocks || []) {
      links.push({ questionId: q.id, workId });
    }
  }
  return links;
}

function inferPointField(type, text) {
  const value = text || '';
  if (type === 'date') return 'deadline';
  if (type === 'responsibility') {
    if (/\b(?:photo|photos|picture|pictures|image|images|pics|tasveer)\b/i.test(value)) {
      return 'photos';
    }
    if (/\b(?:text|copy|content|write|writer|likh)\b/i.test(value)) {
      return 'text_writer';
    }
    return 'other';
  }
  if (type === 'deliverable') {
    if (
      /\b(?:page|pages|home|menu|about|services?|gallery|portfolio|blog|shop|faq|testimonials?|pricing|careers?|contact)\b/i.test(
        value
      )
    ) {
      return 'pages';
    }
    if (/\b(?:website|site|store|business|purpose)\b/i.test(value)) {
      return 'business';
    }
    return 'feature';
  }
  if (type === 'constraint') {
    if (
      /\b(?:style|design|modern|simple|clean|minimal|colo[u]?r|theme|font|look|feel|layout)\b/i.test(
        value
      )
    ) {
      return 'design_style';
    }
    return 'constraint';
  }
  if (
    type === 'feature' &&
    /\bcontact\b/i.test(value) &&
    /\b(?:method|phone|form|email|reach)\b/i.test(value)
  ) {
    return 'contact_method';
  }
  return 'feature';
}

export default function App() {
  const [rawText, setRawText] = useState('');
  const [validationError, setValidationError] = useState('');
  const [loading, setLoading] = useState(false);
  const [slowNotice, setSlowNotice] = useState(false);
  const [errorState, setErrorState] = useState(null); // { message, canRetry }

  const [review, setReview] = useState(null);
  const [activeTab, setActiveTab] = useState('brief');
  const [activeQuotes, setActiveQuotes] = useState([]);
  const [checkedIds, setCheckedIds] = useState({});
  const [recomputing, setRecomputing] = useState(false);
  const [recomputeError, setRecomputeError] = useState('');
  const [confirmNewOpen, setConfirmNewOpen] = useState(false);
  const [mobileOriginalOpen, setMobileOriginalOpen] = useState(false);
  const [hasCustomLinks, setHasCustomLinks] = useState(false);

  const reviewReqSeqRef = useRef(0);
  const recomputeReqSeqRef = useRef(0);
  const reviewAbortRef = useRef(null);
  const slowTimerRef = useRef(null);

  const masked = useMemo(() => maskSensitive(rawText), [rawText]);

  // Warn before reloading/closing the tab when a review exists in memory.
  useEffect(() => {
    function handleBeforeUnload(e) {
      if (review) {
        e.preventDefault();
        e.returnValue = '';
      }
    }
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [review]);

  useEffect(() => {
    return () => {
      if (reviewAbortRef.current) reviewAbortRef.current.abort();
      if (slowTimerRef.current) clearTimeout(slowTimerRef.current);
    };
  }, []);

  async function submitReview() {
    if (loading) return;
    setErrorState(null);

    if (rawText.trim().length === 0) {
      setValidationError('Please paste a client message before reviewing.');
      return;
    }
    if (rawText.length > MAX_INPUT_CHARS) {
      setValidationError(`Message exceeds the ${MAX_INPUT_CHARS} character limit.`);
      return;
    }

    setValidationError('');
    setLoading(true);
    setSlowNotice(false);

    if (reviewAbortRef.current) reviewAbortRef.current.abort();
    const controller = new AbortController();
    reviewAbortRef.current = controller;
    const reqId = reviewReqSeqRef.current + 1;
    reviewReqSeqRef.current = reqId;

    if (slowTimerRef.current) clearTimeout(slowTimerRef.current);
    slowTimerRef.current = setTimeout(() => {
      if (reviewReqSeqRef.current === reqId) {
        setSlowNotice(true);
      }
    }, 5000);

    try {
      // Only send maskedText; rawText never leaves the browser.
      const data = await requestReview(masked.maskedText, controller.signal);
      if (reviewReqSeqRef.current !== reqId) return;

      setReview({
        mode: data.mode || 'full',
        notice: data.notice || '',
        points: data.points || [],
        excluded: data.excluded || [],
        questions: data.questions || [],
        work: data.work || [],
        checklist: data.checklist || [],
        doneWhen: data.doneWhen || [],
      });
      setActiveTab('brief');
      setActiveQuotes([]);
      setCheckedIds({});
      setRecomputeError('');
      setConfirmNewOpen(false);
      setHasCustomLinks(false);
    } catch (err) {
      if (err?.name === 'AbortError' || reviewReqSeqRef.current !== reqId) return;
      if (err?.isNetworkOrWake) {
        setErrorState({
          message: 'Waking the server, this can take up to a minute. Your message is safe.',
          canRetry: true,
        });
      } else {
        setErrorState({
          message: err?.message || 'Could not review this request. Please try again.',
          canRetry: true,
        });
      }
    } finally {
      if (reviewReqSeqRef.current === reqId) {
        if (slowTimerRef.current) clearTimeout(slowTimerRef.current);
        setSlowNotice(false);
        setLoading(false);
      }
    }
  }

  async function runRecompute(nextPoints, nextExcluded, nextLinks = null) {
    if (!review) return;
    const seq = recomputeReqSeqRef.current + 1;
    recomputeReqSeqRef.current = seq;
    setRecomputing(true);
    setRecomputeError('');

    // Optimistically keep user edits immediately so edits are never overwritten or lost.
    setReview((prev) =>
      prev
        ? {
            ...prev,
            points: nextPoints,
            excluded: nextExcluded,
          }
        : prev
    );

    try {
      const updated = await requestRecompute({
        points: nextPoints,
        excluded: nextExcluded,
        links: nextLinks,
      });
      if (recomputeReqSeqRef.current !== seq) return;
      setReview((prev) =>
        prev
          ? {
              ...prev,
              questions: updated.questions || [],
              work: updated.work || [],
              checklist: updated.checklist || [],
              doneWhen: updated.doneWhen || [],
            }
          : prev
      );
    } catch {
      if (recomputeReqSeqRef.current !== seq) return;
      setRecomputeError('Could not update questions and checklist. Your edits are still kept.');
    } finally {
      if (recomputeReqSeqRef.current === seq) {
        setRecomputing(false);
      }
    }
  }

  function getPreservedLinks() {
    return hasCustomLinks ? extractLinksFromQuestions(review?.questions) : null;
  }

  function handleUpdateText(pointId, text) {
    if (!review) return;
    const nextPoints = review.points.map((p) =>
      p.id === pointId ? { ...p, text, source: 'user' } : p
    );
    runRecompute(nextPoints, review.excluded, getPreservedLinks());
  }

  function handleChangeLabel(pointId, label) {
    if (!review) return;
    const nextPoints = review.points.map((p) =>
      p.id === pointId
        ? {
            ...p,
            label,
            source: 'user',
            needsReview: false,
            reason: label === 'Confirmed' ? '' : p.reason,
          }
        : p
    );
    runRecompute(nextPoints, review.excluded, getPreservedLinks());
  }

  function handleDeletePoint(pointId) {
    if (!review) return;
    const nextPoints = review.points.filter((p) => p.id !== pointId);
    runRecompute(nextPoints, review.excluded, getPreservedLinks());
  }

  function handleAddPoint({ text, type, label }) {
    if (!review) return;
    const id = `user_${Date.now()}_${Math.floor(Math.random() * 1000)}`;
    const nextPoint = {
      id,
      type,
      field: inferPointField(type, text),
      text,
      quote: '',
      quotes: [],
      label,
      source: 'user',
      needsReview: false,
      reason: '',
    };
    runRecompute([...review.points, nextPoint], review.excluded, getPreservedLinks());
  }

  function handleRestoreExcluded(exId) {
    if (!review) return;
    const target = review.excluded.find((e) => e.id === exId);
    if (!target) return;
    const nextExcluded = review.excluded.filter((e) => e.id !== exId);
    const inferredField = inferPointField('deliverable', `${target.text} ${target.quote || ''}`);
    const restoredType = inferredField === 'pages' ? 'deliverable' : 'feature';
    const restoredPoint = {
      id: `restored_${Date.now()}`,
      type: restoredType,
      field: inferredField === 'pages' ? 'pages' : 'feature',
      text: target.text,
      quote: target.quote || '',
      quotes: target.quote ? [target.quote] : [],
      label: 'Unclear',
      source: 'user',
      needsReview: true,
      reason: 'Restored from excluded list; confirm whether it belongs in scope.',
    };
    runRecompute([...review.points, restoredPoint], nextExcluded, getPreservedLinks());
  }

  function handleAddLink(questionId, workId) {
    if (!review) return;
    const links = extractLinksFromQuestions(review.questions);
    if (links.some((l) => l.questionId === questionId && l.workId === workId)) return;
    links.push({ questionId, workId });
    setHasCustomLinks(true);
    runRecompute(review.points, review.excluded, links);
  }

  function handleRemoveLink(questionId, workId) {
    if (!review) return;
    const links = extractLinksFromQuestions(review.questions).filter(
      (l) => !(l.questionId === questionId && l.workId === workId)
    );
    setHasCustomLinks(true);
    runRecompute(review.points, review.excluded, links);
  }

  function handleToggleCheck(itemId) {
    setCheckedIds((prev) => ({ ...prev, [itemId]: !prev[itemId] }));
  }

  function handleResetConfirmed() {
    if (reviewAbortRef.current) reviewAbortRef.current.abort();
    setReview(null);
    setActiveQuotes([]);
    setCheckedIds({});
    setConfirmNewOpen(false);
    setRecomputeError('');
    setErrorState(null);
    setRawText('');
    setValidationError('');
    setHasCustomLinks(false);
  }

  const confirmedCount = review ? review.points.filter((p) => p.label === 'Confirmed').length : 0;
  const unclearCount = review ? review.points.filter((p) => p.label === 'Unclear').length : 0;
  const missingCount = review ? review.points.filter((p) => p.label === 'Missing').length : 0;

  return (
    <div className="app-shell">
      <Header showNewRequest={Boolean(review)} onNewRequest={() => setConfirmNewOpen(true)} />

      <main className="main-container">
        {!review ? (
          <section className="start-screen" aria-label="Paste client request">
            <div className="start-intro">
              <h1 className="start-title">Review a website request</h1>
              <p className="start-subtitle">
                Paste one client message to separate confirmed items, unclear phrases, missing
                details, and ordered questions.
              </p>
            </div>

            <RequestInput
              value={rawText}
              onChange={(val) => {
                setRawText(val);
                if (validationError) setValidationError('');
                if (errorState) setErrorState(null);
              }}
              onUseExample={() => {
                setRawText(BAKERY_EXAMPLE);
                setValidationError('');
                setErrorState(null);
              }}
              validationError={validationError}
              disabled={loading}
            />

            <MaskPreview maskedText={masked.maskedText} items={masked.items} />

            {slowNotice && (
              <Notice
                tone="info"
                message="Waking the server, this can take up to a minute. Please keep this tab open."
              />
            )}

            {errorState && (
              <Notice
                tone="error"
                message={errorState.message}
                actionLabel={errorState.canRetry ? 'Retry' : undefined}
                onAction={errorState.canRetry ? submitReview : undefined}
              />
            )}

            <div className="action-row">
              <span className="point-reason">Nothing is stored on the server.</span>
              <button
                type="button"
                className="btn btn-primary"
                onClick={submitReview}
                disabled={loading || rawText.length > MAX_INPUT_CHARS}
              >
                {loading ? 'Reviewing request...' : 'Review request'}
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

            {recomputeError && <Notice tone="error" message={recomputeError} />}

            <div className="review-toolbar">
              <div className="summary-counts" aria-live="polite">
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
                {recomputing && <span>Updating...</span>}
              </div>
              <span className="point-reason">
                Click any quote to highlight it in the original message.
              </span>
            </div>

            <div className="review-grid">
              <OriginalMessage
                originalText={rawText}
                activeQuotes={activeQuotes}
                maskMap={masked.map}
                onClearHighlight={() => setActiveQuotes([])}
                isOpenMobile={mobileOriginalOpen}
                onToggleMobile={() => setMobileOriginalOpen((prev) => !prev)}
              />

              <div className="right-column">
                <CopyBar briefData={review} maskMap={masked.map} />

                <div className="tabs-bar" role="tablist" aria-label="Review sections">
                  {TABS.map((tab) => {
                    const isSelected = activeTab === tab.id;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        role="tab"
                        id={`tab-${tab.id}`}
                        aria-selected={isSelected}
                        aria-controls={`panel-${tab.id}`}
                        className={`tab-btn${isSelected ? ' active' : ''}`}
                        onClick={() => setActiveTab(tab.id)}
                      >
                        {tab.label}
                      </button>
                    );
                  })}
                </div>

                <div id={`panel-${activeTab}`} role="tabpanel" aria-labelledby={`tab-${activeTab}`}>
                  {activeTab === 'brief' && (
                    <BriefPanel
                      points={review.points}
                      excluded={review.excluded}
                      doneWhen={review.doneWhen}
                      activeQuotes={activeQuotes}
                      onSelectQuote={(quotes) => {
                        setActiveQuotes(quotes);
                        setMobileOriginalOpen(true);
                      }}
                      onUpdateText={handleUpdateText}
                      onChangeLabel={handleChangeLabel}
                      onDelete={handleDeletePoint}
                      onAddPoint={handleAddPoint}
                      onRestoreExcluded={handleRestoreExcluded}
                    />
                  )}
                  {activeTab === 'questions' && (
                    <QuestionList questions={review.questions} work={review.work} />
                  )}
                  {activeTab === 'blockers' && (
                    <BlockerMap
                      questions={review.questions}
                      work={review.work}
                      onAddLink={handleAddLink}
                      onRemoveLink={handleRemoveLink}
                    />
                  )}
                  {activeTab === 'checklist' && (
                    <Checklist
                      checklist={review.checklist}
                      checkedIds={checkedIds}
                      onToggle={handleToggleCheck}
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
