// Builds work items and default blocking links from the current brief points.
import { PAGE_CONCEPTS, PAGE_TITLES } from '../data/wordLists.js';
import { extractConcepts } from './normalize.js';

function getPageConceptsFromPoints(points) {
  const confirmedPages = new Set();
  const allPages = new Set();

  for (const p of points) {
    if (p.label === 'Missing' || p.field === 'contact_method') continue;
    const concepts = extractConcepts(`${p.text || ''} ${p.quote || ''}`);
    for (const pageKey of PAGE_CONCEPTS) {
      if (concepts.has(pageKey)) {
        // Only treat non-contact concepts as pages if they're page-type points or explicit page names.
        if (
          p.field === 'pages' ||
          p.type === 'deliverable' ||
          pageKey === 'contact' ||
          pageKey === 'menu' ||
          pageKey === 'gallery' ||
          pageKey === 'blog' ||
          pageKey === 'about' ||
          pageKey === 'services' ||
          pageKey === 'home' ||
          pageKey === 'faq' ||
          pageKey === 'portfolio' ||
          pageKey === 'pricing' ||
          pageKey === 'careers' ||
          pageKey === 'testimonials' ||
          pageKey === 'shop'
        ) {
          // Do not create a separate "Shop page" if the point is purely a vague feature like "online ordering".
          if (
            pageKey === 'shop' &&
            !/\b(?:shop|store|ecommerce|e-commerce|dukaan)\b/i.test(
              `${p.text || ''} ${p.quote || ''}`
            )
          ) {
            continue;
          }
          allPages.add(pageKey);
          if (p.label === 'Confirmed') confirmedPages.add(pageKey);
        }
      }
    }
  }

  return { confirmedPages, allPages };
}

function isPagePoint(point) {
  if (point.field === 'pages') return true;
  if (point.type === 'deliverable') {
    const concepts = extractConcepts(`${point.text || ''} ${point.quote || ''}`);
    return PAGE_CONCEPTS.some((k) => concepts.has(k));
  }
  return false;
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

  addWork({
    id: 'layout_nav',
    title: 'Page layout and navigation',
    kind: 'layout',
    canStart: confirmedPages.size >= 1,
  });

  // One work item per mentioned page (Confirmed or Unclear).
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

  // One work item per uncertain feature point (avoid duplicating page work items).
  for (const p of points) {
    if (p.label !== 'Unclear') continue;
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
    if (p.field === 'pages') continue;
    if (isPagePoint(p) && p.type === 'deliverable') continue;

    const title = p.text.replace(/\s*\(unclear\)\s*$/i, '').trim() || 'Uncertain feature';
    addWork({
      id: `feature_${p.id}`,
      title,
      kind: 'feature',
      pointId: p.id,
      canStart: false,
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
  const hasConfirmedPage = points.some(
    (p) =>
      p.label === 'Confirmed' &&
      PAGE_CONCEPTS.some((k) => extractConcepts(`${p.text || ''} ${p.quote || ''}`).has(k))
  );

  function addLink(questionId, workId) {
    if (!workId || !questionId) return;
    const key = `${questionId}::${workId}`;
    if (seen.has(key)) return;
    seen.add(key);
    links.push({ questionId, workId });
  }

  for (const q of questionDrafts) {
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
      const pageMatches = point
        ? PAGE_CONCEPTS.filter((k) =>
            extractConcepts(`${point.text || ''} ${point.quote || ''}`).has(k)
          )
        : [];
      if (pageMatches.length === 1 && workItems.some((w) => w.id === `page_${pageMatches[0]}`)) {
        addLink(q.id, `page_${pageMatches[0]}`);
      } else {
        addLink(q.id, 'layout_nav');
      }
    } else if (q.pointId) {
      const ownWorkId = `feature_${q.pointId}`;
      if (workItems.some((w) => w.id === ownWorkId)) {
        addLink(q.id, ownWorkId);
      } else {
        // Check if this unclear point is itself a page (e.g., unclear "gallery").
        const point = points.find((p) => p.id === q.pointId);
        if (point) {
          const concepts = extractConcepts(`${point.text || ''} ${point.quote || ''}`);
          for (const key of PAGE_CONCEPTS) {
            if (concepts.has(key) && workItems.some((w) => w.id === `page_${key}`)) {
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
