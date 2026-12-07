import { t, tn } from '../i18n/index.js';
import { num, signed, weekLabel } from '../core/format.js';
import { METRICS, metricTitle } from '../core/metrics.js';
import { chartSeries, emptyNote, weekly, seriesFor } from '../core/stats.js';
import { state } from '../state.js';
import { $, css, seriesColor } from './dom.js';

const charts = {};
function mount(id, config) {
  if (charts[id]) charts[id].destroy();
  charts[id] = new Chart($(id), config);
}
function drop(id) {
  if (charts[id]) { charts[id].destroy(); delete charts[id]; }
}
const legendColors = () => ({ color: css('--ink'), boxWidth: 14 });
const baseOptions = () => ({ responsive: true, maintainAspectRatio: false, animation: false, color: css('--ink') });
function axis(title) {
  return {
    title: { display: !!title, text: title, color: css('--soft') },
    ticks: { color: css('--soft'), precision: 0 },
    grid: { color: css('--rule') },
    border: { color: css('--rule') },
  };
}

export function metricChart(prefix, canvasId, key, runs) {
  const m = METRICS[key];
  const imp = state.imperial;
  const sets = chartSeries(key, runs, state.source, imp).filter((s) => s.points.length);
  $('t' + prefix).textContent = metricTitle(key, imp);
  const note = $('n' + prefix);
  note.hidden = sets.length > 0;
  note.textContent = emptyNote(key, state.source);
  $(canvasId).parentElement.hidden = sets.length === 0;
  if (!sets.length) { drop(canvasId); return; }
  const colors = seriesColor();
  const unit = m.unit(imp);
  const y = axis('');
  y.ticks = { color: css('--soft'), callback: (v) => m.fmt(v) };
  mount(canvasId, {
    type: 'line',
    data: {
      datasets: sets.map((s) => ({
        label: s.label, data: s.points, parsing: false, spanGaps: true,
        borderColor: colors[s.series], backgroundColor: colors[s.series],
        borderWidth: 2, pointRadius: 3, pointHoverRadius: 5, tension: 0,
      })),
    },
    options: {
      ...baseOptions(),
      scales: { x: { ...axis(t('chart.runAxis')), type: 'linear' }, y },
      plugins: {
        legend: { display: sets.length > 1, labels: legendColors() },
        tooltip: { callbacks: {
          title: (items) => t('run.label', { id: items[0].parsed.x }),
          label: (c) => `${c.dataset.label}: ${m.fmt(c.parsed.y)}${unit ? ' ' + unit : ''}`,
        } },
      },
    },
  });
}

export function weeklyChart(runs) {
  const imp = state.imperial;
  const series = seriesFor(state.source);
  const pts = weekly(runs, series, 16, imp);
  const unit = METRICS.distance.unit(imp);
  $('tWeek').textContent = t('chart.weeklyTitle', { unit }) + (state.source === 'compare' ? t('chart.weeklyRef') : '');
  $('nWeek').hidden = pts.length > 0;
  $('nWeek').textContent = t('chart.weeklyEmpty');
  $('cWeek').parentElement.hidden = pts.length === 0;
  if (!pts.length) { drop('cWeek'); return; }
  mount('cWeek', {
    type: 'bar',
    data: {
      labels: pts.map((p) => weekLabel(p.start)),
      datasets: [{ label: unit, data: pts.map((p) => p.value), backgroundColor: seriesColor()[series], borderRadius: 2 }],
    },
    options: {
      ...baseOptions(),
      scales: { x: axis(t('chart.weekOf')), y: { ...axis(''), beginAtZero: true } },
      plugins: { legend: { display: false }, tooltip: { callbacks: {
        label: (c) => tn('chart.weekTip', pts[c.dataIndex].runs, { value: num(c.parsed.y, 1), unit }),
      } } },
    },
  });
}

export function donut(p) {
  mount('cDonut', {
    type: 'doughnut',
    data: {
      labels: [t('donut.data'), t('donut.none'), t('donut.open')],
      datasets: [{ data: [p.withData, p.without, p.remaining], backgroundColor: [css('--ink'), css('--warn'), css('--rule')], borderColor: css('--panel'), borderWidth: 2 }],
    },
    options: { responsive: true, maintainAspectRatio: false, animation: false, cutout: '62%', plugins: { legend: { display: false } } },
  });
}

export function deltaChart(rows) {
  const imp = state.imperial;
  const unit = METRICS.distance.unit(imp);
  $('tDelta').textContent = t('cmp.deltaTitle', { unit });
  $('nDelta').hidden = rows.length > 0;
  $('nDelta').textContent = t('cmp.deltaEmpty');
  $('cDelta').parentElement.hidden = rows.length === 0;
  if (!rows.length) { drop('cDelta'); return; }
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
