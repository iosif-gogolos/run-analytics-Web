// Reine Logik (ohne DOM): CSV-Import, Metriken, Statistik, Hinweise.
// Grundregeln: Polar / Apple Watch / Komoot werden nie vermischt, fehlende Werte bleiben null (nie 0).

export const SERIES = ['polar', 'apple', 'komoot'];
export const SERIES_LABEL = { polar: 'Polar', apple: 'Apple Watch', komoot: 'Komoot' };
export const SOURCES = [
  { key: 'polar', label: 'Polar', series: ['polar'] },
  { key: 'apple', label: 'Apple Watch', series: ['apple'] },
  { key: 'komoot', label: 'Komoot', series: ['komoot'] },
  { key: 'compare', label: 'Vergleich', series: ['polar', 'apple', 'komoot'] },
];
export const ACTIVITY_LABEL = {
  run: 'Lauf', indoor_run: 'Lauf (Laufband)', walk: 'Gehen', hike: 'Wanderung', other: 'Sonstiges',
};

/* ---------- Formatierung ---------- */
const nf = {};
export function num(v, digits = 0) {
  const k = digits;
  nf[k] = nf[k] || new Intl.NumberFormat('de-DE', { minimumFractionDigits: k, maximumFractionDigits: k });
  return nf[k].format(v);
}
export function signed(v, digits = 1) { return (v >= 0 ? '+' : '−') + num(Math.abs(v), digits); }
export function minSec(sec) {
  const t = Math.round(sec);
  return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`;
}
export function duration(sec) {
  const t = Math.round(sec);
  const h = Math.floor(t / 3600), m = Math.floor((t % 3600) / 60), s = t % 60;
  return h > 0 ? `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}` : `${m}:${String(s).padStart(2, '0')}`;
}
const dateFmt = new Intl.DateTimeFormat('de-DE', { day: '2-digit', month: '2-digit', year: 'numeric' });
export function fmtDate(d) { return d ? dateFmt.format(d) : 'Kein Datum'; }

/* ---------- CSV ---------- */
export function parseCSV(text) {
  if (text.charCodeAt(0) === 0xFEFF) text = text.slice(1);
  const rows = [];
  let row = [], field = '', inQ = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (inQ) {
      if (c === '"') { if (text[i + 1] === '"') { field += '"'; i++; } else inQ = false; }
      else field += c;
    } else if (c === '"') inQ = true;
    else if (c === ',') { row.push(field); field = ''; }
    else if (c === '\n') { row.push(field); field = ''; rows.push(row); row = []; }
    else if (c !== '\r') field += c;
  }
  if (field !== '' || row.length) { row.push(field); rows.push(row); }
  return rows;
}

function seconds(t) {
  if (!t) return null;
  const p = t.split(':').map(Number);
  if (p.some(Number.isNaN)) return null;
  if (p.length === 2) return p[0] * 60 + p[1];
  if (p.length === 3) return p[0] * 3600 + p[1] * 60 + p[2];
  return null;
}

export function parseRuns(text) {
  const rows = parseCSV(text);
  if (!rows.length) return [];
  const idx = {};
  rows[0].forEach((h, i) => { idx[h.trim()] = i; });
  if (idx.run_id === undefined) return [];
  const runs = [];
  for (const row of rows.slice(1)) {
    const s = (k) => {
      const i = idx[k];
      if (i === undefined || i >= row.length) return null;
      const t = row[i].trim();
      return t === '' ? null : t;
    };
    const d = (k) => {
      const t = s(k);
      if (t === null) return null;
      const v = Number(t.replace(',', '.'));
      return Number.isFinite(v) ? v : null;
    };
    const id = parseInt(s('run_id'), 10);
    if (!Number.isFinite(id)) continue;
    let date = null;
    const ds = s('date');
    if (ds && /^\d{4}-\d{2}-\d{2}$/.test(ds)) {
      const [y, m, dd] = ds.split('-').map(Number);
      date = new Date(y, m - 1, dd);
    }
    runs.push({
      id, date,
      activity: ACTIVITY_LABEL[s('activity_type')] ? s('activity_type') : 'run',
      location: s('location'),
      polar: {
        distanceKm: d('polar_distance_km'), durationSec: seconds(s('polar_duration')),
        paceSecPerKm: seconds(s('polar_avg_pace_min_km')), avgHR: d('polar_avg_hr_bpm'),
        maxHR: d('polar_max_hr_bpm'), calories: d('polar_calories_kcal'), fatBurnPct: d('polar_fat_burn_pct'),
        runningIndex: d('polar_running_index'), runningIndexLabel: s('polar_running_index_label'),
      },
      apple: {
        distanceKm: d('apple_distance_km'), durationSec: seconds(s('apple_duration')),
        paceSecPerKm: seconds(s('apple_avg_pace_min_km')), avgHR: d('apple_avg_hr_bpm'),
        activeKcal: d('apple_active_kcal'), totalKcal: d('apple_total_kcal'), elevationM: d('apple_elevation_gain_m'),
        powerW: d('apple_avg_power_w'), cadenceSpm: d('apple_cadence_spm'),
        effortRating: d('apple_effort_rating'), effortLabel: s('apple_effort_label'),
      },
      komoot: {
        distanceKm: d('komoot_distance_km'), durationSec: seconds(s('komoot_duration')),
        paceSecPerKm: seconds(s('komoot_avg_pace_min_km')), avgHR: d('komoot_avg_hr_bpm'),
        elevationM: d('komoot_elevation_gain_m'), activeKcal: d('komoot_active_kcal'),
      },
      temperatureC: d('temperature_c'), humidityPct: d('humidity_pct'), weather: s('weather_description'),
      hydrationL: d('hydration_l'), fueling: s('fueling_notes'), route: s('route_notes'),
      injury: s('injury_notes'), general: s('general_notes'), quality: s('data_quality_notes'),
    });
  }
  return runs.sort((a, b) => a.id - b.id);
}

export function hasMeasurements(r) {
  const nums = [
    ...Object.values(r.polar), ...Object.values(r.apple), ...Object.values(r.komoot),
    r.temperatureC, r.humidityPct, r.hydrationL,
  ].filter((v) => typeof v === 'number');
  return nums.length > 0;
}
export function hasAnyContent(r) {
  return hasMeasurements(r) || r.date !== null ||
    [r.weather, r.fueling, r.route, r.injury, r.general, r.quality].some((t) => t !== null);
}

/* ---------- Metriken ---------- */
const pick = (p, a, k, s) => (s === 'polar' ? p : s === 'apple' ? a : k);
const ALL = () => true;

export const METRICS = {
  distance: {
    title: 'Distanz', supports: ALL,
    value: (r, s) => pick(r.polar.distanceKm, r.apple.distanceKm, r.komoot.distanceKm, s),
    display: (v, i) => (i ? v * 0.621371 : v), unit: (i) => (i ? 'mi' : 'km'), fmt: (d) => num(d, 2),
  },
  duration: {
    title: 'Dauer', supports: ALL,
    value: (r, s) => pick(r.polar.durationSec, r.apple.durationSec, r.komoot.durationSec, s),
    display: (v) => v / 60, unit: () => '', fmt: (d) => duration(d * 60),
  },
  pace: {
    title: 'Pace', supports: ALL,
    value: (r, s) => pick(r.polar.paceSecPerKm, r.apple.paceSecPerKm, r.komoot.paceSecPerKm, s),
    display: (v, i) => (i ? v * 1.609344 : v) / 60, unit: (i) => (i ? '/mi' : '/km'), fmt: (d) => minSec(d * 60),
  },
  avgHR: {
    title: 'Ø Herzfrequenz', supports: ALL,
    value: (r, s) => pick(r.polar.avgHR, r.apple.avgHR, r.komoot.avgHR, s),
    display: (v) => v, unit: () => 'bpm', fmt: (d) => num(d, 0),
  },
  maxHR: {
    title: 'Max. Herzfrequenz', supports: (s) => s === 'polar',
    value: (r, s) => pick(r.polar.maxHR, null, null, s),
    display: (v) => v, unit: () => 'bpm', fmt: (d) => num(d, 0),
  },
  calories: {
    title: 'Kalorien (gesamt)', supports: (s) => s !== 'komoot',
    value: (r, s) => pick(r.polar.calories, r.apple.totalKcal, null, s),
    display: (v) => v, unit: () => 'kcal', fmt: (d) => num(d, 0),
  },
  fatBurn: {
    title: 'Fat-Burn-Anteil', supports: (s) => s === 'polar',
    value: (r, s) => pick(r.polar.fatBurnPct, null, null, s),
    display: (v) => v, unit: () => '%', fmt: (d) => num(d, 0),
  },
  runningIndex: {
    title: 'Running Index', supports: (s) => s === 'polar',
    value: (r, s) => pick(r.polar.runningIndex, null, null, s),
    display: (v) => v, unit: () => '', fmt: (d) => num(d, 0),
  },
  elevation: {
    title: 'Höhenmeter', supports: (s) => s !== 'polar',
    value: (r, s) => pick(null, r.apple.elevationM, r.komoot.elevationM, s),
    display: (v, i) => (i ? v * 3.28084 : v), unit: (i) => (i ? 'ft' : 'm'), fmt: (d) => num(d, 0),
  },
  power: {
    title: 'Leistung', supports: (s) => s === 'apple',
    value: (r, s) => pick(null, r.apple.powerW, null, s),
    display: (v) => v, unit: () => 'W', fmt: (d) => num(d, 0),
  },
  cadence: {
    title: 'Kadenz', supports: (s) => s === 'apple',
    value: (r, s) => pick(null, r.apple.cadenceSpm, null, s),
    display: (v) => v, unit: () => 'spm', fmt: (d) => num(d, 0),
  },
  temperature: {
    title: 'Temperatur', env: true, supports: ALL, value: (r) => r.temperatureC,
    display: (v, i) => (i ? (v * 9) / 5 + 32 : v), unit: (i) => (i ? '°F' : '°C'), fmt: (d) => num(d, 1),
  },
  humidity: {
    title: 'Luftfeuchtigkeit', env: true, supports: ALL, value: (r) => r.humidityPct,
    display: (v) => v, unit: () => '%', fmt: (d) => num(d, 0),
  },
  efficiency: {
    title: 'Effizienz (Tempo pro Puls)', supports: ALL,
    value: (r, s) => {
      const km = METRICS.distance.value(r, s), sec = METRICS.duration.value(r, s), hr = METRICS.avgHR.value(r, s);
      if (km == null || sec == null || hr == null || sec <= 0 || hr <= 0) return null;
      return ((km * 1000) / (sec / 60)) / hr;
    },
    display: (v) => v, unit: () => 'm/min/bpm', fmt: (d) => num(d, 2),
  },
};

export function metricText(key, v, imp) {
  const m = METRICS[key];
  const s = m.fmt(m.display(v, imp));
  const u = m.unit(imp);
  return u ? `${s} ${u}` : s;
}
export function metricTitle(key, imp) {
  const u = METRICS[key].unit(imp);
  return u ? `${METRICS[key].title} (${u})` : METRICS[key].title;
}

/* ---------- Statistik & Diagrammdaten ---------- */
export function seriesFor(source) {
  return source === 'apple' ? 'apple' : source === 'komoot' ? 'komoot' : 'polar';
}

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
  const list = m.env ? ['polar'] : SOURCES.find((s) => s.key === source).series;
  const out = [];
  for (const s of list) {
    const pts = [];
    for (const r of [...runs].sort((a, b) => a.id - b.id)) {
      const v = m.value(r, s);
      if (v != null) pts.push({ x: r.id, y: m.display(v, imp) });
    }
    out.push({ series: m.env ? 'env' : s, label: m.env ? 'Umgebung' : SERIES_LABEL[s], points: pts });
  }
  return out;
}

export function emptyNote(key, source) {
  const m = METRICS[key];
  if (source !== 'compare' && !m.env) {
    const s = SOURCES.find((x) => x.key === source).series[0];
    if (!m.supports(s)) return `Diesen Messwert liefert ${SERIES_LABEL[s]} nicht.`;
  }
  return 'Keine Daten im gewählten Zeitraum.';
}

export function filterRuns(runs, rangeDays, now = new Date()) {
  if (!rangeDays) return runs;
  const cutoff = new Date(now.getFullYear(), now.getMonth(), now.getDate() - rangeDays);
  return runs.filter((r) => r.date && r.date >= cutoff);
}

/* ---------- Wochenumfang, Belastung, Hinweise ---------- */
function weekStart(d) {
  const x = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  const wd = (x.getDay() + 6) % 7; // Montag = 0
  x.setDate(x.getDate() - wd);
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

export function tips(runs, series, easyLimit, imp, now = new Date()) {
  const out = [];
  const day = 86400000;
  const l = loads(runs, series, now);
  if (l) {
    const ratio = l.acute / l.chronic;
    const detail = `Letzte 7 Tage: ${metricText('distance', l.acute, imp)}; Ø der letzten 4 Wochen: ${metricText('distance', l.chronic, imp)} pro Woche (Verhältnis ${num(ratio, 2)}).`;
    if (ratio > 1.5) out.push({ level: 'warn', title: 'Starker Belastungsanstieg', detail: `${detail} Ein schneller Anstieg ist erfahrungsgemäß belastend für Sehnen und Gelenke – eine ruhigere Woche würde das ausgleichen.` });
    else if (ratio > 1.3) out.push({ level: 'info', title: 'Belastung steigt deutlich', detail });
    else if (ratio < 0.6) out.push({ level: 'info', title: 'Belastung zuletzt niedrig', detail: `${detail} Beim Wiedereinstieg lieber schrittweise steigern.` });
    else out.push({ level: 'good', title: 'Belastung im ausgewogenen Bereich', detail });
  } else {
    out.push({ level: 'info', title: 'Keine aktuellen Läufe erfasst', detail: 'In den letzten 28 Tagen ist kein Lauf mit Distanz vorhanden. Trage neue Läufe in data/runs.csv ein.' });
  }

  const since = now.getTime() - 21 * day;
  const recent = runs.filter((r) => r.date && r.date.getTime() >= since && METRICS.avgHR.value(r, series) != null);
  if (recent.length >= 2) {
    const over = recent.filter((r) => METRICS.avgHR.value(r, series) > easyLimit).length;
    out.push({
      level: over === recent.length ? 'warn' : 'info', title: 'Puls im Verhältnis zur Easy-Grenze',
      detail: `${over} von ${recent.length} Läufen der letzten 3 Wochen lagen im Durchschnitt über ${easyLimit} bpm. Nicht jeder Lauf soll locker sein – achte darauf, dass die langen Läufe es sind.`,
    });
  }

  const e = efficiencyTrend(runs, series);
  if (e && e.prior > 0) {
    const pct = ((e.recent - e.prior) / e.prior) * 100;
    out.push({
      level: pct >= 1 ? 'good' : 'info',
      title: pct >= 1 ? 'Effizienz steigt' : pct <= -1 ? 'Effizienz zuletzt niedriger' : 'Effizienz stabil',
      detail: `Letzte 3 Läufe vs. 3 davor: ${signed(pct, 1)} % (Basis: ${e.n} Läufe). Unterschiede bei Strecke, Höhenmetern und Wetter beeinflussen den Wert.`,
    });
  }

  const notes = runs.filter((r) => r.date && r.date.getTime() >= now.getTime() - 14 * day && r.injury);
  if (notes.length) {
    out.push({
      level: 'warn', title: 'Beschwerden in den letzten 14 Tagen notiert',
      detail: `Bei ${notes.length} Lauf/Läufen steht eine Notiz zu Beschwerden. Bei anhaltendem oder zunehmendem Stechen, Schwellung oder Instabilität lass es ärztlich oder physiotherapeutisch abklären.`,
    });
  }
  return out;
}

/** Textzusammenfassung zum Kopieren (z. B. für einen KI-Assistenten deiner Wahl). */
export function summaryText(runs, series, easyLimit, imp) {
  const lines = [`Quelle: ${SERIES_LABEL[series]}. Easy-HF-Grenze: ${easyLimit} bpm.`];
  const recent = runs.filter(hasMeasurements).sort((a, b) => a.id - b.id).slice(-8);
  for (const r of recent) {
    const parts = [`Lauf #${r.id}`];
    if (r.date) parts.push(fmtDate(r.date));
    for (const k of ['distance', 'pace', 'avgHR', 'elevation']) {
      const v = METRICS[k].value(r, series);
      if (v != null) parts.push(`${METRICS[k].title} ${metricText(k, v, imp)}`);
    }
    if (r.injury) parts.push(`Notiz: ${r.injury.slice(0, 80)}`);
    lines.push(parts.join(', '));
  }
  const l = loads(runs, series);
  if (l) lines.push(`Distanz letzte 7 Tage: ${num(l.acute, 1)} km; Ø pro Woche (4 Wochen): ${num(l.chronic, 1)} km.`);
  for (const t of tips(runs, series, easyLimit, imp)) lines.push(`Hinweis: ${t.title} – ${t.detail}`);
  return lines.join('\n');
}

/* ---------- Projektfortschritt ---------- */
export function progress(runs, goal) {
  const g = Math.max(1, goal);
  const done = Math.min(g, Math.max(0, ...runs.filter(hasAnyContent).map((r) => r.id)));
  const byId = new Map(runs.map((r) => [r.id, r]));
  const cells = [];
  let withData = 0;
  for (let i = 1; i <= g; i++) {
    const r = byId.get(i);
    let state = 'open';
    if (i <= done) {
      if (r && hasMeasurements(r)) {
        withData++;
        const n = ['polar', 'apple', 'komoot'].filter((s) => {
          const o = r[s];
          return Object.values(o).some((v) => typeof v === 'number');
        }).length;
        state = n >= 2 ? 'both' : 'single';
      } else state = 'none';
    }
    cells.push({ id: i, state, run: r || null });
  }
  return { goal: g, done, withData, without: Math.max(0, done - withData), remaining: g - done, pct: (done / g) * 100, cells };
}

/** Läufe mit Distanz von Polar und Apple Watch (für den Quellenvergleich). */
export function overlapRuns(runs) {
  return runs.filter((r) => r.polar.distanceKm != null && r.apple.distanceKm != null).sort((a, b) => b.id - a.id);
}
