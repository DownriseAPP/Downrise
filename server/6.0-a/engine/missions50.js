// De uitdagingen zoals ze tot 5.1 waren. Alleen nog voor dagen, weken en evenementen die toen al begonnen waren: zo verandert er niets aan wat je had.
// Nieuwe uitdagingen staan in challenges.js.
import { V30_DAY, hash, weekStart, addDays, dayNum, numDay, monthKey, weekday } from './rules.js';

export const scaleOf = (avg) => (avg < 15 ? 0 : avg < 40 ? 1 : avg < 80 ? 2 : avg < 150 ? 3 : 4);
const pick = (arr, seed) => arr[hash(seed) % arr.length];
// Grote getallen leesbaar: 1.600 in het Nederlands, 1,600 in het Engels.
const grp = (t) => t.map((x, i) => x.replace(/\d{4,}/g, (m) => m.replace(/\B(?=(\d{3})+$)/g, i ? ',' : '.')));
const c = (id, icon, type, n, xp, title) => ({ id, icon, type, n, xp, title: grp(title) });

export function dailyChallenges(day, s, hist = {}) {
  const v = [15, 25, 50, 80, 120][s], X = [10, 12, 14, 17, 20][s], out = [];
  out.push(c('vol', 'flame', 'reps', v, X, [`Doe ${v} push-ups`, `Do ${v} push-ups`]));
  const sets = [2, 3, 3, 4, 5][s], more = day >= V30_DAY;
  if (more && (hist.days || 0) < 2) out[0] = c('one', 'play', 'sessions', 1, 10, ['Voltooi één training', 'Complete one workout']); // je allereerste missies zijn haalbaar
  out.push(pick([
    c('sets', 'layers', 'sets', sets, X, [`Voltooi ${sets} sets`, `Complete ${sets} sets`]),
    c('two', 'repeat-2', 'sessions', 2, 10, ['Voltooi 2 trainingen', 'Complete 2 workouts']),
    c('min', 'timer', 'timed', 1, 10, ['Doe een training op tijd', 'Do a timed workout']),
    ...(more ? [c('goal', 'target', 'dGoal', 1, X, ['Haal je dagdoel', 'Hit your daily goal']), c('int', 'wind', 'dInt', 1, X, ['Doe een intervaltraining', 'Do an interval workout'])] : []),
  ], day + 'b'));
  const half = Math.max(5, Math.round((hist.bestSet || 8) * 0.6)), cl = Math.max(8, Math.round(v / 2));
  const third = [
    c('clean', 'sparkles', 'clean', cl, X, [`${cl} push-ups met score 80+`, `${cl} push-ups scoring 80+`]),
    c('set', 'zap', 'bestSet', half, X, [`${half} push-ups in één set`, `${half} push-ups in one set`]),
  ];
  if ((hist.days || 0) >= 5 && hist.bestDay < 400) third.push(c('rec', 'trending-up', 'reps', hist.bestDay + 1, 20, [`Verbreek je dagrecord (${hist.bestDay})`, `Beat your daily record (${hist.bestDay})`]));
  out.push(pick(third, day + 'c'));
  return out.map((x) => ({ ...x, id: `d:${day}:${x.id}`, span: 'day', from: day, until: day }));
}

export const weeklyChallenges = (day, s) => once(`w${weekStart(day)}|${s}`, () => weeklyOf(day, s));
function weeklyOf(day, s) {
  const more = weekStart(day) >= V30_DAY, w = weekStart(day), v = [100, 200, 300, 500, 800][s], d = [3, 4, 5, 5, 5][s], X = [30, 38, 45, 52, 60][s];
  const out = [
    c('vol', 'mountain', 'wReps', v, X, [`${v} push-ups deze week`, `${v} push-ups this week`]),
    c('days', 'calendar-check', 'wDays', d, X, [`Train minimaal ${d} dagen`, `Train at least ${d} days`]),
    pick([
      c('goals', 'target', 'wGoals', 3, X, ['Behaal 3 dagdoelen', 'Hit 3 daily goals']),
      c('pr', 'trophy', 'wPrs', 1, 40, ['Verbreek een persoonlijk record', 'Break a personal record']),
      c('sets', 'layers', 'wSets', 10 + s * 3, X, [`Voltooi ${10 + s * 3} sets`, `Complete ${10 + s * 3} sets`]),
      ...(more ? [c('ses', 'dumbbell', 'wSessions', d, X, [`Voltooi ${d} trainingen`, `Complete ${d} workouts`])] : []),
    ], w + 'c'),
  ];
  return out.map((x) => ({ ...x, id: `w:${w}:${x.id}`, span: 'week', from: w, until: addDays(w, 6) }));
}

