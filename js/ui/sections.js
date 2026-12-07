import { t, tn } from '../i18n/index.js';
import { num, signed, fmtDate } from '../core/format.js';
import { METRICS, SOURCE_DEFS, metricText, activityLabel, seriesLabel, SERIES } from '../core/metrics.js';
import { hasMeasurements, hasAnyContent, sourceHasData } from '../core/csv.js';
import { compute, seriesFor, progress, overlapRuns } from '../core/stats.js';
import { tips } from '../core/insights.js';
import { state } from '../state.js';
import { $, textCell } from './dom.js';
import { donut, deltaChart } from './charts.js';
import { openDetail } from './detail.js';

export function renderTrack() {
  const p = progress(state.runs, state.goal);
  $('trackBig').textContent = t('track.big', { done: p.done, goal: p.goal });
  $('trackSub').textContent = t('track.sub', { pct: num(p.pct, 1), withData: p.withData, without: p.without, open: p.remaining });
  const grid = $('trackGrid');
  grid.replaceChildren();
  for (const c of p.cells) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = `cell cell-${c.state}`;
    const label = c.run
      ? `${t('run.label', { id: c.id })}${c.run.date ? ' · ' + fmtDate(c.run.date) : ''} · ${activityLabel(c.run.activity)}`
      : t('track.cellOpen', { id: c.id });
    b.title = label;
    b.setAttribute('aria-label', label);
    if (c.run && hasAnyContent(c.run)) b.addEventListener('click', () => openDetail(c.run));
    else b.disabled = true;
    grid.append(b);
  }
  donut(p);
}

export function renderKpis(runs) {
  const imp = state.imperial;
  const primary = seriesFor(state.source);
  const secondary = state.source === 'compare' ? 'apple' : null;
  const make = (title, key, op) => {
    const part = (s) => {
      const r = compute(key, s, op, runs);
      if (r.value == null) return [t('common.noData'), METRICS[key].supports(s) ? t('kpi.noMeasurements') : t('kpi.notFrom', { source: seriesLabel(s) })];
      const txt = metricText(key, r.value, imp);
      return op === 'sum' || op === 'mean' ? [txt, tn('runs.count', r.count)] : [txt, r.run ? t('run.label', { id: r.run.id }) : ''];
    };
    const [v1, d1] = part(primary);
    let sub = `${seriesLabel(primary)} · ${d1}`;
    if (secondary) sub += `\n${seriesLabel(secondary)}: ${part(secondary)[0]}`;
    return { title, value: v1, sub };
  };
  const withData = runs.filter(hasMeasurements).length;
  const list = [
    { title: t('kpi.runsWithData'), value: String(withData), sub: t('kpi.ofInRange', { n: runs.length }) },
    make(t('kpi.totalDistance'), 'distance', 'sum'),
    make(t('kpi.lastRun'), 'distance', 'latest'),
    make(t('kpi.longest'), 'distance', 'max'),
    make(t('kpi.avgHR'), 'avgHR', 'mean'),
    make(t('kpi.avgPace'), 'pace', 'mean'),
    make(t('kpi.elevationTotal'), 'elevation', 'sum'),
    make(t('kpi.avgRI'), 'runningIndex', 'mean'),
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

export function renderTips(runs) {
  const list = tips(runs, seriesFor(state.source), state.easyLimit, state.imperial);
  $('tips').replaceChildren(...list.map((x) => {
    const a = document.createElement('article');
    a.className = `tip tip-${x.level}`;
    a.innerHTML = '<h3></h3><p></p>';
    a.querySelector('h3').textContent = x.title;
    a.querySelector('p').textContent = x.detail;
    return a;
  }));
}

function sourceChips(r) {
  const chips = [];
  if (sourceHasData(r, 'polar')) chips.push('<span class="chip polar" title="Polar">P</span>');
  if (sourceHasData(r, 'apple')) chips.push('<span class="chip apple" title="Apple Watch">A</span>');
  if (sourceHasData(r, 'komoot')) chips.push('<span class="chip komoot" title="Komoot">K</span>');
  return chips.join('') || '<span class="dim">–</span>';
}

function summaryFor(r, s) {
  return ['distance', 'pace', 'avgHR'].map((k) => {
    const v = METRICS[k].value(r, s);
    return v == null ? null : metricText(k, v, state.imperial);
  }).filter(Boolean).join(' · ');
}

const headRow = (labels) => {
  const tr = document.createElement('tr');
  for (const l of labels) { const th = document.createElement('th'); th.textContent = l; tr.append(th); }
  return tr;
};

export function renderRunTable(runs) {
  const compare = state.source === 'compare';
  let list = [...runs].sort((a, b) => b.id - a.id);
  if (state.hideEmpty) list = list.filter(hasAnyContent);
  if (state.activity !== 'all') list = list.filter((r) => r.activity === state.activity);

  const head = headRow(['#', t('th.date'), t('th.activity'), t('th.sources'),
    ...(compare ? SERIES.map(seriesLabel) : [t('th.values')])]);
  const rows = list.map((r) => {
    const tr = document.createElement('tr');
    tr.className = 'click';
    tr.tabIndex = 0;
    tr.setAttribute('role', 'button');
    tr.append(textCell(`#${r.id}`), textCell(fmtDate(r.date)), textCell(activityLabel(r.activity)));
    const chips = document.createElement('td');
    chips.innerHTML = sourceChips(r);
    tr.append(chips);
    const series = compare ? SERIES : [SOURCE_DEFS.find((s) => s.key === state.source).series[0]];
    for (const s of series) {
      const txt = summaryFor(r, s);
      tr.append(textCell(txt || (hasMeasurements(r) ? '–' : t('runs.noMeasurements')), txt ? '' : 'dim'));
    }
    const open = () => openDetail(r);
    tr.addEventListener('click', open);
    tr.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(); } });
    return tr;
  });
  $('runTable').replaceChildren(head, ...rows);
}

export function renderCompareTable(runs) {
  const imp = state.imperial;
  const rows = overlapRuns(runs);
  const head = headRow(['#', t('cmp.colDist'), t('cmp.colDelta'), t('cmp.colHR'), t('cmp.colPace')]);
  const pair = (k, r) => {
    const f = (s) => { const v = METRICS[k].value(r, s); return v == null ? '—' : METRICS[k].fmt(METRICS[k].display(v, imp)); };
    const u = METRICS[k].unit(imp);
    return `${f('polar')} / ${f('apple')}${u ? ' ' + u : ''}`;
  };
  const body = rows.map((r) => {
    const tr = document.createElement('tr');
    const d = METRICS.distance.display(r.polar.distanceKm - r.apple.distanceKm, imp);
    tr.append(textCell(`#${r.id}`), textCell(pair('distance', r)), textCell(`${signed(d, 2)} ${METRICS.distance.unit(imp)}`),
      textCell(pair('avgHR', r)), textCell(pair('pace', r)));
    return tr;
  });
  $('cmpTable').replaceChildren(head, ...body);
  deltaChart(rows);
}
