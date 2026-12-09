
// Mobilitäts- und Trainings-Checklisten.
//
// before: vor dem Training
// after: nach dem Training
// recovery: Recovery Day
//
// Die bestehenden 15 Übungen bleiben erhalten.
// Dumbbell Lunges werden separat für Recovery geführt.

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

// Recovery-Übungen.
// n bleibt null, bis deine ursprüngliche Wiederholungszahl
// bzw. dein ursprüngliches Trainingsschema bestätigt ist.
export const RECOVERY_EXERCISES = [
  {
    id: 16,
    kind: 'reps',
    n: null,
    sides: true,
    name: 'Dumbbell Lunges',
    description: 'Ausfallschritte mit Kurzhanteln',
  },
];

export const PHASES = ['before', 'after', 'recovery'];

export const STORE_KEY = 'runanalytics.mobility.v2';

export const EXERCISES_BY_PHASE = {
  before: EXERCISES,
  after: EXERCISES,
  recovery: RECOVERY_EXERCISES,
};

export const phaseExercises = (phase) =>
  EXERCISES_BY_PHASE[phase] || EXERCISES;

export const itemKeys = (exercise) =>
  exercise.sides
    ? [`${exercise.id}:r`, `${exercise.id}:l`]
    : [String(exercise.id)];

export const isDone = (exercise, checked) =>
  itemKeys(exercise).every((key) => checked.includes(key));

export const countDone = (checked, exercises = EXERCISES) =>
  exercises.filter((exercise) => isDone(exercise, checked)).length;

export function loadMobility(storage = globalThis.localStorage) {
  try {
    return JSON.parse(storage.getItem(STORE_KEY)) || {};
  } catch {
    return {};
  }
}

export function saveMobility(data, storage = globalThis.localStorage) {
  try {
    storage.setItem(STORE_KEY, JSON.stringify(data));
  } catch {
    // Beispielsweise privater Browsermodus oder voller Speicher.
  }
}

export const checkedFor = (data, runId, phase) =>
  (data[String(runId)] && data[String(runId)][phase]) || [];

export function setChecked(data, runId, phase, key, value) {
  const current = new Set(checkedFor(data, runId, phase));

  if (value) {
    current.add(key);
  } else {
    current.delete(key);
  }

  const entry = {
    before: [],
    after: [],
    recovery: [],
    ...(data[String(runId)] || {}),
    [phase]: [...current],
  };

  return {
    ...data,
    [String(runId)]: entry,
  };
}

export function resetPhase(data, runId, phase) {
  const entry = {
    before: [],
    after: [],
    recovery: [],
    ...(data[String(runId)] || {}),
    [phase]: [],
  };

  return {
    ...data,
    [String(runId)]: entry,
  };
}
