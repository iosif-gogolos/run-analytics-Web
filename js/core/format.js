import { getLocale, t } from '../i18n/index.js';

const cache = new Map();
function nf(digits) {
  const k = `${getLocale()}|${digits}`;
  if (!cache.has(k)) cache.set(k, new Intl.NumberFormat(getLocale(), { minimumFractionDigits: digits, maximumFractionDigits: digits }));
  return cache.get(k);
}

export const num = (v, digits = 0) => nf(digits).format(v);
export const signed = (v, digits = 1) => (v >= 0 ? '+' : '−') + num(Math.abs(v), digits);

export function minSec(sec) {
  const s = Math.round(sec);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}
export function duration(sec) {
  const s = Math.round(sec);
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), r = s % 60;
  return h > 0 ? `${h}:${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}` : `${m}:${String(r).padStart(2, '0')}`;
}
export function fmtDate(d) {
  if (!d) return t('common.noDate');
  return new Intl.DateTimeFormat(getLocale(), { day: '2-digit', month: '2-digit', year: 'numeric' }).format(d);
}
export const weekLabel = (d) => new Intl.DateTimeFormat(getLocale(), { day: '2-digit', month: '2-digit' }).format(d);
