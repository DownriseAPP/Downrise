// Uitdagingen vanaf 5.1. Alle doelen volgen uit je eigen laatste weken (athlete.js) en uit de zwaarte: Makkelijk, Normaal, Zwaar, Heel zwaar of Extreem.
// Een doel wordt één keer bepaald, bij het begin van de dag, week of maand, of als je zelf start. Daarna verandert het niet meer.
// Dagen van vóór 5.1 rekenen met missions50.js, zodat alles wat je al had precies zo blijft.
import { hash, weekStart, addDays, dayNum, numDay, monthKey, weekday, V53_DAY } from './rules.js';
import { joinedEvent as oldJoined, eventProgress as oldProgress, EVENT_METRIC as OLD_METRIC, difficulty as oldWeight } from './missions50.js';

export const DIFF = [['Makkelijk', 'Easy'], ['Normaal', 'Medium'], ['Zwaar', 'Hard'], ['Heel zwaar', 'Very hard'], ['Extreem', 'Extreme']];
// Hoeveel meer dan normaal je doet, per zwaarte.
const TIMES = { day: [1, 1.15, 1.3, 1.5, 1.75], week: [1, 1.15, 1.3, 1.5, 1.7], month: [1, 1.15, 1.3, 1.45, 1.65] };
// Ondergrens per niveau: hier zit een normale uitdaging nooit onder, ook niet na een rustige maand.
const FLOOR = { day: [15, 40, 80, 140, 220], week: [60, 180, 400, 800, 1300], month: [240, 750, 1700, 3400, 5500] }, MOST = { day: 600, week: 3500, month: 14000 };
const CH_XP = { day: [6, 10, 16, 24, 40], week: [20, 35, 55, 85, 140], month: [70, 120, 190, 300, 480], two: [50, 90, 140, 210, 320], long: [140, 220, 340, 500, 750] };

const lim = (n, a, b) => Math.max(a, Math.min(b, n));
// Ronde getallen, want 137 is geen doel.
const nice = (n) => { const s = n < 20 ? 1 : n < 100 ? 5 : n < 300 ? 10 : n < 1000 ? 25 : n < 3000 ? 50 : 100; return Math.max(1, Math.round(n / s) * s); };
const nl = (n) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, '.'), en = (n) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
// Verstandig blijven: wie snel groeit krijgt een doel op basis van wat hij al langer volhoudt, en na een zware dag gaat er een kwart af.
const push = (A, span) => (span === 'day' ? A.hold * (A.tired ? 0.75 : 1) : Math.max(0.75, A.hold));
// Volume voor een dag, week of maand. Beginners krijgen nooit meer dan ze met korte sets veilig kunnen.
function volume(A, span, d, base) {
  const f = TIMES[span][d], low = Math.min(FLOOR[span][A.level] * (f / 1.15) * (A.tired && span === 'day' ? 0.75 : 1), Math.max(base * f * 1.12, A.set * { day: 3, week: 9, month: 36 }[span])), safe = A.level < 2 ? { day: Math.max(10, A.set * 6), week: Math.max(40, A.set * 6 * 5), month: Math.max(160, A.set * 6 * 20) }[span] : MOST[span];
  return nice(lim(Math.max(base * f * push(A, span), low), 5, Math.min(MOST[span], Math.max(safe, base * 1.05))));
}
// Welk deel van je push-ups netjes moet zijn: iets meer dan nu, zodat je techniek vooruitgaat.
const neat = (A, more = 0) => lim(A.clean + 0.12 + more, 0.28, 0.94);
const monthBase = (A, days) => (A.week * days) / 7;
const pick = (l, seed) => l[hash(seed) % l.length];
const HARD = { day: [[0, 1, 1], [1, 2, 1], [2, 2, 2], [2, 3, 3], [3, 3, 3]], alt: [[1, 1, 0], [2, 1, 2], [3, 2, 2], [3, 3, 2], [3, 4, 3]], peak: [[1, 0, 2], [2, 2, 2], [2, 3, 3], [4, 2, 3], [4, 3, 4]] };