// Week- en maandmissies zijn de hele week of maand gelijk. Eén keer maken is genoeg; de rekenkern vraagt er elke dag van je geschiedenis om.
const kept = new Map(), once = (key, make) => { let v = kept.get(key); if (!v) { if (kept.size > 600) kept.clear(); kept.set(key, (v = make())); } return v; };
const lastOfMonth = (d) => { let k = d; while (monthKey(addDays(k, 1)) === monthKey(d)) k = addDays(k, 1); return k; };
export const monthlyChallenges = (day, s, prev = 0) => once(`m${monthKey(day)}|${s}|${prev}`, () => monthlyOf(day, s, prev));
function monthlyOf(day, s, prev) {
  const m = monthKey(day), v = [400, 900, 1600, 2600, 4000][s], cl = [150, 350, 650, 1100, 1700][s], d = [10, 12, 14, 16, 18][s], g = [8, 10, 12, 14, 16][s], X = [100, 125, 150, 175, 200][s];
  const out = [
    c('vol', 'mountain-snow', 'mReps', v, X, [`${v} push-ups deze maand`, `${v} push-ups this month`]),
    c('days', 'calendar-days', 'mDays', d, X, [`Train op ${d} dagen`, `Work out on ${d} days`]),
    pick([
      c('clean', 'sparkles', 'mClean', cl, X, [`${cl} push-ups met score 80+`, `${cl} push-ups scoring 80+`]),
      c('goals', 'target', 'mGoals', g, X, [`Haal ${g} keer je dagdoel`, `Hit your daily goal ${g} times`]),
      ...(m + '-01' >= V30_DAY ? [c('ses', 'dumbbell', 'mSessions', d + 2, X, [`Voltooi ${d + 2} trainingen`, `Complete ${d + 2} workouts`]), ...(prev >= 100 && prev <= 6000 ? [c('beat', 'trending-up', 'mReps', prev + 1, X, [`Doe meer dan vorige maand (${prev})`, `Beat last month (${prev})`])] : [])] : []),
    ], m + 'c'),
  ];
  return out.map((x) => ({ ...x, id: `m:${m}:${x.id}`, span: 'month', from: m + '-01', until: lastOfMonth(day) }));
}

// Hoe zwaar een missie is: 1 makkelijk, 2 normaal, 3 zwaar. Alleen om te tonen.
export const difficulty = (x) => ({ rec: 3, pr: 3, beat: 3, one: 1, two: 2, min: 1, int: 2, goal: 2, days: x.span === 'week' ? 1 : 2, vol: { day: 1, week: 2, month: 3 }[x.span] }[x.id.split(':').at(-1)] || 2);

