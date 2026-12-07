// Sprachwahl: Gerätesprache Deutsch → Deutsch, jede andere Sprache → Englisch.
// Manuelle Wahl ('de' | 'en') hat Vorrang vor der automatischen Erkennung.
import de from './de.js';
import en from './en.js';

const DICTS = { de, en };
let lang = 'en';
let locale = 'en-GB';

/** 'de' wenn die bevorzugte Sprache des Geräts Deutsch ist, sonst 'en'. */
export function detectLanguage(nav = globalThis.navigator) {
  const list = nav && nav.languages && nav.languages.length ? nav.languages : [nav && nav.language];
  const first = String(list[0] || 'en').toLowerCase();
  return first.startsWith('de') ? 'de' : 'en';
}

/** Zahlen- und Datumsformat: Deutsch → de-DE; Englisch → Gerätevariante (z. B. en-US), sonst en-GB. */
export function pickLocale(language, nav = globalThis.navigator) {
  if (language === 'de') return 'de-DE';
  const cand = String((nav && nav.language) || '');
  return /^en(-|$)/i.test(cand) ? cand : 'en-GB';
}

/** choice: 'auto' | 'de' | 'en' */
export function initLanguage(choice = 'auto', nav = globalThis.navigator) {
  lang = choice === 'de' || choice === 'en' ? choice : detectLanguage(nav);
  locale = pickLocale(lang, nav);
  return lang;
}

export const getLanguage = () => lang;
export const getLocale = () => locale;
export const availableLanguages = () => Object.keys(DICTS);
export const dictionary = (l) => DICTS[l];

export function t(key, params) {
  let s = DICTS[lang][key];
  if (s === undefined) s = DICTS.en[key];
  if (s === undefined) return key;
  if (params) for (const [k, v] of Object.entries(params)) s = s.split(`{${k}}`).join(String(v));
  return s;
}

/** Pluralisierung über Intl.PluralRules: Schlüssel key_one / key_other. */
export function tn(key, n, params = {}) {
  const cat = new Intl.PluralRules(locale).select(n) === 'one' ? 'one' : 'other';
  return t(`${key}_${cat}`, { n, ...params });
}

/** Übersetzt statische Texte im Dokument (data-i18n, data-i18n-aria). */
export function applyStatic(root = document) {
  root.querySelectorAll('[data-i18n]').forEach((el) => { el.textContent = t(el.dataset.i18n); });
  root.querySelectorAll('[data-i18n-aria]').forEach((el) => el.setAttribute('aria-label', t(el.dataset.i18nAria)));
  if (root.documentElement) root.documentElement.lang = lang;
}