// ---- Eén opdracht: [soort, zwaarte, doel, per keer, score, jouw getal] ----
function dailySpecs(day, was, x = {}) {
  const A = x.rest ? { ...was, tired: true } : was;                                       // op een rustdag die je zelf koos hetzelfde als na een zware dag: lichter
  if (A.days < 1) return [['one', 0, 1, 10, 0, 0], ['vol', 0, nice(lim(A.typ * 0.9, 10, 30)), 0, 0, 0], ['clean', 0, 8, 0, 0, 0]];                       // je allereerste dag is haalbaar voor iedereen
  const L = A.level, D = HARD[pick(['day', 'day', 'alt', 'peak'], day + 'z')][L].slice(); if (A.tired) for (let i = 0; i < 3; i++) D[i] = Math.max(0, D[i] - 1);
  const v = (d) => volume(A, 'day', d, A.typ), out = [['vol', D[0], v(D[0]), 0, 0, Math.round(A.typ)]];
  const b = D[1], m = Math.max(3, Math.round(A.set * [0.45, 0.55, 0.65, 0.72, 0.8][b])), two = [
    ['sets', b, lim(Math.round((v(b) * 0.75) / m), 2, 8), m, 0, Math.round(A.set)],
    ['ses', b, 2, Math.max(8, nice(v(b) * 0.5)), 0, Math.round(A.session)],
    ['int', b, 1, Math.max(8, nice(v(b) * 0.5)), 0, 0],
    ...(x.best60 >= 12 ? [['min', b, Math.max(8, Math.round(x.best60 * [0.7, 0.8, 0.9, 1, 1.1][b])), 0, 0, x.best60]] : []),
  ]; out.push(pick(two, day + 'b'));
  const c = D[2], third = [
    ['clean', c, Math.max(6, nice(v(c) * neat(A, 0.05))), 0, 0, 0],
    ...(A.score ? [['score', c, lim(Math.round(A.score + [-3, 0, 2, 4, 6][c]), 65, 96), Math.max(10, nice(A.typ * 0.5)), 0, Math.round(A.score)]] : []),
    ...(A.tired ? [] : [['set', c, Math.max(5, Math.round(A.set * [0.75, 0.85, 0.95, 1, 1.1][c])), 0, 0, Math.round(A.set)]]),
  ];
  // Je dagrecord breken kan alleen als het in de buurt ligt. Hoe verder weg, hoe zwaarder.
  const far = x.bestDay / Math.max(1, A.typ); if (L > 0 && A.days >= 5 && !A.tired && !(A.row >= 6) && far <= 2 && x.bestDay < MOST.day) third.push(['rec', far < 1.25 ? 2 : far < 1.6 ? 3 : 4, x.bestDay + 1, 0, 0, x.bestDay]);
  out.push(pick(third, day + 'c')); return out;
}
// Vanaf 5.3: drie vakken (volume, opbouw, techniek of kracht) met elk meer soorten, en nooit een soort die je gisteren ook had.
// x: {last: soorten van gisteren, prevDay: push-ups op je vorige trainingsdag, best60, best5, bestDay, rest}
const turn = (list, last, seed) => { const l = list.filter((s) => !last.includes(s[0])); return pick(l.length ? l : list, seed); };
const LADDER = [1, 1.15, 1.3, 1.5, 1.75], heavy = (f) => (f < 1.05 ? 0 : f < 1.22 ? 1 : f < 1.4 ? 2 : f < 1.62 ? 3 : 4);
function dailySpecs53(day, was, x = {}) {
  const A = x.rest ? { ...was, tired: true } : was, last = x.last || []; if (A.days < 1) return dailySpecs(day, was, x);
  const L = A.level, D = HARD[pick(['day', 'day', 'alt', 'peak'], day + 'z')][L].slice(); if (A.tired) for (let i = 0; i < 3; i++) D[i] = Math.max(0, D[i] - 1);
  const [a, b, c] = D, v = (d) => volume(A, 'day', d, A.typ), set = Math.round(A.set), ses = Math.round(A.session), one = [['vol', a, v(a), 0, 0, Math.round(A.typ)]]; one.push(one[0]);
  one.push(['big', a, nice(lim(A.session * LADDER[a], Math.max(10, A.set * 1.3), v(a) * 0.95)), 0, 0, ses]);
  { const m = Math.max(4, Math.round(A.set * [0.6, 0.68, 0.75, 0.82, 0.9][a])), k = lim(Math.round((v(a) * 0.55) / m), 2, 6); one.push(['few', a, nice(k * m), k, 0, set]); }
  // Steeds iets meer: tien procent boven je vorige trainingsdag, als dat past bij wat je aankunt.
  const up = Math.max(x.prevDay + 1, Math.ceil(x.prevDay * 1.1)); const uf = heavy(up / Math.max(1, A.typ)); if (!A.tired && x.prevDay >= 10 && uf >= (L > 1 ? 1 : 0) && uf <= (L ? 4 : 2) && up <= v(L ? 4 : 2)) one.push(['more', uf, up, 0, 0, x.prevDay]);
  const first = turn(one, last, day + 'a'), m = Math.max(3, Math.round(A.set * [0.45, 0.55, 0.65, 0.72, 0.8][b])), two = [
    ...(first[0] === 'few' ? [] : [['sets', b, lim(Math.round((v(b) * 0.75) / m), 2, 8), m, 0, set]]),
    ['ses', b, 2, Math.max(8, nice(v(b) * 0.5)), 0, ses], ['int', b, 1, Math.max(8, nice(v(b) * 0.5)), 0, 0],
    ...(x.best60 >= 12 ? [['min', b, Math.max(8, Math.round(x.best60 * [0.7, 0.8, 0.9, 1, 1.1][b])), 0, 0, x.best60]] : []),
    ...(x.best5 >= 20 ? [['five', b, Math.max(15, Math.round(x.best5 * [0.75, 0.85, 0.95, 1.02, 1.12][b])), 0, 0, x.best5]] : []),
  ], third = [
    ['clean', c, Math.max(6, nice(v(c) * neat(A, 0.05))), 0, 0, 0], ['pure', c, 1, Math.max(8, nice(Math.min(A.session * [0.5, 0.65, 0.8, 1, 1.2][c], v(c)))), 0, ses],
    ...(A.score ? [['score', c, lim(Math.round(A.score + [-3, 0, 2, 4, 6][c]), 65, 96), Math.max(10, nice(A.typ * 0.5)), 0, Math.round(A.score)]] : []),
    ...(A.clean >= 0.35 && A.set >= 8 ? [['row', c, Math.max(5, Math.round(A.set * [0.45, 0.55, 0.65, 0.75, 0.85][c])), 0, 0, set]] : []),
    ...(A.tired ? [] : [['set', c, Math.max(5, Math.round(A.set * [0.75, 0.85, 0.95, 1, 1.1][c])), 0, 0, set]]),
  ], far = x.bestDay / Math.max(1, A.typ); if (L > 0 && A.days >= 5 && !A.tired && !(A.row >= 6) && far <= 2 && x.bestDay < MOST.day) third.push(['rec', far < 1.25 ? 2 : far < 1.6 ? 3 : 4, x.bestDay + 1, 0, 0, x.bestDay]);
  return [first, turn(two, last, day + 'b'), turn(third, last, day + 'c')];
}
// Wie halverwege een week of maand begint, krijgt een doel voor de dagen die er nog zijn.
const partOf = (from, len, on) => { const left = on && on > from ? len - (dayNum(on) - dayNum(from)) : len; return left / len > 0.8 ? 1 : left / len; };
const shorten = (specs, p, left) => (p === 1 ? specs : specs.filter((s) => s[0] !== 'rec' && s[0] !== 'beat').map(([k, d, n, m, s, b]) => [k, d, Math.max(1, k === 'days' ? Math.min(left, Math.ceil(n * p)) : ['set', 'more'].includes(k) ? n : nice(n * p)), m, s, b]));
// x.last: soorten van vorige week of maand. x.prev: hoeveel je er toen deed.
const grown = (base, spec, prev, top, least, low) => { const up = Math.max(prev + 1, Math.ceil(prev * 1.1)); const f = heavy(up / Math.max(1, base)); return prev >= least && f >= low && up >= base * 0.8 && up <= top ? [spec, f, up, 0, 0, prev] : null; };
function weeklySpecs(week, A, x = {}) {
  const p = partOf(week, 7, x.on); if (p < 1) return shorten(weeklySpecs(week, A, { last: x.last }), p, Math.round(p * 7));
  const L = A.level, last = x.last || [], q = hash(week + 'z') % 3, dv = [[1, 1, 2], [2, 2, 3], [3, 2, 3], [3, 3, 4], [3, 4, 4]][L][q] - (A.tired ? 1 : 0), dd = [[1, 0, 1], [1, 2, 2], [2, 2, 3], [2, 3, 3], [3, 3, 4]][L][q], dt = [[1, 1, 1], [2, 1, 2], [2, 3, 2], [3, 2, 3], [3, 3, 4]][L][q];
  const days = lim(Math.round(A.freq) + [0, 0, 1, 1, 2][dd], 3, 6), m = Math.max(5, nice(A.typ * [0.4, 0.5, 0.6, 0.7, 0.8][dd])), vol = volume(A, 'week', dv, A.week), s = Math.max(4, Math.round(A.set * [0.45, 0.55, 0.65, 0.72, 0.8][dt])), ses = Math.round(A.session);
  // Eén groot doel: alles bij elkaar, tien procent meer dan vorige week, of een paar flinke trainingen.
  const big = nice(lim(A.session * [0.9, 1, 1.15, 1.3, 1.5][dv], 10, Math.max(12, vol * 0.4))), one = [['vol', dv, vol, 0, 0, Math.round(A.week)], ...(A.days >= 2 ? [['ses', dv, lim(Math.round((vol * 0.85) / big), 2, 6), big, 0, ses]] : [])], more = grown(A.week, 'more', x.prev || 0, volume(A, 'week', 4, A.week), 40, L > 1 ? 1 : 0); if (more && !A.tired) one.push(more, more);
  const two = [['days', dd, days, m, 0, Math.round(A.freq * 10) / 10], ...(A.days >= 2 ? [['mix', dd, [2, 3, 3, 4, 5][dd], Math.max(8, nice(A.typ * 0.35)), 0, 0]] : [])];
  const third = [
    ['clean', dt, Math.max(20, nice(volume(A, 'week', dt, A.week) * neat(A))), 0, 0, 0],
    ['sets', dt, lim(Math.round((volume(A, 'week', dt, A.week) * 0.6) / s), 5, 40), s, 0, Math.round(A.set)],
    ['pure', dt, [1, 2, 2, 3, 4][dt], Math.max(10, nice(A.session * 0.6)), 0, ses],
    ...(A.best >= 8 && A.days >= 4 ? [['set', dt, Math.max(Math.round(A.set) + 1, Math.round(A.best * [0.9, 0.97, 1.03, 1.08, 1.15][dt])), 0, 0, A.best]] : []),
    ...(A.score ? [['good', dt, [2, 3, 3, 4, 5][dt], Math.max(10, nice(A.session * 0.7)), lim(Math.round(A.score + [-2, 1, 2, 3, 5][dt]), 68, 95), Math.round(A.score)]] : []),
  ], far = x.bestWeek / Math.max(1, A.week); if (L > 0 && A.days >= 10 && far <= 1.7 && x.bestWeek < MOST.week) third.push(['rec', far < 1.2 ? 2 : far < 1.45 ? 3 : 4, x.bestWeek + 1, 0, 0, x.bestWeek]);
  return [turn(one, last, week + 'a'), turn(two, last, week + 'b'), turn(third, last, week + 'c')];
}
function monthlySpecs(month, A, x = {}) {
  const first = month + '-01', len = dayNum(addDays(lastOfMonth(first), 1)) - dayNum(first), p = partOf(first, len, x.on); if (p < 1) return shorten(monthlySpecs(month, A, { last: x.last }), p, Math.round(p * len));
  const base = monthBase(A, len), L = A.level, last = x.last || [], q = hash(month + 'z') % 2, dv = [[1, 2], [2, 3], [2, 3], [3, 3], [3, 4]][L][q], dd = [[1, 1], [1, 2], [2, 2], [3, 2], [3, 3]][L][q], dt = [[1, 1], [2, 1], [2, 3], [2, 3], [3, 4]][L][q];
  // Wie net begint krijgt hooguit drie trainingsdagen per week als maanddoel. Meer is nog niet te zeggen, en rust hoort erbij.
  const days = lim(Math.round((A.freq * len) / 7) + [0, 1, 3, 4, 6][dd], 8, A.days < 6 ? 12 : len - 4), m = Math.max(5, nice(A.typ * [0.4, 0.5, 0.6, 0.7, 0.8][dd])), ses = Math.round(A.session), prev = x.prev || 0, more = grown(base, 'more', prev, volume(A, 'month', 4, base), 100, L > 1 ? 1 : 0);
  const one = [['vol', dv, volume(A, 'month', dv, base), 0, 0, Math.round(base)], ...(more ? [more] : [])], two = [['days', dd, days, m, 0, Math.round((A.freq * len) / 7)], ['ses', dd, lim(Math.round(days * 0.6), 5, 18), Math.max(10, nice(A.session * [0.9, 1, 1.15, 1.3, 1.45][dd])), 0, ses]], third = [
    ['clean', dt, Math.max(60, nice(volume(A, 'month', dt, base) * neat(A))), 0, 0, 0],
    ...(A.best >= 8 ? [['set', dt, Math.max(A.best + [0, 1, 2, 3, 4][dt], Math.round(A.best * [1, 1.05, 1.1, 1.15, 1.22][dt])), 0, 0, A.best]] : []),
    ...(A.score ? [['good', dt, Math.max(4, Math.round(days * [0.3, 0.4, 0.5, 0.6, 0.7][dt])), Math.max(10, nice(A.session * 0.7)), lim(Math.round(A.score + [-2, 1, 2, 3, 5][dt]), 68, 95), Math.round(A.score)]] : []),
  ];
  return [turn(one, last, month + 'a'), turn(two, last, month + 'b'), turn(third, last, month + 'c')];
}
const ends = new Map();
function lastOfMonth(d) { const m = monthKey(d); let k = ends.get(m); if (!k) { k = d; while (monthKey(addDays(k, 1)) === m) k = addDays(k, 1); ends.set(m, k); } return k; }

