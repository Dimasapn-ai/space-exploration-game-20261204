// log.js — the discovery log: the pilot's record of what was found.
// One job: keep timestamped entries and hand them to the renderer.

export function createLog() {
  return {
    entries: [],   // { time, text, kind } — kind: info | discovery | warning | good
    maxEntries: 9,
  };
}

export function addLog(log, missionTime, text, kind) {
  log.entries.push({ time: missionTime, text, kind: kind || 'info' });
  if (log.entries.length > log.maxEntries) {
    log.entries.splice(0, log.entries.length - log.maxEntries);
  }
}

export function formatClock(seconds) {
  const s = Math.max(0, Math.floor(seconds));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `T+${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
}
