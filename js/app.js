import {
  SOURCES, SERIES_LABEL, ACTIVITY_LABEL, METRICS, num, signed, duration, fmtDate,
  parseRuns, hasMeasurements, hasAnyContent, metricText, metricTitle, seriesFor, compute,
  chartSeries, emptyNote, filterRuns, weekly, tips, summaryText, progress, overlapRuns,
} from './lib.js';

const CSV_URL = 'data/runs.csv';
const STORE_KEY = 'runanalytics.settings.v1';

const defaults = {
  source: 'polar', rangeDays: 0, imperial: false, hideEmpty: true,
  easyLimit: 131, goal: 108, metricA: 'pace', metricB: 'avgHR', activity: 'all',
};
const state = { ...defaults, ...loadSettings(), runs: [], origin: '' };

function loadSettings() {
  try { return JSON.parse(localStorage.getItem(STORE_KEY)) || {}; } catch { return {}; }
}
function saveSettings() {
  const { runs, origin, ...s } = state;
  try { localStorage.setItem(STORE_KEY, JSON.stringify(s)); } catch { /* privater Modus */ }
}

const $ = (id) => document.getElementById(id);
const css = (n) => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
const seriesColor = () => ({ polar: css('--polar'), apple: css('--apple'), komoot: css('--komoot'), env: css('--soft') });

function setStatus(text, error = false) {
  const el = $('status');
  el.textContent = text;
  el.classList.toggle('error', error);
}

/* ---------- Diagramme ---------- */
const charts = {};
function mount(id, config) {
  charts[id]?.destroy();
  charts[id] = new Chart($(id), config);
}
function baseOptions() {
  return {
    responsive: true, maintainAspectRatio: false, animation: false,
    color: css('--ink'),
    plugins: { legend: { labels: { color: css('--ink'), boxWidth: 14 } } },
  };
}
function axis(title) {
  return {
    title: { display: !!title, text: title, color: css('--soft') },
    ticks: { color: css('--soft'), precision: 0 },
    grid: { color: css('--rule') },
    border: { color: css('--rule') },
  };
}

function metricChart(prefix, canvasId, key, runs) {
  const m = METRICS[key];
  const imp = state.imperial;
  const sets = chartSeries(key, runs, state.source, imp);
  const total = sets.reduce((a, s) => a + s.points.length, 0);
  $('t' + prefix).textContent = metricTitle(key, imp);
  const note = $('n' + prefix);
  note.hidden = total > 0;
  note.textContent = emptyNote(key, state.source);
  $(canvasId).parentElement.hidden = total === 0;
  if (total === 0) { charts[canvasId]?.destroy(); delete charts[canvasId]; return; }
  const colors = seriesColor();
  const unit = m.unit(imp);
  const yAxis = axis('');
  yAxis.ticks = { color: css('--soft'), callback: (v) => m.fmt(v) };
  mount(canvasId, {
    type: 'line',
    data: {
      datasets: sets.filter((s) => s.points.length).map((s) => ({
        label: s.label, data: s.points, parsing: false, spanGaps: true,
        borderColor: colors[s.series], backgroundColor: colors[s.series],
        borderWidth: 2, pointRadius: 3, pointHoverRadius: 5, tension: 0,
      })),
    },
    options: {
      ...baseOptions(),
      scales: { x: { ...axis('Lauf #'), type: 'linear' }, y: yAxis },
      plugins: {
        legend: { display: sets.filter((s) => s.points.length).length > 1, labels: { color: css('--ink'), boxWidth: 14 } },
        tooltip: { callbacks: {
          title: (items) => `Lauf #${items[0].parsed.x}`,
          label: (c) => `${c.dataset.label}: ${m.fmt(c.parsed.y)}${unit ? ' ' + unit : ''}`,
        } },
      },
    },
  });
}