const ICON = { one: 'play', vol: { day: 'flame', week: 'mountain', month: 'mountain-snow' }, sets: 'layers', ses: 'repeat-2', int: 'wind', min: 'timer', big: 'rocket', few: 'layers', five: 'gauge', more: 'trending-up', pure: 'circle-check-big', row: 'fingerprint', mix: 'shapes', clean: 'sparkles', score: 'ruler', good: 'ruler', set: 'zap', rec: 'trending-up', beat: 'trending-up', days: { week: 'calendar-check', month: 'calendar-days' } };
const TEXT = {
  one: (n, m) => [`Voltooi je eerste training, met minstens ${m} push-ups`, `Complete your first workout, with at least ${m} push-ups`],
  vol: (n, m, s, span) => ({ day: [`Doe ${nl(n)} push-ups`, `Do ${en(n)} push-ups`], week: [`${nl(n)} push-ups deze week`, `${en(n)} push-ups this week`], month: [`${nl(n)} push-ups deze maand`, `${en(n)} push-ups this month`] })[span],
  sets: (n, m, s, span) => (n === 1 ? [`Eén set van minstens ${m}`, `One set of at least ${m}`] : span === 'day' ? [`${n} sets van minstens ${m}`, `${n} sets of at least ${m}`] : [`${n} sets van minstens ${m} deze week`, `${n} sets of at least ${m} this week`]),
  ses: (n, m, s, span) => (n === 1 ? [`Eén training van minstens ${nl(m)}`, `One workout of at least ${en(m)}`] : span === 'day' ? [`${n} trainingen van minstens ${m}`, `${n} workouts of at least ${m}`] : [`${n} trainingen van minstens ${nl(m)} deze ${span === 'week' ? 'week' : 'maand'}`, `${n} workouts of at least ${en(m)} this ${span}`]),
  big: (n) => [`${nl(n)} push-ups in één training`, `${en(n)} push-ups in one workout`],
  few: (n, m) => [`${nl(n)} push-ups in één training, in hooguit ${m} sets`, `${en(n)} push-ups in one workout, in ${m} sets at most`],
  five: (n) => [`${nl(n)} push-ups binnen 5 minuten`, `${en(n)} push-ups within 5 minutes`],
  more: (n, m, s, span) => ({ day: [`${nl(n)} push-ups: 10% meer dan je vorige trainingsdag`, `${en(n)} push-ups: 10% more than your last training day`], week: [`${nl(n)} push-ups: 10% meer dan vorige week`, `${en(n)} push-ups: 10% more than last week`], month: [`${nl(n)} push-ups: 10% meer dan vorige maand`, `${en(n)} push-ups: 10% more than last month`] })[span],
  pure: (n, m, s, span) => (n === 1 ? [`Training van minstens ${m} zonder één afgekeurde push-up`, `Workout of at least ${m} without a single rejected push-up`] : [`${n} trainingen van minstens ${m} zonder één afgekeurde push-up`, `${n} workouts of at least ${m} without a single rejected push-up`]),
  row: (n) => [`${n} op rij met score 80 of hoger`, `${n} in a row scoring 80 or higher`],
  mix: (n, m) => [`${n} verschillende soorten training, elk minstens ${m}`, `${n} different kinds of workout, at least ${m} each`],
  int: (n, m) => [`Intervaltraining met minstens ${m} push-ups`, `Interval workout with at least ${m} push-ups`],
  min: (n) => [`${n} push-ups binnen één minuut`, `${n} push-ups within one minute`],
  clean: (n) => [`${nl(n)} push-ups met score 80 of hoger`, `${en(n)} push-ups scoring 80 or higher`],
  score: (n, m) => [`Gemiddelde score van ${n} in een training van ${m} of meer`, `Average score of ${n} in a workout of ${m} or more`],
  good: (n, m, s) => n === 1 ? [`Eén training van minstens ${m} met gemiddeld score ${s}`, `One workout of at least ${m} averaging a score of ${s}`] : [`${n} trainingen van minstens ${m} met gemiddeld score ${s}`, `${n} workouts of at least ${m} averaging a score of ${s}`],
  set: (n, m, s, span) => [`${n} push-ups in één set${span === 'month' ? ', deze maand' : ''}`, `${n} push-ups in one set${span === 'month' ? ', this month' : ''}`],
  rec: (n, m, s, span) => (span === 'day' ? [`Verbreek je dagrecord van ${nl(n - 1)}`, `Beat your daily record of ${en(n - 1)}`] : [`Verbreek je weekrecord van ${nl(n - 1)}`, `Beat your weekly record of ${en(n - 1)}`]),
  beat: (n) => [`Doe meer dan vorige maand: ${nl(n - 1)}`, `Beat last month: ${en(n - 1)}`],
  days: (n, m) => n === 1 ? [`Train op één dag, met minstens ${m} push-ups`, `Train on one day, with at least ${m} push-ups`] : [`Train op ${n} dagen, elke keer minstens ${m}`, `Train on ${n} days, at least ${m} each time`],
};
const SPAN = { day: 'd', week: 'w', month: 'm' };
const okSpec = (l) => Array.isArray(l) && l.length > 0 && l.length <= 5 && l.every((s) => Array.isArray(s) && TEXT[s[0]] && s.slice(1, 6).every(Number.isFinite) && s[1] >= 0 && s[1] <= 4 && s[2] >= 1 && s[2] <= 1e5);
// Van opdracht naar uitdaging. kept: de doelen zoals ze bij het begin zijn vastgelegd; die gaan altijd voor.
function missions(span, key, from, until, make, kept) {
  const k = `${SPAN[span]}:${key}`, specs = okSpec(kept?.[k]) ? kept[k] : make();
  return { key: k, specs, list: specs.map(([kind, d, n, m, s, b]) => ({ id: `${k}:n-${kind}`, kind, d, n, m, s, b, span, from, until, icon: ICON[kind][span] || ICON[kind], xp: CH_XP[span][d], title: TEXT[kind](n, m, s, span) })) };
}
export const dailyMissions = (day, A, x, kept) => missions('day', day, day, day, () => (day >= V53_DAY ? dailySpecs53 : dailySpecs)(day, A, x), kept);
export const weeklyMissions = (week, A, x, kept) => missions('week', week, week, addDays(week, 6), () => weeklySpecs(week, A, x), kept);
export const monthlyMissions = (month, A, x, kept) => missions('month', month, month + '-01', lastOfMonth(month + '-01'), () => monthlySpecs(month, A, x), kept);

