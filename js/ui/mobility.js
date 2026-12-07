import { t } from '../i18n/index.js';
import { fmtDate } from '../core/format.js';
import { hasAnyContent } from '../core/csv.js';
import { EXERCISES, PHASES, itemKeys, isDone, countDone, loadMobility, saveMobility, checkedFor, setChecked, resetPhase } from '../core/mobility.js';
import { state, saveSettings } from '../state.js';
import { $ } from './dom.js';

let data = loadMobility();

export const nextRunId = () => (state.runs.length ? Math.max(...state.runs.map((r) => r.id)) : 0) + 1;
export const selectedRunId = () => (state.mobRun === 'next' || !state.mobRun ? nextRunId() : Number(state.mobRun));

/** Kurztext für die Detailansicht eines Laufs. */
export function mobilitySummary(runId) {
  const total = EXERCISES.length;
  return t('mob.summary', {
    b: countDone(checkedFor(data, runId, 'before')), a: countDone(checkedFor(data, runId, 'after')), total,
  });
}

function amountText(ex) {
  return ex.kind === 'reps' ? t('mob.reps', { n: ex.n }) : t('mob.seconds', { n: ex.n });
}

function checkbox(runId, phase, key, labelText) {
  const label = document.createElement('label');
  label.className = 'chk';
  const input = document.createElement('input');
  input.type = 'checkbox';
  input.checked = checkedFor(data, runId, phase).includes(key);
  input.addEventListener('change', () => {
    data = setChecked(data, runId, phase, key, input.checked);
    saveMobility(data);
    renderMobility();
  });
  const span = document.createElement('span');
  span.textContent = labelText;
  label.append(input, span);
  return label;
}

function renderPhase(host, runId, phase) {
  const checked = checkedFor(data, runId, phase);
  const done = countDone(checked);
  const total = EXERCISES.length;

  const head = document.createElement('div');
  head.className = 'mob-head';
  const h = document.createElement('h3');
  h.textContent = t(`mob.${phase}`);
  const prog = document.createElement('progress');
  prog.max = total;
  prog.value = done;
  prog.setAttribute('aria-label', `${t(`mob.${phase}`)}: ${t('mob.progress', { done, total })}`);
  const count = document.createElement('span');
  count.className = 'mob-count';
  count.textContent = t('mob.progress', { done, total });
  const reset = document.createElement('button');
  reset.type = 'button';
  reset.textContent = t('mob.reset');
  reset.addEventListener('click', () => { data = resetPhase(data, runId, phase); saveMobility(data); renderMobility(); });
  head.append(h, count, reset);

  const ul = document.createElement('ul');
  ul.className = 'checklist';
  ul.setAttribute('aria-label', t('mob.listAria', { phase: t(`mob.${phase}`) }));
  for (const ex of EXERCISES) {
    const li = document.createElement('li');
    li.className = isDone(ex, checked) ? 'done' : '';
    const num = document.createElement('span');
    num.className = 'ex-num';
    num.textContent = String(ex.id);
    const body = document.createElement('div');
    body.className = 'ex-body';
    const text = document.createElement('span');
    text.className = 'ex-text';
    text.textContent = t(`ex.${ex.id}`);
    const amt = document.createElement('span');
    amt.className = 'ex-amt';
    amt.textContent = amountText(ex);
    const boxes = document.createElement('div');
    boxes.className = 'ex-boxes';
    if (ex.sides) {
      boxes.append(checkbox(runId, phase, `${ex.id}:r`, t('mob.right')), checkbox(runId, phase, `${ex.id}:l`, t('mob.left')));
    } else {
      boxes.append(checkbox(runId, phase, String(ex.id), t('mob.done')));
    }
    body.append(text, amt);
    li.append(num, body, boxes);
    ul.append(li);
  }
  host.replaceChildren(head, prog, ul);
}

export function fillMobilitySelect() {
  const sel = $('selMob');
  const next = nextRunId();
  const runs = [...state.runs].filter(hasAnyContent).sort((a, b) => b.id - a.id);
  sel.replaceChildren();
  const first = document.createElement('option');
  first.value = 'next';
  first.textContent = t('mob.nextRun', { id: next });
  sel.append(first);
  for (const r of runs) {
    const o = document.createElement('option');
    o.value = String(r.id);
    o.textContent = `${t('run.label', { id: r.id })} · ${fmtDate(r.date)}`;
    sel.append(o);
  }
  const wanted = state.mobRun === 'next' || !state.mobRun ? 'next' : String(state.mobRun);
  sel.value = [...sel.options].some((o) => o.value === wanted) ? wanted : 'next';
}

export function renderMobility() {
  const runId = selectedRunId();
  renderPhase($('mobBefore'), runId, PHASES[0]);
  renderPhase($('mobAfter'), runId, PHASES[1]);
}

export function bindMobility() {
  $('selMob').addEventListener('change', (e) => {
    state.mobRun = e.target.value;
    saveSettings();
    renderMobility();
  });
}
