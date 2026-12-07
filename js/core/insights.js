import { t } from '../i18n/index.js';
import { num, signed, fmtDate } from './format.js';
import { METRICS, metricText, metricName, seriesLabel } from './metrics.js';
import { hasMeasurements } from './csv.js';
import { loads, efficiencyTrend } from './stats.js';

/** Regelbasierte Hinweise – Texte in der aktuellen Sprache. level: 'good' | 'info' | 'warn' */
export function tips(runs, series, easyLimit, imp, now = new Date()) {
  const out = [];
  const day = 86400000;

  const l = loads(runs, series, now);
  if (l) {
    const ratio = l.acute / l.chronic;
    const detail = t('tip.load.detail', {
      acute: metricText('distance', l.acute, imp), chronic: metricText('distance', l.chronic, imp), ratio: num(ratio, 2),
    });
    if (ratio > 1.5) out.push({ level: 'warn', title: t('tip.load.spike.title'), detail: detail + t('tip.load.spike.extra') });
    else if (ratio > 1.3) out.push({ level: 'info', title: t('tip.load.rise.title'), detail });
    else if (ratio < 0.6) out.push({ level: 'info', title: t('tip.load.low.title'), detail: detail + t('tip.load.low.extra') });
    else out.push({ level: 'good', title: t('tip.load.ok.title'), detail });
  } else {
    out.push({ level: 'info', title: t('tip.noRuns.title'), detail: t('tip.noRuns.detail') });
  }

  const since = now.getTime() - 21 * day;
  const recent = runs.filter((r) => r.date && r.date.getTime() >= since && METRICS.avgHR.value(r, series) != null);
  if (recent.length >= 2) {
    const over = recent.filter((r) => METRICS.avgHR.value(r, series) > easyLimit).length;
    out.push({
      level: over === recent.length ? 'warn' : 'info', title: t('tip.easy.title'),
      detail: t('tip.easy.detail', { over, n: recent.length, limit: easyLimit }),
    });
  }

  const e = efficiencyTrend(runs, series);
  if (e && e.prior > 0) {
    const pct = ((e.recent - e.prior) / e.prior) * 100;
    out.push({
      level: pct >= 1 ? 'good' : 'info',
      title: pct >= 1 ? t('tip.eff.up') : pct <= -1 ? t('tip.eff.down') : t('tip.eff.flat'),
      detail: t('tip.eff.detail', { pct: signed(pct, 1), n: e.n }),
    });
  }

  const notes = runs.filter((r) => r.date && r.date.getTime() >= now.getTime() - 14 * day && r.injury);
  if (notes.length) out.push({ level: 'warn', title: t('tip.injury.title'), detail: t('tip.injury.detail', { n: notes.length }) });
  return out;
}

/** Kompakte Textzusammenfassung zum Kopieren (z. B. für einen KI-Assistenten). */
export function summaryText(runs, series, easyLimit, imp) {
  const lines = [t('summary.header', { source: seriesLabel(series), limit: easyLimit })];
  const recent = runs.filter(hasMeasurements).sort((a, b) => a.id - b.id).slice(-8);
  for (const r of recent) {
    const parts = [t('run.label', { id: r.id })];
    if (r.date) parts.push(fmtDate(r.date));
    for (const k of ['distance', 'pace', 'avgHR', 'elevation']) {
      const v = METRICS[k].value(r, series);
      if (v != null) parts.push(`${metricName(k)} ${metricText(k, v, imp)}`);
    }
    if (r.injury) parts.push(t('summary.note', { text: r.injury.slice(0, 80) }));
    lines.push(parts.join(', '));
  }
  const l = loads(runs, series);
  if (l) lines.push(t('summary.load', { acute: num(l.acute, 1), chronic: num(l.chronic, 1) }));
  for (const tip of tips(runs, series, easyLimit, imp)) lines.push(t('summary.hint', { title: tip.title, detail: tip.detail }));
  return lines.join('\n');
}
