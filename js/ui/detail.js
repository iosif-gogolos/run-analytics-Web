import { t } from '../i18n/index.js';
import { num, fmtDate } from '../core/format.js';
import { METRICS, metricText, activityLabel } from '../core/metrics.js';
import { sourceHasData } from '../core/csv.js';
import { state } from '../state.js';
import { $ } from './dom.js';
//import { mobilitySummary } from './mobility.js';

export function openDetail(r) {
  const imp = state.imperial;
  const row = (label, value, kind = '') => {
    const d = document.createElement('div');
    d.className = `row ${value == null ? 'none' : ''} ${kind}`.trim();
    const a = document.createElement('span'); a.textContent = label;
    const b = document.createElement('span'); b.textContent = value == null ? t('common.noData') : value;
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
  const label = (k) => t(`metric.${k}`);
  const withLabel = (n, l) => (n != null ? num(n, 0) + (l ? ` (${l})` : '') : l || null);

  const ri = r.polar.runningIndex != null
    ? withLabel(r.polar.runningIndex, r.polar.runningIndexLabel)
    : (r.polar.runningIndexLabel ? t('row.indexMissing', { label: r.polar.runningIndexLabel }) : null);

  const sections = [
    sec(t('sec.general'), [
      row(t('row.date'), r.date ? fmtDate(r.date) : null), row(t('row.activity'), activityLabel(r.activity)),
      row(t('row.location'), r.location), row(t('mob.detail'), mobilitySummary(r.id)),
    ]),
    sec(t('sec.polar'), [
      row(label('distance'), m('distance', 'polar')), row(label('duration'), m('duration', 'polar')),
      row(t('row.avgPace'), m('pace', 'polar')), row(label('avgHR'), m('avgHR', 'polar')),
      row(label('maxHR'), m('maxHR', 'polar')), row(t('row.calories'), m('calories', 'polar')),
      row(label('fatBurn'), m('fatBurn', 'polar')), row(t('row.runningIndex'), ri),
    ]),
    sec(t('sec.apple'), [
      row(label('distance'), m('distance', 'apple')), row(label('duration'), m('duration', 'apple')),
      row(t('row.avgPace'), m('pace', 'apple')), row(label('avgHR'), m('avgHR', 'apple')),
      row(t('row.activeKcal'), opt(r.apple.activeKcal, 'kcal')), row(t('row.totalKcal'), opt(r.apple.totalKcal, 'kcal')),
      row(label('elevation'), m('elevation', 'apple')), row(t('row.power'), m('power', 'apple')),
      row(label('cadence'), m('cadence', 'apple')), row(t('row.effort'), withLabel(r.apple.effortRating, r.apple.effortLabel)),
    ]),
  ];
  if (sourceHasData(r, 'komoot')) {
    sections.push(sec(t('sec.komoot'), [
      row(label('distance'), m('distance', 'komoot')), row(label('duration'), m('duration', 'komoot')),
      row(t('row.avgPace'), m('pace', 'komoot')), row(label('avgHR'), m('avgHR', 'komoot')),
      row(label('elevation'), m('elevation', 'komoot')), row(t('row.activeKcal'), opt(r.komoot.activeKcal, 'kcal')),
    ]));
  }
  sections.push(sec(t('sec.env'), [
    row(label('temperature'), r.temperatureC == null ? null : metricText('temperature', r.temperatureC, imp)),
    row(label('humidity'), r.humidityPct == null ? null : metricText('humidity', r.humidityPct, imp)),
    row(t('row.weather'), r.weather), row(t('row.fluid'), r.hydrationL == null ? null : `${num(r.hydrationL, 1)} l`),
  ]));
  const notes = [['note.fueling', r.fueling], ['note.route', r.route], ['note.injury', r.injury], ['note.general', r.general], ['note.quality', r.quality]]
    .filter(([, v]) => v);
  if (notes.length) sections.push(sec(t('sec.notes'), notes.map(([k, v]) => row(t(k), v, 'note'))));

  $('detailTitle').textContent = t('run.label', { id: r.id });
  $('detailBody').replaceChildren(...sections);
  $('detail').showModal();
}