// ---- Voortgang: één telling per dag, per week en per maand, alleen uit goedgekeurde trainingen ----
// wo: [push-ups, gemiddelde score, langste set, beste minuut, interval afgemaakt, beste 5 minuten, aantal sets, afgekeurd, langste reeks met score 80+] per training.
// modes: per soort training de meeste push-ups in één keer.
export const tally = () => ({ reps: 0, clean: 0, best: 0, sets: [], wo: [], days: [], kinds: [], modes: {} });
export function progressOf(c, T) {
  const w = T.wo; switch (c.kind) {
    case 'one': return w.some((q) => q[0] >= c.m) ? 1 : 0; case 'vol': case 'rec': case 'beat': case 'more': return T.reps; case 'clean': return T.clean; case 'sets': return T.sets.filter((n) => n >= c.m).length; case 'ses': return w.filter((q) => q[0] >= c.m).length;
    case 'int': return w.filter((q) => q[4] && q[0] >= c.m).length; case 'min': return w.reduce((a, q) => Math.max(a, q[3]), 0); case 'set': return T.best; case 'score': return Math.floor(w.reduce((a, q) => (q[0] >= c.m ? Math.max(a, q[1]) : a), 0)); case 'good': return w.filter((q) => q[0] >= c.m && q[1] >= c.s).length; case 'big': return w.reduce((a, q) => Math.max(a, q[0]), 0); case 'few': return w.reduce((a, q) => (q[6] <= c.m ? Math.max(a, q[0]) : a), 0); case 'five': return w.reduce((a, q) => Math.max(a, q[5]), 0);
    case 'pure': return w.filter((q) => q[0] >= c.m && !q[7]).length; case 'row': return w.reduce((a, q) => Math.max(a, q[8]), 0); case 'mix': return Object.values(T.modes).filter((n) => n >= c.m).length; case 'days': return T.days.filter((n) => n >= c.m).length;
  } return 0;
}
// Waarom dit doel? In gewone taal, met je eigen getal erbij.
export function reason(c) {
  const f = c.b > 0 ? c.n / c.b : 0, x = [String(Math.round(f * 10) / 10).replace('.', ','), String(Math.round(f * 10) / 10)], b = c.b || 0;
  if (c.kind === 'vol' && !b) return ['Een rustig begin. Daarna passen je uitdagingen zich aan jou aan.', 'An easy start. After this your challenges adapt to you.'];
  const more = (what, when) => (f < 0.97 ? [`Je doet normaal ${nl(b)} ${what[0]}. Dit is bewust iets lichter.`, `You normally do ${en(b)} ${what[1]}. This one is a little lighter on purpose.`] : f < 1.05 ? [`Je doet normaal ${nl(b)} ${what[0]}. Dit is ongeveer evenveel.`, `You normally do ${en(b)} ${what[1]}. This is about the same.`] : [`Je doet normaal ${nl(b)} ${what[0]}. Dit is ${x[0]} keer zoveel.`, `You normally do ${en(b)} ${what[1]}. This is ${x[1]} times as much.`]);
  switch (c.kind) {
    case 'vol': return more({ day: ['push-ups per trainingsdag', 'push-ups per training day'], week: ['push-ups per week', 'push-ups a week'], month: ['push-ups per maand', 'push-ups a month'] }[c.span] || ['push-ups', 'push-ups']);
    case 'sets': return [`Je langste sets zijn nu rond de ${b}. Elke set van minstens ${c.m} telt.`, `Your longest sets are around ${b} right now. Every set of at least ${c.m} counts.`]; case 'ses': return [`Een normale training is bij jou ${b} push-ups. Verdeel ze over de ${{ day: 'dag', week: 'week', month: 'maand' }[c.span]}.`, `A normal workout for you is ${b} push-ups. Spread them over the ${c.span}.`];
    case 'int': return ['Tempo wisselen traint je uithouding. Maak de training helemaal af.', 'Changing pace trains your endurance. Finish the whole workout.']; case 'min': return [`Je beste minuut is ${b}.`, `Your best minute is ${b}.`]; case 'clean': return ['Alleen diepe, rustige herhalingen tellen. Neem er de tijd voor.', 'Only deep, controlled reps count. Take your time.'];
    case 'score': case 'good': return [`Je gemiddelde score is nu ${b}.`, `Your average score is ${b} right now.`]; case 'set': return [c.span === 'day' ? `Je langste sets zijn nu rond de ${b}.` : `Je record is ${b} op rij.`, c.span === 'day' ? `Your longest sets are around ${b} right now.` : `Your record is ${b} in a row.`]; case 'rec': case 'beat': return ['Je was er al dichtbij. Tijd om jezelf te verslaan.', 'You have been close before. Time to beat yourself.'];
    case 'days': return c.span === 'month' ? [`Je traint normaal ongeveer ${nl(b)} dagen per maand.`, `You normally train about ${en(b)} days a month.`] : [`Je traint normaal ongeveer ${String(b).replace('.', ',')} dagen per week.`, `You normally train about ${b} days a week.`];
    case 'one': return ['Je eerste training. Daarna weten we wat bij je past.', 'Your first workout. After this we know what suits you.'];
    case 'big': return [`Een normale training is bij jou ${nl(b)} push-ups.`, `A normal workout for you is ${en(b)} push-ups.`]; case 'few': return [`Je langste sets zijn nu rond de ${b}. Hoe minder sets, hoe zwaarder.`, `Your longest sets are around ${b} right now. Fewer sets make it harder.`]; case 'five': return [`Je beste vijf minuten zijn ${nl(b)} push-ups. Rusten mag, de klok loopt door.`, `Your best five minutes are ${en(b)} push-ups. You may rest, the clock keeps running.`];
    case 'more': return { day: [`Op je vorige trainingsdag deed je er ${nl(b)}. Een klein stapje erbij is hoe je sterker wordt.`, `On your last training day you did ${en(b)}. One small step up is how you get stronger.`], week: [`Vorige week deed je er ${nl(b)}. Een klein stapje erbij is hoe je sterker wordt.`, `Last week you did ${en(b)}. One small step up is how you get stronger.`], month: [`Vorige maand deed je er ${nl(b)}. Een klein stapje erbij is hoe je sterker wordt.`, `Last month you did ${en(b)}. One small step up is how you get stronger.`] }[c.span];
    case 'pure': return ['Elke poging moet tellen. Begin rustig en stop een set voordat je vorm weg is.', 'Every attempt has to count. Start calmly and end a set before your form goes.']; case 'row': return ['Allemaal in dezelfde set, zonder slordige ertussen.', 'All in the same set, without a sloppy one in between.'];
    case 'mix': return ['Vrij, op tijd, doelaantal, sets, record, interval of je eigen training. Afwisseling maakt je sterker.', 'Free, timed, target, sets, record, interval or your own workout. Variety makes you stronger.'];
  } return ['', ''];
}

