import { t, initLanguage, applyStatic } from './i18n/index.js';
import { metricName, METRICS, SOURCE_DEFS, sourceLabel, activityLabel } from './core/metrics.js';
import { ACTIVITY_KEYS, parseRuns } from './core/csv.js';
import { filterRuns, seriesFor } from './core/stats.js';
import { summaryText } from './core/insights.js';
import { state, saveSettings, defaults } from './state.js';
import { $, setStatus, renderStatus } from './ui/dom.js';
import { metricChart, weeklyChart } from './ui/charts.js';
import { renderTrack, renderKpis, renderTips, renderRunTable, renderCompareTable } from './ui/sections.js';
import { renderMobility, fillMobilitySelect, bindMobility } from './ui/mobility.js';

const CSV_URL = 'data/runs.csv';

let selectedSport = 'distance_run';

function getSportRuns() {
  const runs = filterRuns(state.runs, state.rangeDays);

  if (selectedSport === 'all') {
    return runs;
  }

  return runs.filter(
    (run) => run.sportType === selectedSport
  );
}

function renderAll() {
  const runs = getSportRuns();
  renderTrack();
  renderKpis(runs);
  renderTips(runs);
  metricChart('Dist', 'cDist', 'distance', runs);
  metricChart('HR', 'cHR', 'avgHR', runs);
  weeklyChart(runs);
  metricChart('Eff', 'cEff', 'efficiency', runs);
  metricChart('A', 'cA', state.metricA, runs);
  $('panelB').hidden = !state.metricB;
  if (state.metricB) metricChart('B', 'cB', state.metricB, runs);
  renderCompareTable(runs);
  renderRunTable(runs);
  // Mobility bleibt unabhängig von der ausgewählten Sportart.
  // Alle Trainingsdaten stehen für die Zuordnung zur Verfügung.
  fillMobilitySelect(state.runs);
  renderMobility(state.runs);
  const origin = state.origin ? t(state.origin.key, state.origin.params) : '';
  $('foot').textContent = t('foot', { origin, n: state.runs.length });
}

function renderSwitch() {
  $('sourceSwitch').replaceChildren(...SOURCE_DEFS.map((s) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.setAttribute('role', 'radio');
    b.setAttribute('aria-checked', String(state.source === s.key));
    b.textContent = sourceLabel(s.key);
    b.addEventListener('click', () => { state.source = s.key; saveSettings(); renderSwitch(); renderAll(); });
    return b;
  }));
}

function fillSelects() {
  const keys = Object.keys(METRICS);
  const opt = (v, label) => { const o = document.createElement('option'); o.value = v; o.textContent = label; return o; };
  $('selA').replaceChildren(...keys.map((k) => opt(k, metricName(k))));
  $('selB').replaceChildren(opt('', t('ana.none')), ...keys.map((k) => opt(k, metricName(k))));
  $('selAct').replaceChildren(opt('all', t('runs.all')), ...ACTIVITY_KEYS.map((k) => opt(k, activityLabel(k))));
  $('selLang').replaceChildren(opt('auto', t('lang.auto')), opt('de', t('lang.de')), opt('en', t('lang.en')));
  $('selA').value = state.metricA;
  $('selB').value = state.metricB || '';
  $('selAct').value = state.activity;
  $('selLang').value = state.lang;
}

/** Sprache anwenden: Wörterbuch wählen, statische Texte, Auswahllisten, Status und alle Bereiche neu zeichnen. */
function applyLanguage() {
  initLanguage(state.lang);
  applyStatic(document);
  fillSelects();
  renderSwitch();
  renderStatus();
  renderAll();
}

function bind() {
  $('selA').addEventListener('change', (e) => { state.metricA = e.target.value; saveSettings(); renderAll(); });
  $('selB').addEventListener('change', (e) => { state.metricB = e.target.value || null; saveSettings(); renderAll(); });
  $('selAct').addEventListener('change', (e) => { state.activity = e.target.value; saveSettings(); renderAll(); });
  $('selLang').addEventListener('change', (e) => { state.lang = e.target.value; saveSettings(); applyLanguage(); });
  bindMobility();

  $('btnSettings').addEventListener('click', () => {
    $('setRange').value = String(state.rangeDays);
    $('setImp').checked = state.imperial;
    $('setHide').checked = state.hideEmpty;
    $('setEasy').value = state.easyLimit;
    $('setGoal').value = state.goal;
    $('settings').showModal();
  });
  const upd = () => {
    state.rangeDays = Number($('setRange').value);
    state.imperial = $('setImp').checked;
    state.hideEmpty = $('setHide').checked;
    state.easyLimit = Math.min(160, Math.max(100, Number($('setEasy').value) || defaults.easyLimit));
    state.goal = Math.min(1000, Math.max(10, Number($('setGoal').value) || defaults.goal));
    saveSettings();
    renderAll();
  };
  for (const id of ['setRange', 'setImp', 'setHide', 'setEasy', 'setGoal']) $(id).addEventListener('change', upd);

  $('csvFile').addEventListener('change', async (e) => {
    const f = e.target.files[0];
    if (!f) return;
    const runs = parseRuns(await f.text());
    if (!runs.length) { setStatus('status.invalidFile', null, true); return; }
    state.runs = runs;
    state.origin = { key: 'origin.local', params: { name: f.name } };
    setStatus('status.loaded', { n: runs.length, name: f.name });
    renderAll();
    e.target.value = '';
  });

  $('btnCopy').addEventListener('click', async () => {
    const runs = filterRuns(state.runs, state.rangeDays);
    const text = summaryText(runs, seriesFor(state.source), state.easyLimit, state.imperial);
    try { await navigator.clipboard.writeText(text); setStatus('status.copied'); }
    catch { setStatus('status.copyFail', null, true); }
  });

  // Sportart-Filter
  const sportSelect = $('selSport');
  
  if (sportSelect) {
    // Standard: Distance Run
    sportSelect.value = selectedSport;
  
    sportSelect.addEventListener('change', (event) => {
      selectedSport = event.target.value;
      renderAll();
    });
  }

  window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', renderAll);
}

async function init() {
  applyLanguage();
  bind();
  try {
    const res = await fetch(CSV_URL, { cache: 'no-cache' });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    state.runs = parseRuns(await res.text());
    if (!state.runs.length) throw new Error(t('status.noValid'));
    state.origin = { key: 'origin.data', params: { path: CSV_URL } };
    setStatus(null);
  } catch (err) {
    state.runs = [];
    state.origin = { key: 'origin.none' };
    setStatus('status.loadFail', { reason: err.message }, true);
  }
  renderAll();
}

init();
