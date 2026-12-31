// Builds work items and default blocking links from the current brief points.
import { PAGE_CONCEPTS, PAGE_TITLES } from '../data/wordLists.js';
import { extractConcepts } from './normalize.js';

const EXPLICIT_SHOP_RE = /\b(?:shop|store|ecommerce|e-commerce|dukaan)\b/i;

// Returns canonical page keys referenced by point.text (falling back to quote only when text names none).
export function extractPageKeysFromPoint(point) {
  const text = point?.text || '';
  const textConcepts = extractConcepts(text);
  const textMatches = PAGE_CONCEPTS.filter((pageKey) => {
    if (!textConcepts.has(pageKey)) return false;
    if (pageKey === 'shop' && !EXPLICIT_SHOP_RE.test(text)) return false;
    return true;
  });
  if (textMatches.length > 0) {
    return textMatches;
  }

  const combined = `${text} ${point?.quote || ''}`;
  const concepts = extractConcepts(combined);
  return PAGE_CONCEPTS.filter((pageKey) => {
    if (!concepts.has(pageKey)) return false;
    if (pageKey === 'shop' && !EXPLICIT_SHOP_RE.test(combined)) return false;
    return true;
  });
}

function getPageConceptsFromPoints(points) {
  const confirmedPages = new Set();
  const allPages = new Set();

  for (const p of points) {
    if (p.label === 'Missing' || p.field === 'contact_method') continue;
    // Keep manually added feature tasks (e.g. "PDF menu download") as their own task row.
    if (p.source === 'user' && p.type === 'feature' && p.field === 'feature') continue;
    for (const pageKey of extractPageKeysFromPoint(p)) {
      allPages.add(pageKey);
      if (p.label === 'Confirmed') confirmedPages.add(pageKey);
    }
  }

  return { confirmedPages, allPages };
}

export function buildWorkItems(points) {
  const { confirmedPages, allPages } = getPageConceptsFromPoints(points);
  const work = [];
  const seenIds = new Set();

  function addWork(item) {
    if (seenIds.has(item.id)) return;
    seenIds.add(item.id);
    work.push(item);
  }

  // Collect custom deliverable pages not covered by the 13 built-in page concepts
  // (for example "food photos page", "courses page", or "events page").
  const customPages = points.filter(
    (p) =>
      (p.label === 'Confirmed' || p.label === 'Unclear') &&
      p.type === 'deliverable' &&
      p.field === 'pages' &&
      extractPageKeysFromPoint(p).length === 0
  );
  const hasConfirmedPage =
    confirmedPages.size >= 1 || customPages.some((p) => p.label === 'Confirmed');

  addWork({
    id: 'layout_nav',
    title: 'Page layout and navigation',
    kind: 'layout',
    canStart: hasConfirmedPage,
  });

  // One work item per mentioned built-in page (Confirmed or Unclear).
  const orderedPages = PAGE_CONCEPTS.filter((key) => allPages.has(key));
  for (const pageKey of orderedPages) {
    addWork({
      id: `page_${pageKey}`,
      title: PAGE_TITLES[pageKey] || `${pageKey} page`,
      kind: 'page',
      pageKey,
      canStart: confirmedPages.has(pageKey),
    });
  }

  // One work item per custom deliverable page (Confirmed or Unclear).
  for (const p of customPages) {
    const title = p.text.replace(/\s*\(unclear\)\s*$/i, '').trim() || 'Custom page';
    addWork({
      id: `page_custom_${p.id}`,
      title,
      kind: 'page',
      pointId: p.id,
      canStart: p.label === 'Confirmed',
    });
  }

  // Include uncertain features and confirmed feature tasks (avoid duplicating pages or general questions).
  for (const p of points) {
    const isConfirmedFeature = p.label === 'Confirmed' && p.type === 'feature';
    if (p.label !== 'Unclear' && !isConfirmedFeature) continue;
    if (
      p.field === 'deadline' ||
      p.field === 'design_style' ||
      p.field === 'text_writer' ||
      p.field === 'photos' ||
      p.field === 'contact_method' ||
      p.field === 'business'
    ) {
      continue;
    }
    if (p.type === 'constraint' && p.field === 'constraint') continue;
    if (p.field === 'pages') continue;
    if (p.type === 'deliverable' && extractPageKeysFromPoint(p).length > 0) continue;

    const title = p.text.replace(/\s*\(unclear\)\s*$/i, '').trim() || 'Feature task';
    addWork({
      id: `feature_${p.id}`,
      title,
      kind: 'feature',
      pointId: p.id,
      canStart: p.label === 'Confirmed',
    });
  }

  addWork({
    id: 'visual_design',
    title: 'Visual design',
    kind: 'design',
    canStart: true,
  });

  addWork({
    id: 'final_schedule',
    title: 'Final schedule',
    kind: 'schedule',
    canStart: true,
  });

  return { work, confirmedPages, allPages };
}

