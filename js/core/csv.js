// CSV-Import. Polar / Apple Watch / Komoot bleiben getrennt, fehlende Werte bleiben null (nie 0).
export const ACTIVITY_KEYS = ['run', 'indoor_run', 'walk', 'hike', 'other'];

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

export function seconds(t) {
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
      activity: ACTIVITY_KEYS.includes(s('activity_type')) ? s('activity_type') : 'run',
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

const hasNum = (o) => Object.values(o).some((v) => typeof v === 'number');
export const sourceHasData = (run, s) => hasNum(run[s]);

export function hasMeasurements(r) {
  return hasNum(r.polar) || hasNum(r.apple) || hasNum(r.komoot) ||
    [r.temperatureC, r.humidityPct, r.hydrationL].some((v) => typeof v === 'number');
}
export function hasAnyContent(r) {
  return hasMeasurements(r) || r.date !== null ||
    [r.weather, r.fueling, r.route, r.injury, r.general, r.quality].some((x) => x !== null);
}
