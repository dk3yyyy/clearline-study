/* Progress store merging.
   Every tab keeps its own in-memory copy of the store and writes the whole
   object back on every change. With two tabs open, the second tab's answers
   were erased by the first tab's next save. Merge on write instead of
   overwriting, keeping the newest answer per question and the union of the
   rest.
   No DOM and no storage, so tests/store.test.mjs can import this directly. */

const timeOf = (entry) => Date.parse(entry?.at || entry?.date || '') || 0;

export function mergeStore(local, remote) {
  const mine = local || {};
  const theirs = remote || {};

  const answers = { ...(theirs.answers || {}) };
  for (const [id, entry] of Object.entries(mine.answers || {})) {
    const other = answers[id];
    if (!other) { answers[id] = entry; continue; }
    if (timeOf(entry) >= timeOf(other)) answers[id] = entry;
  }

  const attemptsById = new Map();
  const remoteAttempts = Array.isArray(theirs.attempts) ? theirs.attempts : [];
  const localAttempts = Array.isArray(mine.attempts) ? mine.attempts : [];
  for (const attempt of [...remoteAttempts, ...localAttempts]) {
    if (attempt?.id) attemptsById.set(attempt.id, attempt);
  }
  const attempts = [...attemptsById.values()]
    .sort((a, b) => timeOf(b) - timeOf(a))
    .slice(0, 50);

  const seenReports = new Set();
  const clearedAt = Math.max(
    Date.parse(mine.reportsClearedAt || '') || 0,
    Date.parse(theirs.reportsClearedAt || '') || 0
  );
  const reports = [...(Array.isArray(mine.reports) ? mine.reports : []), ...(Array.isArray(theirs.reports) ? theirs.reports : [])]
    .filter((report) => {
      if (!report || timeOf(report) <= clearedAt) return false;
      const key = `${report.questionId}|${report.at}`;
      if (seenReports.has(key)) return false;
      seenReports.add(key);
      return true;
    })
    .sort((a, b) => timeOf(b) - timeOf(a));

  return {
    ...theirs,
    ...mine,
    answers,
    attempts,
    reports,
    reportsClearedAt: clearedAt ? new Date(clearedAt).toISOString() : '',
    studied: mergeFlags(mine.studied, theirs.studied, mine.studiedAt, theirs.studiedAt),
    studiedAt: mergeStamps(mine.studiedAt, theirs.studiedAt),
    checklist: mergeFlags(mine.checklist, theirs.checklist, mine.checklistAt, theirs.checklistAt),
    checklistAt: mergeStamps(mine.checklistAt, theirs.checklistAt)
  };
}

// studied and checklist are plain { id: boolean } maps. Each tab stamps the key
// it changes in studiedAt / checklistAt, so a stale "false" held in one tab can
// no longer clear a newer "true" set in another. Without stamps on either side
// the saving tab still wins, as before.
function mergeFlags(mine, theirs, mineAt, theirsAt) {
  const out = { ...(theirs || {}) };
  for (const [key, value] of Object.entries(mine || {})) {
    if (!(key in out)) { out[key] = value; continue; }
    const a = Date.parse(mineAt?.[key] || '') || 0;
    const b = Date.parse(theirsAt?.[key] || '') || 0;
    if (a >= b) out[key] = value;
  }
  return out;
}

function mergeStamps(mine, theirs) {
  const out = { ...(theirs || {}) };
  for (const [key, value] of Object.entries(mine || {})) {
    if ((Date.parse(value || '') || 0) >= (Date.parse(out[key] || '') || 0)) out[key] = value;
  }
  return out;
}