export function buildDefaultLinks(questionDrafts, workItems, points) {
  const links = [];
  const seen = new Set();
  const pageWorkIds = workItems.filter((w) => w.kind === 'page').map((w) => w.id);
  const hasContactPage = workItems.some((w) => w.id === 'page_contact');
  const hasVisualDesign = workItems.some((w) => w.id === 'visual_design');
  const hasFinalSchedule = workItems.some((w) => w.id === 'final_schedule');
  const hasConfirmedPage = workItems.some((w) => w.kind === 'page' && w.canStart);

  function addLink(questionId, workId) {
    if (!workId || !questionId) return;
    const key = `${questionId}::${workId}`;
    if (seen.has(key)) return;
    seen.add(key);
    links.push({ questionId, workId });
  }

  for (const q of questionDrafts) {
    const linkedPoint = q.pointId ? points.find((p) => p.id === q.pointId) : null;
    if (
      q.contradictionType === 'page_count' ||
      linkedPoint?.contradictionType === 'page_count' ||
      /single-page site alongside separate pages/i.test(linkedPoint?.reason || '')
    ) {
      addLink(q.id, 'layout_nav');
      for (const pageWorkId of pageWorkIds) {
        addLink(q.id, pageWorkId);
      }
      continue;
    }

    if (q.field === 'text_writer') {
      // Text writer blocks every content page.
      for (const pageWorkId of pageWorkIds) {
        addLink(q.id, pageWorkId);
      }
    } else if (q.field === 'deadline' && hasFinalSchedule) {
      addLink(q.id, 'final_schedule');
    } else if (q.field === 'contact_method' && hasContactPage) {
      addLink(q.id, 'page_contact');
    } else if (q.field === 'design_style' && hasVisualDesign) {
      addLink(q.id, 'visual_design');
    } else if (q.field === 'pages' && !hasConfirmedPage) {
      const point = points.find((p) => p.id === q.pointId);
      const customWorkId = q.pointId ? `page_custom_${q.pointId}` : '';
      const pageMatches = point ? extractPageKeysFromPoint(point) : [];
      if (customWorkId && workItems.some((w) => w.id === customWorkId)) {
        addLink(q.id, customWorkId);
      } else if (
        pageMatches.length === 1 &&
        workItems.some((w) => w.id === `page_${pageMatches[0]}`)
      ) {
        addLink(q.id, `page_${pageMatches[0]}`);
      } else {
        addLink(q.id, 'layout_nav');
      }
    } else if (q.pointId) {
      const ownWorkId = `feature_${q.pointId}`;
      const customPageId = `page_custom_${q.pointId}`;
      if (workItems.some((w) => w.id === customPageId)) {
        addLink(q.id, customPageId);
      } else if (workItems.some((w) => w.id === ownWorkId)) {
        addLink(q.id, ownWorkId);
      } else {
        // Check if this unclear point is itself a built-in page (e.g., unclear "gallery").
        const point = points.find((p) => p.id === q.pointId);
        if (point) {
          for (const key of extractPageKeysFromPoint(point)) {
            if (workItems.some((w) => w.id === `page_${key}`)) {
              addLink(q.id, `page_${key}`);
            }
          }
        }
      }
    }
  }

  return links;
}

export function applyBlockersToWork(workItems, questions, links) {
  const validQuestionIds = new Set(questions.map((q) => q.id));
  const validWorkIds = new Set(workItems.map((w) => w.id));
  const blockedWorkIds = new Set();

  for (const link of links) {
    if (validQuestionIds.has(link.questionId) && validWorkIds.has(link.workId)) {
      blockedWorkIds.add(link.workId);
    }
  }

  return workItems.map((w) => {
    const isBlocked = blockedWorkIds.has(w.id);
    // Keep layout_nav unable to start when zero pages are Confirmed.
    const canStart = w.kind === 'layout' ? w.canStart && !isBlocked : !isBlocked;
    return {
      id: w.id,
      title: w.title,
      canStart,
    };
  });
}
