// Mobilitäts-Checklisten: 15 Übungen, je 10 Wiederholungen bzw. 10 Sekunden, vor und nach jedem Workout.
// sides: true → rechts und links werden getrennt abgehakt; die Übung zählt erst, wenn beide Seiten erledigt sind.
export const EXERCISES = [
  { id: 1, kind: 'reps', n: 10, sides: true },
  { id: 2, kind: 'reps', n: 10, sides: true },
  { id: 3, kind: 'reps', n: 10 },
  { id: 4, kind: 'reps', n: 10 },
  { id: 5, kind: 'seconds', n: 10 },
  { id: 6, kind: 'seconds', n: 10 },
  { id: 7, kind: 'seconds', n: 10 },
  { id: 8, kind: 'seconds', n: 10 },
  { id: 9, kind: 'reps', n: 10 },
  { id: 10, kind: 'reps', n: 10, sides: true },
  { id: 11, kind: 'seconds', n: 10 },
  { id: 12, kind: 'seconds', n: 10 },
  { id: 13, kind: 'seconds', n: 10 },
  { id: 14, kind: 'seconds', n: 10 },
  { id: 15, kind: 'seconds', n: 10 },
];
export const PHASES = ['before', 'after'];
export const STORE_KEY = 'runanalytics.mobility.v1';

export const itemKeys = (ex) => (ex.sides ? [`${ex.id}:r`, `${ex.id}:l`] : [String(ex.id)]);
export const isDone = (ex, checked) => itemKeys(ex).every((k) => checked.includes(k));
export const countDone = (checked) => EXERCISES.filter((ex) => isDone(ex, checked)).length;

export function loadMobility(storage = globalThis.localStorage) {
  try { return JSON.parse(storage.getItem(STORE_KEY)) || {}; } catch { return {}; }
}
export function saveMobility(data, storage = globalThis.localStorage) {
  try { storage.setItem(STORE_KEY, JSON.stringify(data)); } catch { /* privater Modus */ }
}

export const checkedFor = (data, runId, phase) => (data[String(runId)] && data[String(runId)][phase]) || [];

/** Setzt/entfernt einen Haken und gibt die neuen Daten zurück (ohne die alten zu verändern). */
export function setChecked(data, runId, phase, key, value) {
  const cur = new Set(checkedFor(data, runId, phase));
  if (value) cur.add(key); else cur.delete(key);
  const entry = { before: [], after: [], ...(data[String(runId)] || {}), [phase]: [...cur] };
  return { ...data, [String(runId)]: entry };
}

export function resetPhase(data, runId, phase) {
  const entry = { before: [], after: [], ...(data[String(runId)] || {}), [phase]: [] };
  return { ...data, [String(runId)]: entry };
}
