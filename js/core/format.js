
import { getLocale, t } from '../i18n/index.js';

const cache = new Map();

function nf(digits) {
  const key = `${getLocale()}|${digits}`;

  if (!cache.has(key)) {
    cache.set(
      key,
      new Intl.NumberFormat(getLocale(), {
        minimumFractionDigits: digits,
        maximumFractionDigits: digits,
      })
    );
  }

  return cache.get(key);
}

export const num = (value, digits = 0) =>
  value == null || !Number.isFinite(Number(value))
    ? '–'
    : nf(digits).format(Number(value));

export const signed = (value, digits = 1) =>
  value == null || !Number.isFinite(Number(value))
    ? '–'
    : (Number(value) >= 0 ? '+' : '−') +
      num(Math.abs(Number(value)), digits);

export function minSec(seconds) {
  if (seconds == null || !Number.isFinite(Number(seconds))) {
    return '–';
  }

  const value = Math.round(Number(seconds));

  return `${Math.floor(value / 60)}:${String(value % 60).padStart(2, '0')}`;
}

export function duration(seconds) {
  if (seconds == null || !Number.isFinite(Number(seconds))) {
    return '–';
  }

  const value = Math.round(Number(seconds));
  const hours = Math.floor(value / 3600);
  const minutes = Math.floor((value % 3600) / 60);
  const remaining = value % 60;

  return hours > 0
    ? `${hours}:${String(minutes).padStart(2, '0')}:${String(remaining).padStart(2, '0')}`
    : `${minutes}:${String(remaining).padStart(2, '0')}`;
}

export function fmtDate(date) {
  if (!date) return t('common.noDate');

  const parsed = date instanceof Date ? date : new Date(date);

  if (Number.isNaN(parsed.getTime())) {
    return t('common.noDate');
  }

  return new Intl.DateTimeFormat(getLocale(), {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(parsed);
}

export const weekLabel = (date) => {
  const parsed = date instanceof Date ? date : new Date(date);

  if (Number.isNaN(parsed.getTime())) return '–';

  return new Intl.DateTimeFormat(getLocale(), {
    day: '2-digit',
    month: '2-digit',
  }).format(parsed);
};