function weeklyChart(runs) {
  const imp = state.imperial;
  const series = seriesFor(state.source);
  const pts = weekly(runs, series, 16, imp);
  const unit = METRICS.distance.unit(imp);
  $('tWeek').textContent = `Wochenumfang (${unit})${state.source === 'compare' ? ' · Referenz: Polar' : ''}`;
  $('nWeek').hidden = pts.length > 0;
  $('nWeek').textContent = 'Keine datierten Läufe im Zeitraum.';
  $('cWeek').parentElement.hidden = pts.length === 0;
  if (!pts.length) { charts.cWeek?.destroy(); delete charts.cWeek; return; }
  mount('cWeek', {
    type: 'bar',
    data: {
      labels: pts.map((p) => p.start.toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit' })),
      datasets: [{ label: `Distanz (${unit})`, data: pts.map((p) => p.value), backgroundColor: seriesColor()[series], borderRadius: 2 }],
    },
    options: {
      ...baseOptions(),
      scales: { x: axis('Woche ab'), y: { ...axis(''), beginAtZero: true } },
      plugins: { legend: { display: false }, tooltip: { callbacks: {
        label: (c) => `${num(c.parsed.y, 1)} ${unit} in ${pts[c.dataIndex].runs} Lauf/Läufen`,
      } } },
    },
  });
}

function donut(p) {
  const colors = [css('--ink'), css('--warn'), css('--rule')];
  mount('cDonut', {
    type: 'doughnut',
    data: {
      labels: ['Mit Messwerten', 'Gelaufen, ohne Messwerte', 'Noch offen'],
      datasets: [{ data: [p.withData, p.without, p.remaining], backgroundColor: colors, borderColor: css('--panel'), borderWidth: 2 }],
    },
    options: { responsive: true, maintainAspectRatio: false, animation: false, cutout: '62%',
      plugins: { legend: { display: false } } },
  });
}

function deltaChart(rows) {
  const imp = state.imperial;
  const unit = METRICS.distance.unit(imp);
  $('tDelta').textContent = `Distanzabweichung Polar − Apple Watch (${unit})`;
  $('nDelta').hidden = rows.length > 0;
  $('nDelta').textContent = 'Keine Läufe mit beiden Quellen im gewählten Zeitraum.';
  $('cDelta').parentElement.hidden = rows.length === 0;
  if (!rows.length) { charts.cDelta?.destroy(); delete charts.cDelta; return; }
  const asc = [...rows].sort((a, b) => a.id - b.id);
  const vals = asc.map((r) => METRICS.distance.display(r.polar.distanceKm - r.apple.distanceKm, imp));
  const colors = seriesColor();
  mount('cDelta', {
    type: 'bar',
    data: { labels: asc.map((r) => `#${r.id}`), datasets: [{ data: vals, backgroundColor: vals.map((v) => (v >= 0 ? colors.polar : colors.apple)), borderRadius: 2 }] },
    options: { ...baseOptions(), scales: { x: axis(''), y: axis('') },
      plugins: { legend: { display: false }, tooltip: { callbacks: { label: (c) => `${signed(c.parsed.y, 2)} ${unit}` } } } },
  });
}

/* ---------- Bereiche ---------- */
function renderTrack() {
  const p = progress(state.runs, state.goal);
  $('trackBig').textContent = `Lauf ${p.done} von ${p.goal}`;
  $('trackSub').textContent = `${num(p.pct, 1)} % des Projekts · ${p.withData} Läufe mit Messwerten, ${p.without} ohne, ${p.remaining} offen`;
  const grid = $('trackGrid');
  grid.replaceChildren();
  for (const c of p.cells) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = `cell cell-${c.state}`;
    const label = c.run
      ? `Lauf #${c.id}${c.run.date ? ' · ' + fmtDate(c.run.date) : ''} · ${ACTIVITY_LABEL[c.run.activity]}`
      : `Lauf #${c.id} · noch offen`;
    b.title = label;
    b.setAttribute('aria-label', label);
    if (c.run && hasAnyContent(c.run)) b.addEventListener('click', () => openDetail(c.run));
    else b.disabled = true;
    grid.append(b);
  }
  donut(p);
}