// ---- Uitdagingen met meer eisen: events, 14 dagen, maand en speciaal ----
// Een eis is [soort, doel, per keer, score, vanaf dag, tot dag]. Soorten: reps, clean, days, cdays (dagen met zoveel nette), best, good (trainingen met zo'n score), kinds (verschillende records), all (elke dag).
const need = (byDay, e, q, today) => {
  const [t, n, m = 1, s = 0, a = 0, b = 1e4] = q, z0 = dayNum(e.from), last = Math.min(dayNum(e.until), dayNum(today)), z = Math.min(last, z0 + b); let v = 0, broken = false; const kinds = new Set();
  for (let k = z0 + a; k <= z; k++) {
    const on = numDay(k), d = e.late && on < e.late ? null : byDay[on]?.k; if (t === 'all') { if (d && d.reps >= m) v++; else if (k < dayNum(today)) broken = true; continue; } if (!d) continue;
    if (t === 'reps') v += d.reps; else if (t === 'clean') v += d.clean; else if (t === 'days') v += d.reps >= m; else if (t === 'cdays') v += d.clean >= m; else if (t === 'best') v = Math.max(v, d.best); else if (t === 'good') v += d.wo.filter((w) => w[0] >= m && w[1] >= s).length; else if (t === 'kinds') for (const x of d.kinds) kinds.add(x);
  }
  if (t === 'kinds') v = kinds.size; if (b < 1e4 && dayNum(today) > z0 + b && v < n) broken = true;                                              // dit deel is voorbij en niet gehaald
  // Te weinig dagen over om het nog te halen.
  if ((t === 'days' || t === 'cdays') && !broken) { const d0 = byDay[today]?.k, now = (t === 'days' ? d0?.reps : d0?.clean) || 0; if (v + Math.max(0, dayNum(e.until) - dayNum(today)) + (now >= m ? 0 : 1) < n) broken = true; }
  return { t, n, m, s, a, b, cur: v, done: v >= n, broken };
};
export function eventProgress(e, byDay, today) {
  if (!e.needs) { const p = oldProgress(e, byDay, today); return e.stopped && !p.done ? { ...p, failed: true } : p; }
  const rows = e.needs.map((q) => need(byDay, e, q, today)), done = rows.every((r) => r.done), pct = rows.reduce((a, r) => a + Math.min(1, r.cur / r.n), 0) / rows.length;
  return { rows, pct, done, reps: rows[0].cur, active: rows.some((r) => r.cur > 0), failed: !done && (rows.some((r) => r.broken) || today > e.until || !!e.stopped) };
}
export function needText(r) {
  const w = r.b >= 1e4 ? ['', ''] : r.b - r.a > 7 ? [` van dag ${r.a + 1} tot en met ${r.b + 1}`, ` from day ${r.a + 1} to ${r.b + 1}`] : r.a ? [' in week 2', ' in week 2'] : [' in week 1', ' in week 1'], P = (a, b) => [a + w[0], b + w[1]];
  switch (r.t) {
    case 'reps': return P(`${nl(r.n)} push-ups`, `${en(r.n)} push-ups`); case 'clean': return P(`${nl(r.n)} push-ups met score 80 of hoger`, `${en(r.n)} push-ups scoring 80 or higher`); case 'days': return P(`${r.n} dagen met minstens ${r.m}`, `${r.n} days with at least ${r.m}`); case 'cdays': return P(`${r.n} dagen met minstens ${r.m} nette`, `${r.n} days with at least ${r.m} clean ones`);
    case 'best': return P(`${r.n} op rij in één set`, `${r.n} in a row in one set`); case 'good': return P(`${r.n} trainingen van ${r.m} of meer met gemiddeld score ${r.s}`, `${r.n} workouts of ${r.m} or more averaging a score of ${r.s}`); case 'kinds': return P(`${r.n} verschillende records verbroken`, `${r.n} different records broken`); case 'all': return P(`Elke dag minstens ${r.m}, ${r.n} dagen lang`, `At least ${r.m} every day for ${r.n} days`);
  } return ['', ''];
}
const joinText = (needs) => { const l = needs.map((q) => needText({ t: q[0], n: q[1], m: q[2] || 1, s: q[3] || 0, a: q[4] || 0, b: q[5] ?? 1e4 })), low = (s, i) => (i ? s[0].toLowerCase() + s.slice(1) : s); return [0, 1].map((k) => { const t = l.map((x, i) => low(x[k], i)); return t.length > 1 ? `${t.slice(0, -1).join(', ')} ${k ? 'and' : 'en'} ${t.at(-1)}` : t[0]; }); };