// Doen automatisch mee. key is de soort, voor de exclusieve badges.
const memo = new Map();
export function autoEvents(day, s) {
  const mk = day + s; if (memo.has(mk)) return memo.get(mk);
  const w = weekStart(day), sat = addDays(w, 5), m = monthKey(day), wk = [30, 60, 100, 160, 240][s], mo = [300, 700, 1200, 2000, 3200][s], y = +day.slice(0, 4), mm = +day.slice(5, 7);
  const out = [
    { id: `e:${sat}:weekend`, key: 'weekend', icon: 'swords', name: 'Weekend Warrior', from: sat, until: addDays(sat, 1), xp: 40, n: wk, days: 2, title: [`${wk} push-ups, verdeeld over zaterdag én zondag`, `${wk} push-ups, spread over Saturday and Sunday`] },
    { id: `e:${m}:champ`, key: 'champ', icon: 'crown', name: 'Monthly Champion', from: m + '-01', until: lastOfMonth(day), xp: 150, n: mo, days: 15, title: [`${mo} push-ups op minstens 15 dagen deze maand`, `${mo} push-ups on at least 15 days this month`] },
  ];
  // De eerste volle week van elke maand. Met een server erbij telt een wereldteller iedereen bij elkaar op.
  const first = m + '-01', mon = addDays(first, (8 - weekday(first)) % 7), gl = [50, 100, 175, 275, 400][s];
  out.push({ id: `e:${mon}:global`, key: 'global', icon: 'globe', name: 'First Week', from: mon, until: addDays(mon, 6), xp: 75, n: gl, days: 3, world: true, title: [`${gl} push-ups op minstens 3 dagen, in de eerste volle week van de maand`, `${gl} push-ups on at least 3 days, in the first full week of the month`] });
  if (mm === 12 || mm <= 2) { const a = `${mm === 12 ? y : y - 1}-12-01`, b = addDays(`${mm === 12 ? y + 1 : y}-03-01`, -1), n = [600, 1200, 2200, 3600, 5500][s]; out.push({ id: `e:${a}:winter`, key: 'winter', icon: 'snowflake', name: 'Winter Warrior', from: a, until: b, xp: 400, n, days: 30, title: [`${n} push-ups op 30 dagen, tussen 1 december en eind februari`, `${n} push-ups on 30 days, between December 1st and the end of February`] }); }
  if (mm >= 6 && mm <= 8) { const n = [600, 1200, 2200, 3600, 5500][s]; out.push({ id: `e:${y}-06-01:summer`, key: 'summer', icon: 'sun', name: 'Summer Challenge', from: `${y}-06-01`, until: `${y}-08-31`, xp: 400, n, days: 30, title: [`${n} push-ups op 30 dagen, van juni tot en met augustus`, `${n} push-ups on 30 days, June through August`] }); }
  if (memo.size > 6000) memo.clear(); for (const e of out) e.title = grp(e.title); memo.set(mk, out); return out;
}
// Zelf te starten, op eigen tempo. De speciale (special) duren weken. Ze geven weinig XP, maar wel een badge, een titel of een rand die je op geen andere manier krijgt.
// of: wat er telt. Zonder of zijn dat push-ups; 'clean' zijn push-ups met score 80 of hoger, 'best' is je langste set in die periode.
export const JOINABLE = {
  c7: { icon: 'flame', name: '7 Day Push-up Challenge', len: 7, xp: 75, make: (s) => { const n = [10, 20, 35, 50, 80][s]; return { days: 7, per: n, n: n * 7, title: [`7 dagen lang elke dag ${n} push-ups`, `${n} push-ups every day for 7 days`] }; } },
  c30: { icon: 'sprout', name: '30 Day Challenge', len: 30, xp: 200, make: (s) => { const n = [400, 800, 1500, 2500, 4000][s]; return { days: 20, n, title: grp([`${n} push-ups in 30 dagen, op minstens 20 dagen. Met 10 rustdagen.`, `${n} push-ups in 30 days, on at least 20 days. With 10 rest days.`]) }; } },
  c1000: { icon: 'mountain-snow', name: '1.000 Push-up Challenge', len: 30, xp: 200, make: () => ({ days: 1, n: 1000, title: ['1.000 push-ups binnen 30 dagen', '1,000 push-ups within 30 days'] }) },
  s28: { special: true, icon: 'mountain', name: 'Four Week Foundation', len: 28, xp: 120, gives: ['de titel Fundament', 'the Foundation title'], make: (s) => { const n = [250, 600, 1100, 1900, 3000][s]; return { days: 16, n, title: grp([`${n} push-ups in 4 weken, op minstens 16 dagen`, `${n} push-ups in 4 weeks, on at least 16 days`]) }; } },
  pure: { special: true, icon: 'circle-star', name: 'Pure Form', len: 42, xp: 120, of: 'clean', gives: ['de rand Waterpas', 'the Spirit Level frame'], make: (s) => { const n = [200, 450, 800, 1400, 2200][s]; return { days: 12, n, title: grp([`${n} push-ups met score 80 of hoger in 6 weken, op minstens 12 dagen met 8 of meer nette`, `${n} push-ups scoring 80 or higher in 6 weeks, on at least 12 days with 8 or more clean ones`]) }; } },
  up: { special: true, icon: 'trending-up', name: 'Breakthrough', len: 42, xp: 120, of: 'best', gives: ['de titel Doorbraak', 'the Breakthrough title'], make: (s, b = 0) => { const n = Math.max(b + 3, Math.ceil(b * 1.2)); return { days: 8, n, base: b, title: [`Til je record in 6 weken van ${b} naar ${n} op rij, en train op minstens 8 dagen`, `Raise your record from ${b} to ${n} in a row in 6 weeks, training on at least 8 days`] }; } },
  c100: { special: true, icon: 'shield-check', name: 'Hundred Days', len: 100, xp: 300, gives: ['de rand Honderd Dagen', 'the Hundred Days frame'], make: (s) => { const n = [1200, 2500, 4600, 7800, 12000][s]; return { days: 60, n, title: grp([`${n} push-ups in 100 dagen, op minstens 60 dagen. Met 40 rustdagen.`, `${n} push-ups in 100 days, on at least 60 days. With 40 rest days.`]) }; } },
};
export const EVENT_METRIC = { weekend: 'evWeekend', champ: 'evChamp', global: 'evGlobal', winter: 'evWinter', summer: 'evSummer', c7: 'ev7', c30: 'ev30', c1000: 'ev1000', s28: 'sp28', pure: 'spForm', up: 'spUp', c100: 'sp100' };
export function joinedEvent(j) {
  const d = JOINABLE[j.id]; if (!d) return null;
  return { id: `e:${j.start}:${j.id}`, key: j.id, icon: d.icon, name: d.name, from: j.start, until: addDays(j.start, d.len - 1), xp: d.xp, joined: true, ...(d.special && { special: true }), ...(d.of && { of: d.of }), ...d.make(j.s | 0, j.b | 0) };
}
// Bij Pure Form telt een dag alleen met genoeg nette herhalingen. Tot 5.1 telde elke trainingsdag mee, ook een met slordige push-ups.
const CLEAN_DAY = 8;
export function eventProgress(e, byDay, today) {
  let reps = 0, days = 0, broken = false; const by = e.of; const min = e.per || 1;
  for (let k = dayNum(e.from), z = Math.min(dayNum(e.until), dayNum(today)); k <= z; k++) {
    const d = numDay(k), q = byDay[d], n = q?.reps || 0, clean = q?.clean || 0;
    if (by === 'best') reps = Math.max(reps, q?.best || 0); else reps += by === 'clean' ? clean : n;
    if (by === 'clean' ? clean >= CLEAN_DAY : n >= min) days++; else if (e.per && d < today) broken = true;
  }
  const p = Math.min(reps / e.n, 1), q = Math.min(days / e.days, 1), done = reps >= e.n && days >= e.days;
  return { reps, active: days, pct: e.days > 1 ? (p + q) / 2 : p, done, failed: !done && (broken || today > e.until) };
}