function renderKpis(runs) {
  const imp = state.imperial;
  const primary = seriesFor(state.source);
  const secondary = state.source === 'compare' ? 'apple' : null;
  const make = (title, key, op) => {
    const part = (s) => {
      const r = compute(key, s, op, runs);
      if (r.value == null) return ['Keine Daten', METRICS[key].supports(s) ? 'Keine Messwerte' : `Nicht bei ${SERIES_LABEL[s]}`];
      const txt = metricText(key, r.value, imp);
      return op === 'sum' || op === 'mean' ? [txt, `${r.count} ${r.count === 1 ? "Lauf" : "Läufe"}`] : [txt, r.run ? `Lauf #${r.run.id}` : ''];
    };
    const [v1, d1] = part(primary);
    let sub = `${SERIES_LABEL[primary]} · ${d1}`;
    if (secondary) sub += `\n${SERIES_LABEL[secondary]}: ${part(secondary)[0]}`;
    return { title, value: v1, sub };
  };
  const withData = runs.filter(hasMeasurements).length;
  const list = [
    { title: 'Läufe mit Messwerten', value: String(withData), sub: `von ${runs.length} im Zeitraum` },
    make('Gesamtdistanz', 'distance', 'sum'),
    make('Letzter Lauf (Distanz)', 'distance', 'latest'),
    make('Längster Lauf', 'distance', 'max'),
    make('Ø Herzfrequenz', 'avgHR', 'mean'),
    make('Ø Pace', 'pace', 'mean'),
    make('Höhenmeter gesamt', 'elevation', 'sum'),
    make('Ø Running Index', 'runningIndex', 'mean'),
  ];
  $('kpis').replaceChildren(...list.map((k) => {
    const d = document.createElement('div');
    d.className = 'kpi';
    d.innerHTML = '<dt></dt><dd></dd><small></small>';
    d.querySelector('dt').textContent = k.title;
    d.querySelector('dd').textContent = k.value;
    d.querySelector('small').textContent = k.sub;
    return d;
  }));
}

function renderTips(runs) {
  const list = tips(runs, seriesFor(state.source), state.easyLimit, state.imperial);
  $('tips').replaceChildren(...list.map((t) => {
    const a = document.createElement('article');
    a.className = `tip tip-${t.level}`;
    a.innerHTML = '<h3></h3><p></p>';
    a.querySelector('h3').textContent = t.title;
    a.querySelector('p').textContent = t.detail;
    return a;
  }));
}

function sourceChips(r) {
  const has = (o) => Object.values(o).some((v) => typeof v === 'number');
  const chips = [];
  if (has(r.polar)) chips.push('<span class="chip polar" title="Polar">P</span>');
  if (has(r.apple)) chips.push('<span class="chip apple" title="Apple Watch">A</span>');
  if (has(r.komoot)) chips.push('<span class="chip komoot" title="Komoot">K</span>');
  return chips.join('') || '<span class="dim">–</span>';
}

function cell(text, cls = '') {
  const td = document.createElement('td');
  td.textContent = text;
  if (cls) td.className = cls;
  return td;
}

function summaryFor(r, s) {
  const imp = state.imperial;
  const parts = ['distance', 'pace', 'avgHR'].map((k) => {
    const v = METRICS[k].value(r, s);
    return v == null ? null : metricText(k, v, imp);
  }).filter(Boolean);
  return parts.length ? parts.join(' · ') : '';
}

function renderRunTable(runs) {
  const t = $('runTable');
  const src = SOURCES.find((s) => s.key === state.source);
  let list = [...runs].sort((a, b) => b.id - a.id);
  if (state.hideEmpty) list = list.filter(hasAnyContent);
  if (state.activity !== 'all') list = list.filter((r) => r.activity === state.activity);

  const head = document.createElement('tr');
  for (const h of ['#', 'Datum', 'Aktivität', 'Quellen', src.key === 'compare' ? 'Polar' : 'Werte', ...(src.key === 'compare' ? ['Apple Watch', 'Komoot'] : [])]) {
    const th = document.createElement('th');
    th.textContent = h;
    head.append(th);
  }
  const rows = list.map((r) => {
    const tr = document.createElement('tr');
    tr.className = 'click';
    tr.tabIndex = 0;
    tr.setAttribute('role', 'button');
    tr.append(cell(`#${r.id}`), cell(fmtDate(r.date)), cell(ACTIVITY_LABEL[r.activity]));
    const chips = document.createElement('td');
    chips.innerHTML = sourceChips(r);
    tr.append(chips);
    const series = src.key === 'compare' ? ['polar', 'apple', 'komoot'] : [src.series[0]];
    for (const s of series) {
      const txt = summaryFor(r, s);
      tr.append(cell(txt || (hasMeasurements(r) ? '–' : 'Keine Messwerte'), txt ? '' : 'dim'));
    }
    const open = () => openDetail(r);
    tr.addEventListener('click', open);
    tr.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(); } });
    return tr;
  });
  t.replaceChildren(head, ...rows);
}

