// Custom hook managing BriefReady request masking, review API calls, edits, and recomputation.
import { useEffect, useMemo, useRef, useState } from 'react';
import { BAKERY_EXAMPLE, MAX_INPUT_CHARS } from '../components/RequestInput.jsx';
import { maskSensitive, restorePlaceholders } from '../lib/mask.js';
import { extractLinksFromQuestions, inferPointField } from '../lib/pointHelpers.js';
import { requestRecompute, requestReview, warmServer } from '../api/reviewApi.js';

export function useBriefReview() {
  const [rawText, setRawText] = useState('');
  const [validationError, setValidationError] = useState('');
  const [loading, setLoading] = useState(false);
  const [slowNotice, setSlowNotice] = useState(false);
  const [errorState, setErrorState] = useState(null);

  const [review, setReview] = useState(null);
  const [extraMaskMap, setExtraMaskMap] = useState({});
  const [checkedIds, setCheckedIds] = useState({});
  const [recomputing, setRecomputing] = useState(false);
  const [recomputeError, setRecomputeError] = useState('');
  const [hasCustomLinks, setHasCustomLinks] = useState(false);

  const reviewReqSeqRef = useRef(0);
  const recomputeReqSeqRef = useRef(0);
  const reviewAbortRef = useRef(null);
  const slowTimerRef = useRef(null);

  const masked = useMemo(() => maskSensitive(rawText), [rawText]);
  const maskMap = useMemo(() => ({ ...masked.map, ...extraMaskMap }), [masked.map, extraMaskMap]);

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
    const controller = import.meta.env.MODE === 'test' ? null : new AbortController();
    if (controller) {
      warmServer(controller.signal);
    }
    return () => {
      controller?.abort();
      if (reviewAbortRef.current) reviewAbortRef.current.abort();
      if (slowTimerRef.current) clearTimeout(slowTimerRef.current);
    };
  }, []);

  function updateRawText(nextText) {
    setRawText(nextText);
    if (validationError) setValidationError('');
    if (errorState) setErrorState(null);
  }

  function useExample(sampleText = BAKERY_EXAMPLE) {
    setRawText(typeof sampleText === 'string' ? sampleText : BAKERY_EXAMPLE);
    setValidationError('');
    setErrorState(null);
  }

  async function submitReview() {
    if (loading) return false;
    setErrorState(null);

    if (rawText.trim().length === 0) {
      setValidationError('Please paste a client message before reviewing.');
      return false;
    }
    if (rawText.length > MAX_INPUT_CHARS) {
      setValidationError(`Message exceeds the ${MAX_INPUT_CHARS} character limit.`);
      return false;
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
      if (reviewReqSeqRef.current === reqId) setSlowNotice(true);
    }, 5000);

    try {
      // Only send maskedText; rawText never leaves the browser.
      const data = await requestReview(masked.maskedText, controller.signal);
      if (reviewReqSeqRef.current !== reqId) return false;

      setReview({
        mode: data.mode || 'full',
        provider: data.provider || '',
        notice: data.notice || '',
        points: data.points || [],
        excluded: data.excluded || [],
        questions: data.questions || [],
        work: data.work || [],
        checklist: data.checklist || [],
        doneWhen: data.doneWhen || [],
      });
      setExtraMaskMap({});
      setCheckedIds({});
      setRecomputeError('');
      setHasCustomLinks(false);
      return true;
    } catch (err) {
      if (err?.name === 'AbortError' || reviewReqSeqRef.current !== reqId) return false;
      setErrorState({
        message: err?.isNetworkOrWake
          ? 'Waking the server, this can take up to a minute. Your message is safe.'
          : err?.message || 'Could not review this request. Please try again.',
        canRetry: true,
      });
      return false;
    } finally {
      if (reviewReqSeqRef.current === reqId) {
        if (slowTimerRef.current) clearTimeout(slowTimerRef.current);
        setSlowNotice(false);
        setLoading(false);
      }
    }
  }

  function maskPayloadBeforeSend(nextPoints, nextExcluded) {
    let workingMap = { ...maskMap };
    const additions = {};

    const maskField = (value) => {
      if (typeof value !== 'string' || !value) return value;
      const res = maskSensitive(value, workingMap);
      if (Object.keys(res.mapAdditions).length > 0) {
        workingMap = res.map;
        Object.assign(additions, res.mapAdditions);
      }
      return res.maskedText;
    };

    const safePoints = nextPoints.map((p) => ({
      ...p,
      text: maskField(p.text),
      quote: maskField(p.quote),
      quotes: Array.isArray(p.quotes) ? p.quotes.map(maskField) : p.quotes,
      reason: maskField(p.reason),
      ...(p.questionText ? { questionText: maskField(p.questionText) } : {}),
    }));

    const safeExcluded = nextExcluded.map((ex) => ({
      ...ex,
      text: maskField(ex.text),
      quote: maskField(ex.quote),
      reason: maskField(ex.reason),
    }));

    return { safePoints, safeExcluded, additions };
  }

  async function runRecompute(nextPoints, nextExcluded, nextLinks = null) {
    if (!review) return;
    const seq = recomputeReqSeqRef.current + 1;
    recomputeReqSeqRef.current = seq;
    setRecomputing(true);
    setRecomputeError('');

    const { safePoints, safeExcluded, additions } = maskPayloadBeforeSend(nextPoints, nextExcluded);
    if (Object.keys(additions).length > 0) {
      setExtraMaskMap((prev) => ({ ...prev, ...additions }));
    }

    // Keep user edits immediately so they are never overwritten or lost.
    setReview((prev) => (prev ? { ...prev, points: safePoints, excluded: safeExcluded } : prev));

    try {
      const updated = await requestRecompute({
        points: safePoints,
        excluded: safeExcluded,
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
      if (recomputeReqSeqRef.current === seq) setRecomputing(false);
    }
  }

  function getPreservedLinks() {
    return hasCustomLinks ? extractLinksFromQuestions(review?.questions) : null;
  }

  function hasPointTextChanged(point, nextText) {
    const cleaned = (nextText || '').trim();
    const rawPrev = (point.text || '').trim();
    const restoredPrev = restorePlaceholders(rawPrev, maskMap).trim();
    return cleaned !== rawPrev && cleaned !== restoredPrev;
  }

  function updatePointText(pointId, text) {
    if (!review) return;
    const cleaned = (text || '').trim();
    const nextPoints = review.points.map((p) => {
      if (p.id !== pointId) return p;
      const textChanged = hasPointTextChanged(p, cleaned);
      return {
        ...p,
        text: textChanged ? cleaned : p.text,
        source: 'user',
        ...(p.editedByUser || textChanged ? { editedByUser: true } : {}),
      };
    });
    runRecompute(nextPoints, review.excluded, getPreservedLinks());
  }

  function isUnansweredMissing(point, nextText) {
    const cleaned = (nextText || '').trim();
    const hasQuote = Boolean((point.quote || '').trim());
    if (point.label !== 'Missing' || hasQuote) return false;
    return !cleaned || cleaned.toLowerCase() === (point.text || '').trim().toLowerCase();
  }

  function updatePoint(pointId, { text, label }) {
    if (!review) return;
    const cleaned = (text || '').trim();
    const nextPoints = review.points.map((p) => {
      if (p.id !== pointId) return p;
      // Never allow confirming an unanswered Missing prompt without a real user answer.
      if (label === 'Confirmed' && isUnansweredMissing(p, cleaned)) {
        return p;
      }
      const textChanged = hasPointTextChanged(p, cleaned);
      return {
        ...p,
        text: textChanged ? cleaned : p.text,
        label,
        source: 'user',
        needsReview: false,
        reason: label === 'Confirmed' ? '' : p.reason,
        ...(p.editedByUser || textChanged ? { editedByUser: true } : {}),
      };
    });
    runRecompute(nextPoints, review.excluded, getPreservedLinks());
  }

  function changePointLabel(pointId, label) {
    if (!review) return;
    let blocked = false;
    const nextPoints = review.points.map((p) => {
      if (p.id !== pointId) return p;
      if (label === 'Confirmed' && p.label === 'Missing' && !(p.quote || '').trim()) {
        blocked = true;
        return p;
      }
      return {
        ...p,
        label,
        source: 'user',
        needsReview: false,
        reason: label === 'Confirmed' ? '' : p.reason,
      };
    });
    if (blocked) return;
    runRecompute(nextPoints, review.excluded, getPreservedLinks());
  }

  function deletePoint(pointId) {
    if (!review) return;
    const nextPoints = review.points.filter((p) => p.id !== pointId);
    runRecompute(nextPoints, review.excluded, getPreservedLinks());
  }

  function addPoint({ text, type, field, label }) {
    if (!review) return;
    const nextPoint = {
      id: `user_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
      type,
      field: field || inferPointField(type, text),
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

  function restoreExcluded(exId) {
    if (!review) return;
    const target = review.excluded.find((e) => e.id === exId);
    if (!target) return;
    const nextExcluded = review.excluded.filter((e) => e.id !== exId);
    const inferredField = inferPointField('deliverable', `${target.text} ${target.quote || ''}`);
    const restoredPoint = {
      id: `restored_${Date.now()}`,
      type: inferredField === 'pages' ? 'deliverable' : 'feature',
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

  function updateQuestion(questionId, nextText) {
    if (!review) return;
    const cleaned = (nextText || '').trim();
    if (!cleaned) return;
    const targetQ = review.questions.find((q) => q.id === questionId);
    if (!targetQ || !targetQ.pointId) return;

    const nextPoints = review.points.map((p) => {
      if (p.id !== targetQ.pointId) return p;
      const isCustomAddedQuestion = p.source === 'user' && p.label === 'Missing' && !p.quote;
      return {
        ...p,
        questionText: cleaned,
        ...(isCustomAddedQuestion ? { text: cleaned } : {}),
      };
    });
    runRecompute(nextPoints, review.excluded, getPreservedLinks());
  }

  function deleteQuestion(questionId) {
    if (!review) return;
    const targetQ = review.questions.find((q) => q.id === questionId);
    if (!targetQ || !targetQ.pointId) return;

    const targetPoint = review.points.find((p) => p.id === targetQ.pointId);
    const isCustomAddedQuestion =
      targetPoint &&
      targetPoint.source === 'user' &&
      targetPoint.label === 'Missing' &&
      !targetPoint.quote;

    const nextPoints = isCustomAddedQuestion
      ? review.points.filter((p) => p.id !== targetQ.pointId)
      : review.points.map((p) =>
          p.id === targetQ.pointId ? { ...p, questionDismissed: true } : p
        );

    const nextLinks = hasCustomLinks
      ? extractLinksFromQuestions(review.questions).filter((l) => l.questionId !== questionId)
      : null;

    runRecompute(nextPoints, review.excluded, nextLinks);
  }

  function applyOptimisticLinks(nextLinks) {
    const blocksByQ = new Map();
    for (const l of nextLinks) {
      if (!blocksByQ.has(l.questionId)) blocksByQ.set(l.questionId, []);
      blocksByQ.get(l.questionId).push(l.workId);
    }
    setReview((prev) =>
      prev
        ? {
            ...prev,
            questions: prev.questions.map((q) => ({
              ...q,
              blocks: blocksByQ.get(q.id) || [],
            })),
          }
        : prev
    );
  }

  function addBlockerLink(questionId, workId) {
    if (!review) return;
    const links = extractLinksFromQuestions(review.questions);
    if (links.some((l) => l.questionId === questionId && l.workId === workId)) return;
    links.push({ questionId, workId });
    setHasCustomLinks(true);
    applyOptimisticLinks(links);
    runRecompute(review.points, review.excluded, links);
  }

  function removeBlockerLink(questionId, workId) {
    if (!review) return;
    const links = extractLinksFromQuestions(review.questions).filter(
      (l) => !(l.questionId === questionId && l.workId === workId)
    );
    setHasCustomLinks(true);
    applyOptimisticLinks(links);
    runRecompute(review.points, review.excluded, links);
  }

  function setQuestionLinks(questionId, workIds) {
    if (!review) return;
    const otherLinks = extractLinksFromQuestions(review.questions).filter(
      (l) => l.questionId !== questionId
    );
    const seen = new Set();
    const updatedForQuestion = [];
    for (const workId of workIds) {
      if (!workId || seen.has(workId)) continue;
      seen.add(workId);
      updatedForQuestion.push({ questionId, workId });
    }
    const nextLinks = [...otherLinks, ...updatedForQuestion];
    setHasCustomLinks(true);
    applyOptimisticLinks(nextLinks);
    runRecompute(review.points, review.excluded, nextLinks);
  }

  function setWorkLinks(workId, questionIds) {
    if (!review) return;
    const otherLinks = extractLinksFromQuestions(review.questions).filter(
      (l) => l.workId !== workId
    );
    const seen = new Set();
    const updatedForWork = [];
    for (const questionId of questionIds) {
      if (!questionId || seen.has(questionId)) continue;
      seen.add(questionId);
      updatedForWork.push({ questionId, workId });
    }
    const nextLinks = [...otherLinks, ...updatedForWork];
    setHasCustomLinks(true);
    applyOptimisticLinks(nextLinks);
    runRecompute(review.points, review.excluded, nextLinks);
  }

  function toggleChecklistItem(itemId) {
    setCheckedIds((prev) => ({ ...prev, [itemId]: !prev[itemId] }));
  }

  function resetReview() {
    if (reviewAbortRef.current) reviewAbortRef.current.abort();
    setReview(null);
    setExtraMaskMap({});
    setCheckedIds({});
    setRecomputeError('');
    setErrorState(null);
    setRawText('');
    setValidationError('');
    setHasCustomLinks(false);
  }

  return {
    rawText,
    masked,
    maskMap,
    validationError,
    loading,
    slowNotice,
    errorState,
    review,
    checkedIds,
    recomputing,
    recomputeError,
    updateRawText,
    useExample,
    submitReview,
    updatePointText,
    updatePoint,
    changePointLabel,
    deletePoint,
    addPoint,
    restoreExcluded,
    updateQuestion,
    deleteQuestion,
    addBlockerLink,
    removeBlockerLink,
    setQuestionLinks,
    setWorkLinks,
    toggleChecklistItem,
    resetReview,
  };
}
