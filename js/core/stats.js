import { t } from '../i18n/index.js';
import { METRICS, SOURCE_DEFS, seriesLabel } from './metrics.js';
import { hasMeasurements, hasAnyContent, sourceHasData } from './csv.js';

export function seriesFor(source) {
  return source === 'apple' ? 'apple' : source === 'komoot' ? 'komoot' : 'polar';
}

/** op: 'sum' | 'mean' | 'max' | 'latest' */
export function compute(key, series, op, runs) {
  const pairs = [];
  for (const r of runs) {
    const v = METRICS[key].value(r, series);
    if (v != null) pairs.push([r, v]);
  }
  if (!pairs.length) return { value: null, count: 0, run: null };
  const sum = pairs.reduce((a, p) => a + p[1], 0);
  if (op === 'sum') return { value: sum, count: pairs.length, run: null };
  if (op === 'mean') return { value: sum / pairs.length, count: pairs.length, run: null };
  if (op === 'max') { const p = pairs.reduce((a, b) => (b[1] > a[1] ? b : a)); return { value: p[1], count: pairs.length, run: p[0] }; }
  const p = pairs.reduce((a, b) => (b[0].id > a[0].id ? b : a));
  return { value: p[1], count: pairs.length, run: p[0] };
}

export function chartSeries(key, runs, source, imp) {
  const m = METRICS[key];
  const list = m.env ? ['polar'] : SOURCE_DEFS.find((s) => s.key === source).series;
  const sorted = [...runs].sort((a, b) => a.id - b.id);
  return list.map((s) => {
    const points = [];
    for (const r of sorted) {
      const v = m.value(r, s);
      if (v != null) points.push({ x: r.id, y: m.display(v, imp) });
    }
    return { series: m.env ? 'env' : s, label: m.env ? t('chart.environment') : seriesLabel(s), points };
  });
}

export function emptyNote(key, source) {
  const m = METRICS[key];
  if (source !== 'compare' && !m.env) {
    const s = SOURCE_DEFS.find((x) => x.key === source).series[0];
    if (!m.supports(s)) return t('note.notFromSource', { source: seriesLabel(s) });
  }
  return t('note.empty');
}

export function filterRuns(runs, rangeDays, now = new Date()) {
  if (!rangeDays) return runs;
  const cutoff = new Date(now.getFullYear(), now.getMonth(), now.getDate() - rangeDays);
  return runs.filter((r) => r.date && r.date >= cutoff);
}

function weekStart(d) {
  const x = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  x.setDate(x.getDate() - ((x.getDay() + 6) % 7)); // Montag
  return x;
}

export function weekly(runs, series, weeks, imp) {
  const map = new Map();
  for (const r of runs) {
    const km = METRICS.distance.value(r, series);
    if (!r.date || km == null) continue;
    const k = weekStart(r.date).getTime();
    const e = map.get(k) || { km: 0, n: 0 };
    e.km += km; e.n += 1;
    map.set(k, e);
  }
  return [...map.keys()].sort((a, b) => a - b).slice(-weeks)
    .map((k) => ({ start: new Date(k), value: METRICS.distance.display(map.get(k).km, imp), runs: map.get(k).n }));
}

export function loads(runs, series, now = new Date()) {
  const day = 86400000;
  const end = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime() + day;
  const km = (from, to) => runs.reduce((a, r) => {
    const v = METRICS.distance.value(r, series);
    return r.date && v != null && r.date.getTime() >= from && r.date.getTime() < to ? a + v : a;
  }, 0);
  const acute = km(end - 7 * day, end);
  const chronic = km(end - 28 * day, end) / 4;
  return chronic > 0 ? { acute, chronic } : null;
}

export function efficiencyTrend(runs, series) {
  const vals = [...runs].sort((a, b) => a.id - b.id).map((r) => METRICS.efficiency.value(r, series)).filter((v) => v != null);
  if (vals.length < 6) return null;
  const mean = (a) => a.reduce((x, y) => x + y, 0) / a.length;
  return { recent: mean(vals.slice(-3)), prior: mean(vals.slice(-6, -3)), n: vals.length };
}

/** Projektfortschritt: ein Eintrag pro Lauf 1…goal. */
export function progress(runs, goal) {
  const g = Math.max(1, goal);
  const done = Math.min(g, Math.max(0, ...runs.filter(hasAnyContent).map((r) => r.id)));
  const byId = new Map(runs.map((r) => [r.id, r]));
  const cells = [];
  let withData = 0;
  for (let i = 1; i <= g; i++) {
    const r = byId.get(i) || null;
    let state = 'open';
    if (i <= done) {
      if (r && hasMeasurements(r)) {
        withData++;
        state = ['polar', 'apple', 'komoot'].filter((s) => sourceHasData(r, s)).length >= 2 ? 'both' : 'single';
      } else state = 'none';
    }
    cells.push({ id: i, state, run: r });
  }
  return { goal: g, done, withData, without: Math.max(0, done - withData), remaining: g - done, pct: (done / g) * 100, cells };
}

export const overlapRuns = (runs) =>
  runs.filter((r) => r.polar.distanceKm != null && r.apple.distanceKm != null).sort((a, b) => b.id - a.id);