function renderCompareTable(runs) {
  const imp = state.imperial;
  const rows = overlapRuns(runs);
  const t = $('cmpTable');
  const head = document.createElement('tr');
  for (const h of ['#', 'Distanz Polar / Apple', 'Δ', 'Ø HF Polar / Apple', 'Pace Polar / Apple']) {
    const th = document.createElement('th');
    th.textContent = h;
    head.append(th);
  }
  const pair = (k, r) => {
    const f = (s) => { const v = METRICS[k].value(r, s); return v == null ? '—' : METRICS[k].fmt(METRICS[k].display(v, imp)); };
    const u = METRICS[k].unit(imp);
    return `${f('polar')} / ${f('apple')}${u ? ' ' + u : ''}`;
  };
  const body = rows.map((r) => {
    const tr = document.createElement('tr');
    const d = METRICS.distance.display(r.polar.distanceKm - r.apple.distanceKm, imp);
    tr.append(cell(`#${r.id}`), cell(pair('distance', r)), cell(`${signed(d, 2)} ${METRICS.distance.unit(imp)}`),
      cell(pair('avgHR', r)), cell(pair('pace', r)));
    return tr;
  });
  t.replaceChildren(head, ...body);
  deltaChart(rows);
}

/* ---------- Detail ---------- */
function openDetail(r) {
  const imp = state.imperial;
  const row = (label, value, kind = '') => {
    const d = document.createElement('div');
    d.className = `row ${value == null ? 'none' : ''} ${kind}`;
    const a = document.createElement('span'); a.textContent = label;
    const b = document.createElement('span'); b.textContent = value == null ? 'Keine Daten' : value;
    d.append(a, b);
    return d;
  };
  const m = (k, s) => { const v = METRICS[k].value(r, s); return v == null ? null : metricText(k, v, imp); };
  const opt = (v, unit) => (v == null ? null : `${num(v, 0)} ${unit}`);
  const sec = (title, rows) => {
    const s = document.createElement('section');
    s.className = 'sec';
    const h = document.createElement('h3'); h.textContent = title;
    s.append(h, ...rows);
    return s;
  };
  const sections = [
    sec('Allgemein', [row('Datum', r.date ? fmtDate(r.date) : null), row('Aktivität', ACTIVITY_LABEL[r.activity]), row('Ort', r.location)]),
    sec('Polar Beat / H10', [
      row('Distanz', m('distance', 'polar')), row('Dauer', m('duration', 'polar')), row('Ø Pace', m('pace', 'polar')),
      row('Ø Herzfrequenz', m('avgHR', 'polar')), row('Max. Herzfrequenz', m('maxHR', 'polar')),
      row('Kalorien', m('calories', 'polar')), row('Fat-Burn-Anteil', m('fatBurn', 'polar')),
      row('Running Index', r.polar.runningIndex != null ? num(r.polar.runningIndex, 0) + (r.polar.runningIndexLabel ? ` (${r.polar.runningIndexLabel})` : '') : (r.polar.runningIndexLabel ? `Index fehlt · ${r.polar.runningIndexLabel}` : null)),
    ]),
    sec('Apple Watch Ultra 2', [
      row('Distanz', m('distance', 'apple')), row('Dauer', m('duration', 'apple')), row('Ø Pace', m('pace', 'apple')),
      row('Ø Herzfrequenz', m('avgHR', 'apple')), row('Aktive Kalorien', opt(r.apple.activeKcal, 'kcal')),
      row('Gesamtkalorien', opt(r.apple.totalKcal, 'kcal')), row('Höhenmeter', m('elevation', 'apple')),
      row('Ø Leistung', m('power', 'apple')), row('Kadenz', m('cadence', 'apple')),
      row('Anstrengung', r.apple.effortRating != null ? num(r.apple.effortRating, 0) + (r.apple.effortLabel ? ` (${r.apple.effortLabel})` : '') : r.apple.effortLabel),
    ]),
  ];
  if (Object.values(r.komoot).some((v) => typeof v === 'number')) {
    sections.push(sec('Komoot', [
      row('Distanz', m('distance', 'komoot')), row('Dauer', m('duration', 'komoot')), row('Ø Pace', m('pace', 'komoot')),
      row('Ø Herzfrequenz', m('avgHR', 'komoot')), row('Höhenmeter', m('elevation', 'komoot')),
      row('Aktive Kalorien', opt(r.komoot.activeKcal, 'kcal')),
    ]));
  }
  sections.push(sec('Umgebung & Verpflegung', [
    row('Temperatur', r.temperatureC == null ? null : metricText('temperature', r.temperatureC, imp)),
    row('Luftfeuchtigkeit', r.humidityPct == null ? null : metricText('humidity', r.humidityPct, imp)),
    row('Wetter', r.weather), row('Flüssigkeit', r.hydrationL == null ? null : `${num(r.hydrationL, 1)} l`),
  ]));
  const notes = [['Verpflegung', r.fueling], ['Strecke', r.route], ['Beschwerden', r.injury], ['Allgemein', r.general], ['Datenqualität', r.quality]]
    .filter(([, v]) => v);
  if (notes.length) sections.push(sec('Notizen', notes.map(([l, v]) => row(l, v, 'note'))));

  $('detailTitle').textContent = `Lauf #${r.id}`;
  $('detailBody').replaceChildren(...sections);
  $('detail').showModal();
}

