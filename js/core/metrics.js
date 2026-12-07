import { t } from '../i18n/index.js';
import { num, minSec, duration } from './format.js';

export const SERIES = ['polar', 'apple', 'komoot'];
const SERIES_NAME = { polar: 'Polar', apple: 'Apple Watch', komoot: 'Komoot' };
export const seriesLabel = (s) => SERIES_NAME[s];

export const SOURCE_DEFS = [
  { key: 'polar', series: ['polar'] },
  { key: 'apple', series: ['apple'] },
  { key: 'komoot', series: ['komoot'] },
  { key: 'compare', series: ['polar', 'apple', 'komoot'] },
];
export const sourceLabel = (key) => (key === 'compare' ? t('source.compare') : SERIES_NAME[key]);
export const activityLabel = (k) => t(`activity.${k}`);

const pick = (p, a, k, s) => (s === 'polar' ? p : s === 'apple' ? a : k);
const ALL = () => true;

export const METRICS = {
  distance: {
    supports: ALL, value: (r, s) => pick(r.polar.distanceKm, r.apple.distanceKm, r.komoot.distanceKm, s),
    display: (v, i) => (i ? v * 0.621371 : v), unit: (i) => (i ? 'mi' : 'km'), fmt: (d) => num(d, 2),
  },
  duration: {
    supports: ALL, value: (r, s) => pick(r.polar.durationSec, r.apple.durationSec, r.komoot.durationSec, s),
    display: (v) => v / 60, unit: () => '', fmt: (d) => duration(d * 60),
  },
  pace: {
    supports: ALL, value: (r, s) => pick(r.polar.paceSecPerKm, r.apple.paceSecPerKm, r.komoot.paceSecPerKm, s),
    display: (v, i) => (i ? v * 1.609344 : v) / 60, unit: (i) => (i ? '/mi' : '/km'), fmt: (d) => minSec(d * 60),
  },
  avgHR: {
    supports: ALL, value: (r, s) => pick(r.polar.avgHR, r.apple.avgHR, r.komoot.avgHR, s),
    display: (v) => v, unit: () => 'bpm', fmt: (d) => num(d, 0),
  },
  maxHR: {
    supports: (s) => s === 'polar', value: (r, s) => pick(r.polar.maxHR, null, null, s),
    display: (v) => v, unit: () => 'bpm', fmt: (d) => num(d, 0),
  },
  calories: {
    supports: (s) => s !== 'komoot', value: (r, s) => pick(r.polar.calories, r.apple.totalKcal, null, s),
    display: (v) => v, unit: () => 'kcal', fmt: (d) => num(d, 0),
  },
  fatBurn: {
    supports: (s) => s === 'polar', value: (r, s) => pick(r.polar.fatBurnPct, null, null, s),
    display: (v) => v, unit: () => '%', fmt: (d) => num(d, 0),
  },
  runningIndex: {
    supports: (s) => s === 'polar', value: (r, s) => pick(r.polar.runningIndex, null, null, s),
    display: (v) => v, unit: () => '', fmt: (d) => num(d, 0),
  },
  elevation: {
    supports: (s) => s !== 'polar', value: (r, s) => pick(null, r.apple.elevationM, r.komoot.elevationM, s),
    display: (v, i) => (i ? v * 3.28084 : v), unit: (i) => (i ? 'ft' : 'm'), fmt: (d) => num(d, 0),
  },
  power: {
    supports: (s) => s === 'apple', value: (r, s) => pick(null, r.apple.powerW, null, s),
    display: (v) => v, unit: () => 'W', fmt: (d) => num(d, 0),
  },
  cadence: {
    supports: (s) => s === 'apple', value: (r, s) => pick(null, r.apple.cadenceSpm, null, s),
    display: (v) => v, unit: () => 'spm', fmt: (d) => num(d, 0),
  },
  temperature: {
    env: true, supports: ALL, value: (r) => r.temperatureC,
    display: (v, i) => (i ? (v * 9) / 5 + 32 : v), unit: (i) => (i ? '°F' : '°C'), fmt: (d) => num(d, 1),
  },
  humidity: {
    env: true, supports: ALL, value: (r) => r.humidityPct,
    display: (v) => v, unit: () => '%', fmt: (d) => num(d, 0),
  },
  efficiency: {
    supports: ALL,
    value: (r, s) => {
      const km = METRICS.distance.value(r, s), sec = METRICS.duration.value(r, s), hr = METRICS.avgHR.value(r, s);
      if (km == null || sec == null || hr == null || sec <= 0 || hr <= 0) return null;
      return ((km * 1000) / (sec / 60)) / hr;
    },
    display: (v) => v, unit: () => 'm/min/bpm', fmt: (d) => num(d, 2),
  },
};

export const metricName = (key) => t(`metric.${key}`);

export function metricText(key, v, imp) {
  const m = METRICS[key];
  const s = m.fmt(m.display(v, imp));
  const u = m.unit(imp);
  return u ? `${s} ${u}` : s;
}
export function metricTitle(key, imp) {
  const u = METRICS[key].unit(imp);
  return u ? `${metricName(key)} (${u})` : metricName(key);
}
