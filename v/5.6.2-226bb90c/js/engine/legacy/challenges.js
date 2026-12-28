// Bevroren regels van versie 1. Alleen nog nodig om oude trainingen om te rekenen; niet meer aanpassen.
// Dagelijkse, wekelijkse en speciale uitdagingen. Voor iedereen op dezelfde dag gelijk, geschaald naar je eigen niveau.
import { hash, weekStart, addDays, dayNum, monthKey } from './rules.js';

export const scaleOf = (avg) => (avg < 15 ? 0 : avg < 40 ? 1 : avg < 80 ? 2 : avg < 150 ? 3 : 4);
const pick = (arr, seed) => arr[hash(seed) % arr.length];
const c = (id, icon, type, n, xp, title) => ({ id, icon, type, n, xp, title });

export function dailyChallenges(day, s, hist = {}) {
  const v = [15, 25, 50, 80, 120][s], out = [];
  out.push(c('vol', 'flame', 'reps', v, 40 + s * 10, [`Doe ${v} push-ups`, `Do ${v} push-ups`]));
  const sets = [2, 3, 3, 4, 5][s];
  out.push(pick([
    c('sets', 'layers', 'sets', sets, 50, [`Voltooi ${sets} sets`, `Complete ${sets} sets`]),
    c('two', 'repeat-2', 'sessions', 2, 50, ['Voltooi 2 trainingen', 'Complete 2 workouts']),
    c('min', 'timer', 'timed', 1, 50, ['Doe een Timed Challenge', 'Do a Timed Challenge']),
  ], day + 'b'));
  const half = Math.max(5, Math.round((hist.bestSet || 8) * 0.6));
  const third = [
    c('clean', 'sparkles', 'clean', Math.max(8, Math.round(v / 2)), 60, [`${Math.max(8, Math.round(v / 2))} push-ups met score 80+`, `${Math.max(8, Math.round(v / 2))} push-ups scoring 80+`]),
    c('set', 'zap', 'bestSet', half, 60, [`${half} push-ups in één set`, `${half} push-ups in one set`]),
  ];
  if ((hist.days || 0) >= 5 && hist.bestDay < 400) third.push(c('rec', 'trending-up', 'reps', hist.bestDay + 1, 80, [`Verbreek je dagrecord (${hist.bestDay})`, `Beat your daily record (${hist.bestDay})`]));
  out.push(pick(third, day + 'c'));
  return out.map((x) => ({ ...x, id: `d:${day}:${x.id}`, until: day }));
}

export function weeklyChallenges(day, s) {
  const w = weekStart(day), v = [100, 200, 300, 500, 800][s], d = [3, 4, 5, 5, 5][s];
  const out = [
    c('vol', 'mountain', 'wReps', v, 200 + s * 40, [`${v} push-ups deze week`, `${v} push-ups this week`]),
    c('days', 'calendar-check', 'wDays', d, 200, [`Train minimaal ${d} dagen`, `Train at least ${d} days`]),
    pick([
      c('goals', 'target', 'wGoals', 3, 200, ['Behaal 3 dagdoelen', 'Hit 3 daily goals']),
      c('pr', 'trophy', 'wPrs', 1, 250, ['Verbreek een persoonlijk record', 'Break a personal record']),
      c('sets', 'layers', 'wSets', 10 + s * 3, 200, [`Voltooi ${10 + s * 3} sets`, `Complete ${10 + s * 3} sets`]),
    ], w + 'c'),
  ];
  return out.map((x) => ({ ...x, id: `w:${w}:${x.id}`, until: addDays(w, 6) }));
}

const lastOfMonth = (d) => { let n = dayNum(d), k = d; while (monthKey(k) === monthKey(d)) k = addDays(d, ++n - dayNum(d)); return addDays(k, -1); };
// Doen automatisch mee.
export function autoEvents(day, s) {
  const w = weekStart(day), sat = addDays(w, 5), m = monthKey(day), wk = [30, 60, 100, 160, 240][s], mo = [300, 700, 1200, 2000, 3200][s];
  return [
    { id: `e:${sat}:weekend`, icon: 'swords', name: 'Weekend Warrior', from: sat, until: addDays(sat, 1), xp: 300, n: wk, days: 2, title: [`${wk} push-ups, verdeeld over zaterdag én zondag`, `${wk} push-ups, spread over Saturday and Sunday`] },
    { id: `e:${m}:champ`, icon: 'crown', name: 'Monthly Champion', from: m + '-01', until: lastOfMonth(day), xp: 1000, n: mo, days: 15, title: [`${mo} push-ups op minstens 15 dagen deze maand`, `${mo} push-ups on at least 15 days this month`] },
  ];
}
// Zelf te starten, op eigen tempo.
export const JOINABLE = {
  c7: { icon: 'flame', name: '7 Day Push-up Challenge', len: 7, xp: 500, make: (s) => { const n = [10, 20, 35, 50, 80][s]; return { days: 7, per: n, n: n * 7, title: [`7 dagen lang elke dag ${n} push-ups`, `${n} push-ups every day for 7 days`] }; } },
  c30: { icon: 'sprout', name: '30 Day Transformation Challenge', len: 30, xp: 1500, make: (s) => { const n = [400, 800, 1500, 2500, 4000][s]; return { days: 20, n, title: [`${n} push-ups in 30 dagen, op minstens 20 dagen. Met 10 rustdagen.`, `${n} push-ups in 30 days, on at least 20 days. With 10 rest days.`] }; } },
  c1000: { icon: 'mountain-snow', name: '1.000 Push-up Challenge', len: 30, xp: 1200, make: () => ({ days: 1, n: 1000, title: ['1.000 push-ups binnen 30 dagen', '1,000 push-ups within 30 days'] }) },
};
export function joinedEvent(j) {
  const d = JOINABLE[j.id]; if (!d) return null;
  return { id: `e:${j.start}:${j.id}`, key: j.id, icon: d.icon, name: d.name, from: j.start, until: addDays(j.start, d.len - 1), xp: d.xp, joined: true, ...d.make(j.s | 0) };
}
export function eventProgress(e, byDay, today) {
  let reps = 0, days = 0, broken = false;
  for (let d = e.from; d <= e.until && d <= today; d = addDays(d, 1)) {
    const n = byDay[d]?.reps || 0; reps += n; if (n >= (e.per || 1)) days++; else if (e.per && d < today) broken = true;
  }
  const p = Math.min(reps / e.n, 1), q = Math.min(days / e.days, 1), done = reps >= e.n && days >= e.days;
  return { reps, active: days, pct: e.days > 1 ? (p + q) / 2 : p, done, failed: !done && (broken || today > e.until) };
}