/* ---------- Zusammenspiel ---------- */
function renderAll() {
  const runs = filterRuns(state.runs, state.rangeDays);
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
  $('foot').textContent = `${state.origin} · ${state.runs.length} Zeilen · Polar-, Apple- und Komoot-Werte werden nie zusammengeführt; fehlende Werte bleiben leer.`;
}

function renderSwitch() {
  const wrap = $('sourceSwitch');
  wrap.replaceChildren(...SOURCES.map((s) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.setAttribute('role', 'radio');
    b.setAttribute('aria-checked', String(state.source === s.key));
    b.textContent = s.label;
    b.addEventListener('click', () => { state.source = s.key; saveSettings(); renderSwitch(); renderAll(); });
    return b;
  }));
}

function fillSelects() {
  const keys = Object.keys(METRICS);
  const opts = (withNone) => (withNone ? '<option value="">Keine zweite Metrik</option>' : '') +
    keys.map((k) => `<option value="${k}">${METRICS[k].title}</option>`).join('');
  $('selA').innerHTML = opts(false);
  $('selB').innerHTML = opts(true);
  $('selAct').innerHTML = '<option value="all">Alle</option>' +
    Object.entries(ACTIVITY_LABEL).map(([k, v]) => `<option value="${k}">${v}</option>`).join('');
  $('selA').value = state.metricA;
  $('selB').value = state.metricB || '';
  $('selAct').value = state.activity;
}

function bind() {
  $('selA').addEventListener('change', (e) => { state.metricA = e.target.value; saveSettings(); renderAll(); });
  $('selB').addEventListener('change', (e) => { state.metricB = e.target.value || null; saveSettings(); renderAll(); });
  $('selAct').addEventListener('change', (e) => { state.activity = e.target.value; saveSettings(); renderAll(); });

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
    if (!runs.length) { setStatus('Die Datei enthält keine gültigen Läufe (Spalte „run_id“ fehlt).', true); return; }
    state.runs = runs;
    state.origin = `Lokale Vorschau: ${f.name} (nicht gespeichert – zum Veröffentlichen als data/runs.csv ins Repo legen)`;
    setStatus(`${runs.length} Läufe aus ${f.name} geladen.`);
    renderAll();
    e.target.value = '';
  });

  $('btnCopy').addEventListener('click', async () => {
    const runs = filterRuns(state.runs, state.rangeDays);
    const text = summaryText(runs, seriesFor(state.source), state.easyLimit, state.imperial);
    try { await navigator.clipboard.writeText(text); setStatus('Zusammenfassung kopiert.'); }
    catch { setStatus('Kopieren nicht möglich – Browser hat den Zugriff auf die Zwischenablage verweigert.', true); }
  });

  window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', renderAll);
}

async function init() {
  fillSelects();
  renderSwitch();
  bind();
  try {
    const res = await fetch(CSV_URL, { cache: 'no-cache' });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    state.runs = parseRuns(await res.text());
    if (!state.runs.length) throw new Error('keine gültigen Zeilen (Spalte „run_id“ fehlt)');
    state.origin = `Daten: ${CSV_URL}`;
    setStatus('');
  } catch (err) {
    state.runs = [];
    state.origin = 'Keine Daten geladen';
    setStatus(`data/runs.csv konnte nicht geladen werden (${err.message}). Öffne die Seite über einen Webserver (z. B. GitHub Pages oder „python3 -m http.server“) oder lade die Datei über „CSV laden“.`, true);
  }
  renderAll();
}

init();
