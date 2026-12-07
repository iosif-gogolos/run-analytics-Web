const STORE_KEY = 'runanalytics.settings.v1';

export const defaults = {
  lang: 'auto', source: 'polar', rangeDays: 0, imperial: false, hideEmpty: true,
  easyLimit: 131, goal: 108, metricA: 'pace', metricB: 'avgHR', activity: 'all', mobRun: 'next',
};

function load() {
  try { return JSON.parse(localStorage.getItem(STORE_KEY)) || {}; } catch { return {}; }
}

export const state = { ...defaults, ...load(), runs: [], origin: null, status: null };

export function saveSettings() {
  const { runs, origin, status, ...s } = state;
  try { localStorage.setItem(STORE_KEY, JSON.stringify(s)); } catch { /* privater Modus */ }
}
