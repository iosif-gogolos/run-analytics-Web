
import { t } from '../i18n/index.js';

import {
  EXERCISES,
  RECOVERY_EXERCISES,
  PHASES,
  phaseExercises,
  itemKeys,
  isDone,
  countDone,
  loadMobility,
  saveMobility,
  checkedFor,
  setChecked,
  resetPhase,
} from '../core/mobility.js';

import { $ } from './dom.js';

let mobilityData = loadMobility();
let selectedRunId = null;
let currentRuns = [];

const PHASE_CONFIG = {
  before: {
    target: 'mobBefore',
    title: 'Vor dem Training',
    description: 'Mobilisierung und Vorbereitung',
  },
  after: {
    target: 'mobAfter',
    title: 'Nach dem Training',
    description: 'Dehnen und Beweglichkeit',
  },
  recovery: {
    target: 'mobRecovery',
    title: 'Recovery Day',
    description: 'Aktive Regeneration und Kraftkontrolle',
  },
};

function escapeHTML(value) {
  return String(value ?? '').replace(/[&<>"']/g, (char) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#039;',
  })[char]);
}

function exerciseTitle(exercise, phase) {
  if (exercise.name) return exercise.name;

  return t(`mob.exercise.${exercise.id}`);
}

function exerciseDescription(exercise) {
  return exercise.description
    ? `<p class="muted">${escapeHTML(exercise.description)}</p>`
    : '';
}

function renderExercise(exercise, phase, checked) {
  const keys = itemKeys(exercise);
  const completed = isDone(exercise, checked);

  const title = exerciseTitle(exercise, phase);

  const target = exercise.n == null
    ? 'Ziel individuell festlegen'
    : exercise.kind === 'seconds'
      ? `${exercise.n} Sekunden`
      : `${exercise.n} Wiederholungen`;

  const controls = keys.map((key, index) => {
    const side = keys.length > 1
      ? (index === 0 ? 'Rechts' : 'Links')
      : title;

    const isChecked = checked.includes(key);

    return `
      <label class="mob-check">
        <input
          type="checkbox"
          data-mob-phase="${phase}"
          data-mob-key="${escapeHTML(key)}"
          ${isChecked ? 'checked' : ''}
        >
        <span>${escapeHTML(side)}</span>
      </label>
    `;
  }).join('');

  return `
    <article class="mob-exercise ${completed ? 'is-done' : ''}">
      <div class="mob-exercise-main">
        <strong>${escapeHTML(title)}</strong>
        <span class="muted">${escapeHTML(target)}</span>
        ${exerciseDescription(exercise)}
      </div>
      <div class="mob-exercise-controls">
        ${controls}
      </div>
    </article>
  `;
}

function renderPhase(phase) {
  const config = PHASE_CONFIG[phase];
  const container = document.getElementById(config.target);

  if (!container) return;

  const runId = selectedRunId ?? 'general';
  const exercises = phaseExercises(phase);
  const checked = checkedFor(mobilityData, runId, phase);

  const done = countDone(checked, exercises);
  const total = exercises.length;
  const percent = total ? Math.round((done / total) * 100) : 0;

  container.innerHTML = `
    <div class="mob-heading">
      <div>
        <h3>${escapeHTML(config.title)}</h3>
        <p class="muted">${escapeHTML(config.description)}</p>
      </div>
      <span class="mob-progress">${done}/${total}</span>
    </div>

    <div
      class="mob-progress-track"
      role="progressbar"
      aria-valuenow="${percent}"
      aria-valuemin="0"
      aria-valuemax="100"
    >
      <div class="mob-progress-fill" style="width:${percent}%"></div>
    </div>

    <div class="mob-exercises">
      ${exercises.map((exercise) =>
        renderExercise(exercise, phase, checked)
      ).join('')}
    </div>

    <button
      type="button"
      class="btn btn-secondary"
      data-mob-reset="${phase}"
    >
      Zurücksetzen
    </button>
  `;
}

export function renderMobility(runs = currentRuns) {
  currentRuns = runs || [];

  if (selectedRunId === null && currentRuns.length) {
    selectedRunId = String(currentRuns.at(-1).id);
  }

  PHASES.forEach(renderPhase);
}

export function fillMobilitySelect(runs = currentRuns) {
  currentRuns = runs || [];

  const select = $('#selMob');

  if (!select) return;

  const previous = selectedRunId;

  select.innerHTML = currentRuns.map((run) => `
    <option value="${run.id}">
      ${run.date
        ? new Intl.DateTimeFormat(undefined).format(run.date)
        : `Training #${run.id}`}
    </option>
  `).join('');

  if (!currentRuns.length) {
    selectedRunId = 'general';
    select.innerHTML = '<option value="general">Allgemeine Routine</option>';
    return;
  }

  const exists = currentRuns.some(
    (run) => String(run.id) === String(previous)
  );

  selectedRunId = exists
    ? String(previous)
    : String(currentRuns.at(-1).id);

  select.value = selectedRunId;
}


export function bindMobility() {
  const select = $('#selMob');

  select?.addEventListener('change', () => {
    selectedRunId = select.value;
    renderMobility(currentRuns);
  });

  document.addEventListener('change', (event) => {
    const input = event.target.closest('[data-mob-phase][data-mob-key]');

    if (!input) return;

    const phase = input.dataset.mobPhase;
    const key = input.dataset.mobKey;
    const runId = selectedRunId ?? 'general';

    mobilityData = setChecked(
      mobilityData,
      runId,
      phase,
      key,
      input.checked
    );

    saveMobility(mobilityData);
    renderPhase(phase);
  });

  document.addEventListener('click', (event) => {
    const button = event.target.closest('[data-mob-reset]');

    if (!button) return;

    const phase = button.dataset.mobReset;
    const runId = selectedRunId ?? 'general';

    mobilityData = resetPhase(mobilityData, runId, phase);

    saveMobility(mobilityData);
    renderPhase(phase);
  });
}

// Eigenständiger Export – außerhalb von bindMobility()
export function mobilitySummary(runId) {
  if (runId == null) return '–';

  const id = String(runId);

  return PHASES.map((phase) => {
    const exercises = phaseExercises(phase);
    const checked = checkedFor(mobilityData, id, phase);
    const done = countDone(checked, exercises);

    const labels = {
      before: 'Vorbereitung',
      after: 'Nachbereitung',
      recovery: 'Recovery',
    };

    return `${labels[phase] ?? phase}: ${done}/${exercises.length}`;
  }).join(' · ');
}
}
