// Builds a tickable checklist separating work that can start now from work waiting on answers.
export function buildChecklist(work, questions) {
  const blockersByWork = new Map();
  for (const q of questions) {
    for (const workId of q.blocks || []) {
      if (!blockersByWork.has(workId)) blockersByWork.set(workId, []);
      blockersByWork.get(workId).push(q.text);
    }
  }

  const checklist = [];
  for (const item of work) {
    const waitingOn = blockersByWork.get(item.id) || [];
    checklist.push({
      id: `chk_${item.id}`,
      workId: item.id,
      text: item.title,
      group: item.canStart ? 'ready' : 'waiting',
      blockedBy: waitingOn,
    });
  }

  return checklist;
}
