// Formats Brief, Questions, and Everything as plain text for WhatsApp/email with placeholders restored.
import { restorePlaceholders } from './mask.js';

function restore(text, map) {
  return restorePlaceholders(text || '', map);
}

function formatPointExportLine(point, maskMap) {
  const text = restore(point.text, maskMap);
  if (point.editedByUser && point.quote) {
    return `- ${text} (Edited by you; original client quote: "${restore(point.quote, maskMap)}")`;
  }
  if (point.quote) {
    return `- ${text} ("${restore(point.quote, maskMap)}")`;
  }
  return `- ${text} (Added by you)`;
}

export function formatBriefText(
  { points = [], excluded = [], work = [], doneWhen = [] },
  maskMap = {},
  originalText = ''
) {
  const confirmed = points.filter((p) => p.label === 'Confirmed');
  const unclear = points.filter((p) => p.label === 'Unclear');
  const missing = points.filter((p) => p.label === 'Missing');
  const canStart = work.filter((w) => w.canStart);

  const lines = ['BRIEF SUMMARY'];

  lines.push('', 'CONFIRMED');
  if (confirmed.length === 0) {
    lines.push('- None yet (To be confirmed)');
  } else {
    confirmed.forEach((p) => lines.push(formatPointExportLine(p, maskMap)));
  }

  lines.push('', 'UNCLEAR (To be confirmed)');
  if (unclear.length === 0) {
    lines.push('- None');
  } else {
    unclear.forEach((p) => lines.push(formatPointExportLine(p, maskMap)));
  }

  lines.push('', 'MISSING (To be confirmed)');
  if (missing.length === 0) {
    lines.push('- None');
  } else {
    missing.forEach((p) => {
      lines.push(`- ${restore(p.text, maskMap)} — To be confirmed`);
    });
  }

  if (excluded.length > 0) {
    lines.push('', 'EXCLUDED');
    excluded.forEach((ex) => {
      const q = ex.quote ? ` ("${restore(ex.quote, maskMap)}")` : '';
      lines.push(`- ${restore(ex.text, maskMap)}${q}`);
    });
  }

  if (canStart.length > 0) {
    lines.push('', 'CAN START NOW');
    canStart.forEach((w) => lines.push(`- ${w.title}`));
  }

  if (doneWhen.length > 0) {
    lines.push('', 'DONE WHEN');
    doneWhen.forEach((line) => lines.push(`- ${restore(line, maskMap)}`));
  }

  const trimmedOriginal = (originalText || '').trim();
  if (trimmedOriginal) {
    lines.push('', 'ORIGINAL REQUEST', restore(trimmedOriginal, maskMap));
  }

  return lines.join('\n');
}

export function formatQuestionsText({ questions = [] }, maskMap = {}) {
  const lines = ['QUESTIONS FOR THE CLIENT'];
  if (questions.length === 0) {
    lines.push('', 'No open questions right now.');
    return lines.join('\n');
  }
  lines.push('');
  questions.forEach((q, idx) => {
    lines.push(`${idx + 1}. ${restore(q.text, maskMap)}`);
  });
  return lines.join('\n');
}

export function formatChecklistText({ checklist = [] }, maskMap = {}) {
  const ready = checklist.filter((c) => c.group === 'ready');
  const waiting = checklist.filter((c) => c.group === 'waiting');
  const lines = ['CHECKLIST'];

  lines.push('', 'Can start now:');
  if (ready.length === 0) {
    lines.push('- Nothing unlocked yet');
  } else {
    ready.forEach((item) => lines.push(`- [ ] ${restore(item.text, maskMap)}`));
  }

  lines.push('', 'Waiting for an answer:');
  if (waiting.length === 0) {
    lines.push('- None');
  } else {
    waiting.forEach((item) => lines.push(`- [ ] ${restore(item.text, maskMap)}`));
  }

  return lines.join('\n');
}

export function formatEverythingText(briefData, maskMap = {}, originalText = '') {
  return [
    formatBriefText(briefData, maskMap, originalText),
    '',
    '---',
    '',
    formatQuestionsText(briefData, maskMap),
    '',
    '---',
    '',
    formatChecklistText(briefData, maskMap),
  ].join('\n');
}