const perDay = (A, f, lo = 5) => Math.max(lo, nice(A.typ * f));
const over = (A, days, f) => nice(Math.max(20, ((A.week * days) / 7) * f * push(A, 'week')));
// Zelf te starten. levels: vanaf welk niveau; diffs: welke zwaartes je mag kiezen. make geeft de eisen, met de eerste als hoofddoel.
export const JOINABLE = {
  // 14 dagen
  v14: { group: 'two', icon: 'mountain', name: ['Volume', 'Volume'], len: 14, about: ['Meer push-ups dan je normaal in twee weken doet.', 'More push-ups than you normally do in two weeks.'], make: (A, d) => [['reps', nice(volume(A, 'week', d, A.week) * 2)], ['days', lim(Math.round(A.freq * 2) - 1 + (d > 2 ? 1 : 0), 6, 12), perDay(A, 0.4)]] },
  k14: { group: 'two', icon: 'calendar-check', name: ['Regelmaat', 'Consistency'], len: 14, about: ['Niet veel op één dag, maar steeds terugkomen.', 'Not a lot in one day, but coming back every time.'], make: (A, d) => [['days', lim(Math.max([8, 9, 10, 11, 12][d], Math.round(A.freq * 2) + [-2, -1, 0, 1, 1][d]), 7, 13), perDay(A, [0.4, 0.5, 0.65, 0.8, 1][d])]] },
  f14: { group: 'two', icon: 'sparkles', name: ['Perfecte vorm', 'Perfect Form'], len: 14, about: ['Alleen nette herhalingen tellen, met score 80 of hoger.', 'Only clean reps count, scoring 80 or higher.'], make: (A, d) => [['clean', Math.max(40, nice(volume(A, 'week', d, A.week) * 2 * neat(A)))], ['cdays', lim([6, 7, 8, 9, 10][d], 5, 11), Math.max(6, nice(A.typ * 0.4))]] },
  o14: { group: 'two', icon: 'chart-line', name: ['Steeds zwaarder', 'Progressive Overload'], len: 14, about: ['Week 1 leg je de basis, in week 2 doe je er een schep bovenop.', 'Week 1 lays the base, in week 2 you add more on top.'], make: (A, d) => { const a = Math.max(20, nice(A.week * [0.85, 1, 1.1, 1.2, 1.35][d])), b = nice(a * [1.1, 1.15, 1.2, 1.25, 1.3][d]); return [['reps', a, 1, 0, 0, 6], ['reps', Math.max(b, a + 5), 1, 0, 7, 13]]; } },
  r14: { group: 'two', icon: 'trophy', name: ['Persoonlijk record', 'Personal Record'], len: 14, about: ['Werk in twee weken toe naar je langste set ooit.', 'Work up to your longest set ever in two weeks.'], ok: (A) => A.best >= 5, why: ['Doe eerst een set van minstens 5.', 'Do a set of at least 5 first.'], make: (A, d) => [['best', Math.max(A.best + [0, 1, 2, 3, 5][d], Math.ceil(A.best * [0.95, 1.03, 1.07, 1.12, 1.2][d]))], ['days', [5, 6, 6, 7, 8][d], perDay(A, 0.5)]] },
  // Week en maand
  c7: { group: 'long', icon: 'flame', name: ['7 dagen op rij', '7 Day Push-up Challenge'], len: 7, half: true, about: ['Elke dag, zonder er een over te slaan.', 'Every day, without skipping one.'], make: (A, d) => [['all', 7, perDay(A, [0.4, 0.55, 0.7, 0.85, 1][d])]] },
  c30: { group: 'long', icon: 'sprout', name: ['30 dagen', '30 Day Challenge'], len: 30, about: ['Een maand volume, met rustdagen erin.', 'A month of volume, with rest days built in.'], make: (A, d) => [['reps', volume(A, 'month', d, monthBase(A, 30))], ['days', lim(Math.round((A.freq * 30) / 7) + (d > 1 ? 2 : 0), 14, 26), perDay(A, 0.4)]] },
  c1000: { group: 'long', icon: 'mountain-snow', name: ['1.000 Push-up Challenge', '1,000 Push-up Challenge'], len: 30, about: ['Eén groot getal binnen 30 dagen. De trap past zich aan jou aan.', 'One big number within 30 days. The step adapts to you.'], step: true, make: (A, d, n = stepsFor(A)[0]) => [['reps', n], ['days', 8, perDay(A, 0.3)]] },
  // Speciaal: weken werk, met iets wat je nergens anders verdient
  w30: { group: 'special', icon: 'shield', name: ['30 Day Warrior', '30 Day Warrior'], len: 30, d: 2, xp: 400, ach: 'spWar', about: ['Dertig dagen, hooguit vier keer overslaan.', 'Thirty days, skipping four at most.'], make: (A) => [['days', 26, perDay(A, 0.5)], ['reps', over(A, 30, 1.25)]] },
  s28: { group: 'special', icon: 'brick-wall', name: ['Four Week Foundation', 'Four Week Foundation'], len: 28, d: 1, xp: 250, ach: 'sp28', about: ['Vier weken bouwen aan een basis die blijft.', 'Four weeks of building a base that lasts.'], make: (A) => [['reps', over(A, 28, 1.2)], ['days', lim(Math.round(A.freq * 4) + 1, 16, 22), perDay(A, 0.4)]] },
  pure: { group: 'special', icon: 'scale', name: ['Pure Form', 'Pure Form'], len: 42, d: 2, xp: 400, ach: 'spForm', about: ['Zes weken alleen maar netjes. Een dag telt pas met genoeg nette herhalingen.', 'Six weeks of nothing but clean reps. A day only counts with enough clean ones.'], make: (A) => { const n = Math.max(200, over(A, 42, 1.05 * neat(A))); return [['clean', n], ['cdays', 15, Math.max(8, nice(A.typ * 0.5))]]; } },
  up: { group: 'special', icon: 'arrow-big-up-dash', name: ['Breakthrough', 'Breakthrough'], len: 42, d: 3, xp: 500, ach: 'spUp', ok: (A) => A.best >= 5, why: ['Doe eerst een set van minstens 5.', 'Do a set of at least 5 first.'], about: ['Til je langste set in zes weken een vijfde omhoog.', 'Raise your longest set by a fifth in six weeks.'], make: (A) => [['best', Math.max(A.best + 3, Math.ceil(A.best * 1.2))], ['days', 15, perDay(A, 0.5)]] },
  prb: { group: 'special', icon: 'trophy', name: ['Personal Record Breaker', 'Personal Record Breaker'], len: 30, d: 3, xp: 500, ach: 'spRec', ok: (A) => A.days >= 10, why: ['Train eerst op 10 dagen, dan zijn je records echt iets waard.', 'Train on 10 days first, so your records really mean something.'], about: ['Verbreek vier van je vijf records: op rij, per minuut, per training, per dag en per week.', 'Break four of your five records: in a row, per minute, per workout, per day and per week.'], make: (A) => [['kinds', 4], ['days', 12, perDay(A, 0.5)]] },
  pfm: { group: 'special', icon: 'ruler', name: ['Perfect Form Master', 'Perfect Form Master'], len: 42, d: 4, xp: 800, ach: 'spMas', level: 1, about: ['Lange trainingen met een score waar anderen voor stoppen.', 'Long workouts at a score that makes others stop.'], make: (A) => [['good', 20, Math.max(20, nice(A.session * 0.8)), lim(Math.round(A.score + 5), 85, 93)], ['clean', Math.max(500, over(A, 42, lim(A.clean + 0.15, 0.6, 0.95)))]] },
  evol: { group: 'special', icon: 'weight', name: ['Elite Volume', 'Elite Volume'], len: 28, d: 4, xp: 900, ach: 'spVol', level: 2, about: ['Vier weken lang veel meer dan je gewend bent. Neem je rustdagen serieus.', 'Four weeks of far more than you are used to. Take your rest days seriously.'], make: (A) => [['reps', lim(over(A, 28, 1.7), 2000, 14000)], ['days', lim(Math.round(A.freq * 4) + 2, 18, 24), perDay(A, 0.6)]] },
  c90: { group: 'special', icon: 'bird', name: ['90 Day Rise', '90 Day Rise'], len: 90, d: 4, xp: 1100, ach: 'sp90', ok: (A) => A.days >= 10, why: ['Train eerst op 10 dagen, dan passen de drie blokken bij jou.', 'Train on 10 days first, so the three blocks fit you.'], about: ['Drie blokken van dertig dagen, en elk blok vraagt meer dan het vorige. Mis je een blok, dan is het voorbij.', 'Three blocks of thirty days, each asking more than the last. Miss a block and it is over.'], make: (A) => { const a = Math.max(300, over(A, 30, 1.1)), b = Math.max(a + 40, over(A, 30, 1.25)), c = Math.max(b + 40, over(A, 30, 1.45)); return [['reps', a, 1, 0, 0, 29], ['reps', b, 1, 0, 30, 59], ['reps', c, 1, 0, 60, 89], ['days', 56, perDay(A, 0.5)]]; } },
  c100: { group: 'special', icon: 'shield-check', name: ['100 Day Discipline', '100 Day Discipline'], len: 100, d: 4, xp: 1200, ach: 'sp100', about: ['Honderd dagen. Tachtig keer op de vloer, twintig keer rust.', 'A hundred days. Eighty times on the floor, twenty times rest.'], make: (A) => [['days', 80, perDay(A, 0.5)], ['reps', Math.max(2500, over(A, 100, 1.2))]] },
  ult: { group: 'special', icon: 'crown', name: ['Ultimate Push-up Challenge', 'Ultimate Push-up Challenge'], len: 60, d: 4, xp: 1500, ach: 'spUlt', level: 2, about: ['Alles tegelijk: volume, regelmaat, kracht en techniek. Zwaarder bestaat hier niet.', 'Everything at once: volume, consistency, strength and technique. There is nothing harder here.'], make: (A) => [['reps', lim(over(A, 60, 1.4), 4000, 30000)], ['days', 48, perDay(A, 0.6)], ['best', Math.max(A.best + 4, Math.ceil(A.best * 1.15))], ['good', 24, Math.max(20, nice(A.session * 0.7)), lim(Math.round(A.score + 3), 82, 92)]] },
};
// De trappen van de duizend-uitdaging: vanaf net onder wat je nu in een maand doet, tot ongeveer het dubbele.
const RUNGS = [250, 500, 750, 1000, 1500, 2000, 3000, 5000, 7500, 10000, 15000];
const stepDiff = (A, n) => { const f = n / Math.max(1, monthBase(A, 30)); return f < 1.05 ? 0 : f < 1.22 ? 1 : f < 1.4 ? 2 : f < 1.62 ? 3 : 4; };
export const stepsFor = (A) => { const b = monthBase(A, 30), l = RUNGS.filter((n) => n >= b * 0.95 && n <= b * 2.1 && choices(A).concat(A.level < 2 ? 3 : []).includes(stepDiff(A, n))); return (l.length ? l : [RUNGS.find((n) => n >= b * 1.05) || RUNGS.at(-1)]).slice(0, 4); };
// Welke zwaartes je mag kiezen. Beginners krijgen geen Extreem, en wie verder is geen Makkelijk.
export const choices = (A) => (A.level === 0 ? [0, 1, 2] : A.level === 1 ? [1, 2, 3, 4] : [2, 3, 4]);
export const joinXp = (j, d, len = j.len) => (j.xp ? j.xp : Math.round(CH_XP[j.group === 'two' ? 'two' : 'long'][d] * (j.half ? 0.4 : 1)));
// Wat er bij het starten wordt vastgelegd. Dit staat daarna in je profiel en verandert niet meer.
export function startOf(id, A, d, step) { const j = JOINABLE[id]; if (!j) return null; const diff = j.step ? stepDiff(A, step ?? stepsFor(A)[0]) : j.d ?? (choices(A).includes(d) ? d : choices(A)[0]); return { d: diff, g: j.make(A, diff, step), w: Math.round(A.week) }; }
export const allowed = (id, A) => { const j = JOINABLE[id]; return !!j && !(j.level > A.level) && (!j.ok || j.ok(A)); };
// Past dit bij wat je op dat moment kon kiezen? Zo niet, dan geldt de lichtste keuze van toen. De ruimte van een kwart vangt op dat je later een training verwijderde of je doel veranderde.
export function fairStart(e, A) {
  const j = JOINABLE[e.key]; if (!j || !A || !e.needs) return e; const opts = j.step ? stepsFor(A).map((n) => startOf(e.key, A, 0, n)) : j.d != null ? [startOf(e.key, A)] : choices(A).map((d) => startOf(e.key, A, d));
  const as = (o) => o.g.length === e.needs.length && o.g.every((q, i) => { const p = e.needs[i]; return p[0] === q[0] && p[1] >= q[1] * 0.75 && (p[2] ?? 1) >= (q[2] ?? 1) * 0.75 && (p[3] ?? 0) >= (q[3] ?? 0) - 5 && (p[4] ?? 0) === (q[4] ?? 0) && (p[5] ?? 1e4) === (q[5] ?? 1e4); });
  const fit = opts.filter(as); if (!fit.length) Object.assign(e, { needs: opts[0].g, n: opts[0].g[0][1], title: joinText(opts[0].g) });
  const d = Math.min(e.d, Math.max(...(fit.length ? fit : [opts[0]]).map((o) => o.d))); if (d !== e.d) Object.assign(e, { d, xp: joinXp(j, d) }); return e;
}
const KINDS = new Set(['reps', 'clean', 'days', 'cdays', 'best', 'good', 'kinds', 'all']), okNeeds = (g) => Array.isArray(g) && g.length > 0 && g.length <= 5 && g.every((q) => Array.isArray(q) && KINDS.has(q[0]) && q.slice(1).every((x) => Number.isFinite(x) || x == null) && q[1] >= 1);
export const EVENT_METRIC = { ...OLD_METRIC, w30: 'spWar', prb: 'spRec', pfm: 'spMas', evol: 'spVol', ult: 'spUlt', c90: 'sp90' };
export function joinedEvent(j) {
  if (!okNeeds(j.g)) { const e = oldJoined(j); if (e && j.x) { e.stopped = true; if (j.x < e.until) e.until = j.x; } return e; }               // begonnen vóór 5.1: loopt door met de doelen van toen
  const q = JOINABLE[j.id]; if (!q) return null; const d = lim(j.d | 0, 0, 4), big = q.step ? [`${nl(j.g[0][1])} Push-up Challenge`, `${en(j.g[0][1])} Push-up Challenge`] : q.name;
  const label = q.group === 'two' ? [`14 dagen ${q.name[0][0].toLowerCase() + q.name[0].slice(1)}`, `14 Days of ${q.name[1]}`] : big;
  return { id: `e:${j.start}:${j.id}`, key: j.id, icon: q.icon, name: label[1], label, from: j.start, until: j.x && j.x < addDays(j.start, q.len - 1) ? j.x : addDays(j.start, q.len - 1), xp: joinXp(q, d), d, joined: true, group: q.group, len: q.len, needs: j.g, n: j.g[0][1], days: 1, title: joinText(j.g), w: j.w | 0, ach: q.ach, ...(q.group === 'special' && { special: true }), ...(j.x && { stopped: true }), ...(j.late && { late: j.late }) }; // late: pas later op de server gezien dan de startdag, dus telt vanaf toen
}

