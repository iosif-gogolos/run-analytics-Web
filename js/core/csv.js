
// CSV-Import.
// Polar / Apple Watch / Komoot bleiben getrennt.
// Fehlende Werte bleiben null (niemals automatisch 0).

export const ACTIVITY_KEYS = [
  'run',
  'indoor_run',
  'walk',
  'hike',
  'other',
];

export const SPORT_TYPES = [
  'distance_run',
  'track_field',
];

export function parseCSV(text) {
  if (text.charCodeAt(0) === 0xFEFF) {
    text = text.slice(1);
  }

  const rows = [];
  let row = [];
  let field = '';
  let inQ = false;

  for (let i = 0; i < text.length; i++) {
    const c = text[i];

    if (inQ) {
      if (c === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i++;
        } else {
          inQ = false;
        }
      } else {
        field += c;
      }
    } else if (c === '"') {
      inQ = true;
    } else if (c === ',') {
      row.push(field);
      field = '';
    } else if (c === '\n') {
      row.push(field);
      field = '';
      rows.push(row);
      row = [];
    } else if (c !== '\r') {
      field += c;
    }
  }

  if (field !== '' || row.length) {
    row.push(field);
    rows.push(row);
  }

  return rows;
}

export function seconds(value) {
  if (!value) return null;

  const parts = value.split(':').map(Number);

  if (parts.some(Number.isNaN)) return null;

  if (parts.length === 2) {
    return parts[0] * 60 + parts[1];
  }

  if (parts.length === 3) {
    return parts[0] * 3600 + parts[1] * 60 + parts[2];
  }

  return null;
}

export function parseRuns(text) {
  const rows = parseCSV(text);

  if (!rows.length) return [];

  const idx = {};

  rows[0].forEach((header, i) => {
    idx[header.trim()] = i;
  });

  if (idx.run_id === undefined) return [];

  const runs = [];

  for (const row of rows.slice(1)) {
    const s = (key) => {
      const i = idx[key];

      if (i === undefined || i >= row.length) return null;

      const value = row[i].trim();

      return value === '' ? null : value;
    };

    const d = (key) => {
      const value = s(key);

      if (value === null) return null;

      const number = Number(value.replace(',', '.'));

      return Number.isFinite(number) ? number : null;
    };

    const id = parseInt(s('run_id'), 10);

    if (!Number.isFinite(id)) continue;

    let date = null;
    const dateString = s('date');

    if (dateString && /^\d{4}-\d{2}-\d{2}$/.test(dateString)) {
      const [year, month, day] = dateString.split('-').map(Number);
      date = new Date(year, month - 1, day);
    }

    const requestedSport = s('sport_type');
    const sportType = SPORT_TYPES.includes(requestedSport)
      ? requestedSport
      : 'distance_run';

    runs.push({
      id,
      date,

      // Sport-Auswahl
      sportType,
      discipline: s('discipline'),

      activity: ACTIVITY_KEYS.includes(s('activity_type'))
        ? s('activity_type')
        : 'run',

      location: s('location'),

      polar: {
        distanceKm: d('polar_distance_km'),
        durationSec: seconds(s('polar_duration')),
        paceSecPerKm: seconds(s('polar_avg_pace_min_km')),
        avgHR: d('polar_avg_hr_bpm'),
        maxHR: d('polar_max_hr_bpm'),
        calories: d('polar_calories_kcal'),
        fatBurnPct: d('polar_fat_burn_pct'),
        runningIndex: d('polar_running_index'),
        runningIndexLabel: s('polar_running_index_label'),
      },

      apple: {
        distanceKm: d('apple_distance_km'),
        durationSec: seconds(s('apple_duration')),
        paceSecPerKm: seconds(s('apple_avg_pace_min_km')),
        avgHR: d('apple_avg_hr_bpm'),
        activeKcal: d('apple_active_kcal'),
        totalKcal: d('apple_total_kcal'),
        elevationM: d('apple_elevation_gain_m'),
        powerW: d('apple_avg_power_w'),
        cadenceSpm: d('apple_cadence_spm'),
        effortRating: d('apple_effort_rating'),
        effortLabel: s('apple_effort_label'),
      },

      komoot: {
        distanceKm: d('komoot_distance_km'),
        durationSec: seconds(s('komoot_duration')),
        paceSecPerKm: seconds(s('komoot_avg_pace_min_km')),
        avgHR: d('komoot_avg_hr_bpm'),
        elevationM: d('komoot_elevation_gain_m'),
        activeKcal: d('komoot_active_kcal'),
      },

      // Zusätzliche Disziplin-Daten für Track & Field.
      // Bei normalen Läufen bleiben diese Felder null.
      track: {
        event: s('track_event'),
        result: s('track_result'),
        resultUnit: s('track_result_unit'),
        windMps: d('track_wind_mps'),
        lane: s('track_lane'),
        heat: s('track_heat'),
        attempts: s('track_attempts'),
        meet: s('track_meet'),
      },

      temperatureC: d('temperature_c'),
      humidityPct: d('humidity_pct'),
      weather: s('weather_description'),
      hydrationL: d('hydration_l'),
      fueling: s('fueling_notes'),
      route: s('route_notes'),
      injury: s('injury_notes'),
      general: s('general_notes'),
      quality: s('data_quality_notes'),
    });
  }

  return runs.sort((a, b) => a.id - b.id);
}

const hasNum = (object) =>
  Object.values(object).some((value) => typeof value === 'number');

export const sourceHasData = (run, source) =>
  hasNum(run[source]);

export function hasMeasurements(run) {
  const runningData =
    hasNum(run.polar) ||
    hasNum(run.apple) ||
    hasNum(run.komoot);

  const environmentData = [
    run.temperatureC,
    run.humidityPct,
    run.hydrationL,
  ].some((value) => typeof value === 'number');

  const trackData = [
    run.track?.result,
    run.track?.event,
    run.track?.attempts,
  ].some((value) => value !== null && value !== undefined);

  return runningData || environmentData || trackData;
}

export function hasAnyContent(run) {
  return (
    hasMeasurements(run) ||
    run.date !== null ||
    [
      run.weather,
      run.fueling,
      run.route,
      run.injury,
      run.general,
      run.quality,
    ].some((value) => value !== null)
  );
}
