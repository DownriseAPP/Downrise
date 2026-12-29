// 6.1: wat je overhoudt aan een seizoen en aan een belangrijk level. Alles volgt uit je medailles en je level, dus niemand kan het verzinnen en je raakt het nooit meer kwijt.
// Geeft geen XP en geen rankpunten.
import { RANKS, BANNER_FROM } from './rules.js';
export const PRIZE_FROM = '2027-01';                       // vanaf het seizoen met de zwaardere ranks; de makkelijke ranks van december tellen niet mee
export const MILES = [10, 25, 50, 75, 100, 125, 150];
const RARE = { 3: 'rare', 4: 'rare', 5: 'epic', 6: 'epic', 7: 'legendary', 8: 'legendary', 9: 'mythic' };
const MONTH = [['Januari', 'January'], ['Februari', 'February'], ['Maart', 'March'], ['April', 'April'], ['Mei', 'May'], ['Juni', 'June'], ['Juli', 'July'], ['Augustus', 'August'], ['September', 'September'], ['Oktober', 'October'], ['November', 'November'], ['December', 'December']];
export const backId = (month, rank) => `s${month.slice(2, 4)}${month.slice(5)}${rank}`;
// Het seizoen achter een achtergrond: 's27019' is januari 2027, afgesloten op Immortal.
export function seasonBack(id) {
  const m = /^s(\d\d)(0[1-9]|1[0-2])([3-9])$/.exec(id || ''); if (!m) return null; const rank = +m[3], q = MONTH[m[2] - 1], y = 2000 + +m[1];
  return { id, slot: 'back', at: 'season', rarity: RARE[rank], rank, month: `${y}-${m[2]}`, c: [RANKS[rank].color, '#0b0d0c'], name: [`${RANKS[rank].name}, ${q[0].toLowerCase()} ${y}`, `${RANKS[rank].name}, ${q[1]} ${y}`] };
}
// De sleutels die in je verzameling horen, met het moment waarop je ze kreeg. champ:n is je beste seizoen, voor de seizoensrand.
export function prizes(medals, levelLog, level) {
  const out = {}, when = (l) => levelLog.find((e) => e.level >= l)?.ts || 1; let best = 0, at = 0;
  for (const m of medals || []) if (m.month >= PRIZE_FROM && m.rank >= BANNER_FROM) {
    const [y, mm] = m.month.split('-').map(Number), ts = new Date(y, mm, 1).getTime(); out[`back:${backId(m.month, m.rank)}`] = ts;
    if (m.rank > best) { best = m.rank; at = ts; }
    if (m.rank === 9) out['show:immortal'] ??= ts;
  }
  if (best) out[`champ:${best}`] = at; if (level >= 100) out['show:legend'] = when(100);
  return out;
}
// Wat een seizoen op deze rank je oplevert, voor het scherm met uitleg en het afsluitscherm.
export const seasonGives = (month, rank) => (month >= PRIZE_FROM && rank >= BANNER_FROM ? { back: backId(month, rank), frame: `champ:${rank - BANNER_FROM + 1}:${rank}`, title: { 5: 'sdia', 6: 'smas', 7: 'sgm', 8: 'scha', 9: 'simm' }[rank] || '', show: rank === 9 ? 'immortal' : '' } : null);
export const bestSeason = (box) => Object.keys(box || {}).reduce((a, k) => Math.max(a, +(/^champ:(\d)$/.exec(k)?.[1] || 0)), 0);
