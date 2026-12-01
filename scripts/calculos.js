export const DAY_MS = 86400000;
export const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
const localDayStartUTC = now => Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());

export function parseDate(value) {
  if (!value || typeof value !== 'string') return null;
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!m) return null;
  const d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
  if (d.getUTCFullYear() !== Number(m[1]) || d.getUTCMonth() !== Number(m[2]) - 1 || d.getUTCDate() !== Number(m[3])) return null;
  return d;
}

export function getFutureMilestones(contest, now = new Date()) {
  const entries = Object.entries(contest?.previsoes || {})
    .map(([kind, item]) => ({ kind, date: parseDate(item?.data), confidence: item?.confianca || 'desconhecida' }))
    .filter(x => x.date && x.date.getTime() >= localDayStartUTC(now))
    .sort((a, b) => a.date - b.date);
  return entries;
}

export function getNextMilestone(contest, now = new Date()) {
  return getFutureMilestones(contest, now)[0] || null;
}

/**
 * Radius 0.14–0.82 follows temporal distance only.
 * Unknown/no future milestone: outer orbit 0.86.
 * Published notice: fixed near the center 0.12.
 * Neither probability nor confidence is consulted here.
 */
export function radarRadius(contest, now = new Date()) {
  if (contest?.situacao?.codigo === 'edital_publicado') return 0.12;
  const next = getNextMilestone(contest, now);
  if (!next) return 0.86;
  const today = localDayStartUTC(now);
  const days = Math.max(0, Math.ceil((next.date.getTime() - today) / DAY_MS));
  return clamp(0.14 + (days / 730) * 0.68, 0.14, 0.82);
}

export function confidenceLabel(value) {
  return ({ alta: 'Alta', media: 'Média', baixa: 'Baixa', desconhecida: 'Desconhecida' })[value] || 'Desconhecida';
}

export function formatDate(value, options = { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'UTC' }) {
  const d = parseDate(value);
  return d ? new Intl.DateTimeFormat('pt-BR', options).format(d) : 'Não informada';
}

export function formatBRL(value) {
  if (value === null || value === undefined || !Number.isFinite(Number(value))) return 'Não informado';
  return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 2 }).format(Number(value));
}

export function daysSince(value, now = new Date()) {
  const d = parseDate(value);
  if (!d) return null;
  const today = localDayStartUTC(now);
  return Math.floor((today - d.getTime()) / DAY_MS);
}

export function deterministicAngle(id = '') {
  let hash = 2166136261;
  for (const char of String(id)) {
    hash ^= char.charCodeAt(0);
    hash = Math.imul(hash, 16777619);
  }
  return ((hash >>> 0) % 360 - 90) * Math.PI / 180;
}

export function probabilityText(contest) {
  const value = contest?.probabilidade_realizacao?.valor;
  return Number.isFinite(value) ? `${value}% (estimativa cadastrada)` : 'Não estimada';
}