// Waarom dit doel, voor uitdagingen die langer lopen. w: wat je per week deed toen hij begon.
export function eventReason(e) {
  const len = dayNum(e.until) - dayNum(e.from) + 1, part = e.needs?.filter((x) => x[0] === 'reps' && x[5] != null) || [], q = e.needs?.find((x) => x[0] === 'reps' && x[5] == null) || (part.length && ['reps', part.reduce((a, x) => a + x[1], 0), 1]) || e.needs?.find((x) => x[0] === 'clean'); if (!q || !e.w || len < 5) return null;
  const per = Math.round(q[1] / (len / 7)), f = Math.round((per / e.w) * 10) / 10; if (q[0] === 'clean') return [`Dat zijn er ongeveer ${nl(per)} per week, alleen de nette.`, `That is about ${en(per)} a week, clean ones only.`];
  return [`Je deed ongeveer ${nl(e.w)} push-ups per week. Dit vraagt er ${nl(per)}${f > 1.05 ? `, ${String(f).replace('.', ',')} keer zoveel` : ''}.`, `You did about ${en(e.w)} push-ups a week. This asks for ${en(per)}${f > 1.05 ? `, ${f} times as much` : ''}.`];
}

// ---- Doen vanzelf mee ----
// Doelen worden vastgelegd op de eerste dag dat het evenement loopt.
const AUTO_FROM = '2026-12-28';
export function autoEvents(day, A, kept, cache = {}) {
  const w = weekStart(day), sat = addDays(w, 5), m = monthKey(day), first = m + '-01', mon = addDays(first, (8 - weekday(first)) % 7), y = +day.slice(0, 4), mm = +day.slice(5, 7), len = dayNum(lastOfMonth(day)) - dayNum(first) + 1, hard = A.level >= 3 ? 3 : 2, out = [];
  const add = (id, key, icon, name, from, until, d, xp, make, extra = {}) => { if (from < AUTO_FROM) return; const k = `e:${id}`, g = okNeeds(cache[k]) ? cache[k] : okNeeds(kept?.[k]) ? kept[k] : make(); cache[k] = g; out.push({ id: `e:${from}:n-${key}`, key, icon, name, from, until, d, xp, needs: g, w: Math.round(A.week), n: g[0][1], days: 1, title: joinText(g), keep: k, ...extra }); };
  add(`${sat}:weekend`, 'weekend', 'swords', 'Weekend Warrior', sat, addDays(sat, 1), hard, CH_XP.week[hard], () => { const n = nice(Math.max(20, A.typ * 2 * TIMES.day[hard] * push(A, 'week'))); return [['reps', n], ['days', 2, Math.max(5, nice(n * 0.3))]]; });
  add(`${m}:champ`, 'champ', 'crown', 'Monthly Champion', first, lastOfMonth(day), 3, CH_XP.month[3], () => [['reps', Math.max(200, volume(A, 'month', 3, monthBase(A, len)))], ['days', lim(Math.round((A.freq * len) / 7) + 2, 15, len - 5), perDay(A, 0.5)]]);
  add(`${mon}:global`, 'global', 'globe', 'First Week', mon, addDays(mon, 6), 2, 75, () => [['reps', volume(A, 'week', 2, A.week)], ['days', lim(Math.round(A.freq), 4, 6), perDay(A, 0.4)]], { world: true });
  if (mm === 12 || mm <= 2) { const a = `${mm === 12 ? y : y - 1}-12-01`, b = addDays(`${mm === 12 ? y + 1 : y}-03-01`, -1); add(`${a}:winter`, 'winter', 'snowflake', 'Winter Warrior', a, b, 3, 600, () => [['reps', Math.max(1000, over(A, 90, 1.15))], ['days', 45, perDay(A, 0.5)]]); }
  if (mm >= 6 && mm <= 8) add(`${y}-06-01:summer`, 'summer', 'sun', 'Summer Challenge', `${y}-06-01`, `${y}-08-31`, 3, 600, () => [['reps', Math.max(1000, over(A, 92, 1.15))], ['days', 45, perDay(A, 0.5)]]);
  return out;
}
// Hoe zwaar, van 0 tot 4. Missies van vóór 5.1 hebben geen eigen zwaarte; die krijgen de schatting van toen.
export const diffOf = (c) => (c.d != null ? c.d : c.special ? 2 : oldWeight(c) - 1);
