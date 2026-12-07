import { t } from '../i18n/index.js';
import { state } from '../state.js';

export const $ = (id) => document.getElementById(id);
export const css = (n) => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
export const seriesColor = () => ({ polar: css('--polar'), apple: css('--apple'), komoot: css('--komoot'), env: css('--soft') });

/** Statusmeldung als Schlüssel speichern, damit sie bei Sprachwechsel neu übersetzt wird. */
export function setStatus(key, params, error = false) {
  state.status = key ? { key, params, error } : null;
  renderStatus();
}
export function renderStatus() {
  const el = $('status');
  if (!el) return;
  const s = state.status;
  el.textContent = s ? t(s.key, s.params) : '';
  el.classList.toggle('error', !!(s && s.error));
}

export function textCell(text, cls = '') {
  const td = document.createElement('td');
  td.textContent = text;
  if (cls) td.className = cls;
  return td;
}
