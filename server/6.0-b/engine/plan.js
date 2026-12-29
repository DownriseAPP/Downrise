// Het trainingsplan. Er wordt niets vooruit vastgelegd: het schema wordt elke keer opnieuw uitgerekend uit het plan (doel, dagen, begin) en wat je echt deed.
// Zelfde gegevens geven dus altijd hetzelfde schema, op elk toestel, en een gemiste of extra training werkt meteen door.
//
// Per week:  gehaald → rustig omhoog.  half gehaald → zelfde week nog eens.  bijna niets → zelfde week, en bij twee weken een stapje terug.
// Doe je meer dan gepland, dan groeit het plan mee, hooguit 10% per week. Elke vierde week is licht en eindigt met een test.
//
// plan: {id, start, days: [weekdagen], max, avgWeek, sched?: [{from, days}], to?, type?, focus?, lvl?}. focus en lvl bestaan sinds 5.5: waar je aan werkt en op welk niveau. Een plan zonder die twee rekent precies zoals voorheen.
// type: max (op rij), week (push-ups per week) of weeks (een aantal weken volhouden). sched: dagen die later zijn gewijzigd; wat geweest is blijft staan.
import { addDays, weekStart, weekday, dayNum, V50_WEEK } from './rules.js';
import { PLANS, strain } from './planner.js';
const sum = (a) => a.reduce((x, y) => x + y, 0), clamp = (x, a, b) => Math.max(a, Math.min(b, x)), round = Math.round;
export const KINDS = {
  volume: { icon: 'mountain', name: ['Volume', 'Volume'], text: ['Meer sets op iets meer dan de helft van je maximum. Dit bouwt de meeste spiermassa op.', 'More sets at just over half of your max. This builds the most muscle.'] },
  endurance: { icon: 'wind', name: ['Uithouding', 'Endurance'], text: ['Lichte sets met maar kort rust ertussen. Zo leer je doorgaan als je armen moe worden.', 'Light sets with only a short rest in between. This teaches you to keep going when your arms get tired.'] },
  strength: { icon: 'dumbbell', name: ['Kracht', 'Strength'], text: ['Weinig zware sets, dicht bij je maximum, met lange rust. Dit trekt je maximum omhoog.', 'A few heavy sets close to your max, with long rest. This pulls your max up.'] },
  pyramid: { icon: 'triangle', name: ['Piramide', 'Pyramid'], text: ['Elke set iets zwaarder en daarna weer lichter. Veel werk zonder dat één set te zwaar wordt.', 'Each set a bit heavier, then lighter again. A lot of work without any set getting too hard.'] },
  recovery: { icon: 'leaf', name: ['Herstel', 'Recovery'], text: ['Kort en licht, met perfecte techniek. Je spieren herstellen er sneller van dan van niets doen.', 'Short and light, with perfect form. Your muscles recover faster than from doing nothing.'] },
  form: { icon: 'ruler', name: ['Techniek', 'Technique'], text: ['Kleine sets, zo diep en rustig als je kunt. Tel twee tellen omlaag en één omhoog.', 'Small sets, as deep and controlled as you can. Count two down and one up.'] },
  test: { icon: 'trophy', name: ['Test', 'Test'], text: ['Eén set, zoveel als je netjes kunt. De uitslag bepaalt hoe zwaar de volgende weken zijn.', 'One set, as many clean ones as you can. The result decides how hard the next weeks are.'] },
};
const HARD = new Set(['volume', 'endurance', 'strength', 'pyramid', 'test']), GROW = 1.1; // nooit meer dan 10% per week erbij, ook niet als jij sneller gaat
// Waar je aan wilt werken. mix: welke training op welke dag, bij één tot zes dagen per week. Zware dagen staan nooit vlak achter elkaar; dat bewaakt kindsFor.
export const FOCUS = {
  max: { icon: 'trending-up', name: ['Meer op rij', 'More in a row'], text: ['Je langste set omhoog. Een mix van alles, met elke vierde week een test.', 'Raise your longest set. A mix of everything, with a test every fourth week.'], type: 'max' },
  strength: { icon: 'dumbbell', name: ['Kracht', 'Strength'], text: ['Weinig, zware sets met lange rust. Daar word je sterker van.', 'Few, heavy sets with long rest. That builds strength.'], type: 'max', mix: { 1: ['strength'], 2: ['strength', 'pyramid'], 3: ['strength', 'volume', 'strength'], 4: ['strength', 'recovery', 'pyramid', 'strength'], 5: ['strength', 'recovery', 'volume', 'recovery', 'strength'], 6: ['strength', 'recovery', 'volume', 'recovery', 'strength', 'recovery'] } },
  endure: { icon: 'wind', name: ['Uithouding', 'Endurance'], text: ['Veel lichte sets met korte rust. Je weektotaal groeit rustig mee.', 'Many light sets with short rest. Your weekly total grows steadily.'], type: 'week', mix: { 1: ['endurance'], 2: ['endurance', 'volume'], 3: ['endurance', 'volume', 'endurance'], 4: ['endurance', 'recovery', 'volume', 'endurance'], 5: ['endurance', 'recovery', 'volume', 'recovery', 'endurance'], 6: ['endurance', 'recovery', 'volume', 'recovery', 'endurance', 'recovery'] } },
  form: { icon: 'ruler', name: ['Techniek', 'Technique'], text: ['Kleine sets, diep en rustig. Je doet er minder, maar elke telt.', 'Small sets, deep and slow. You do fewer, but every one counts.'], type: 'weeks', grow: 1.03, mix: { 1: ['form'], 2: ['form', 'form'], 3: ['form', 'volume', 'form'], 4: ['form', 'recovery', 'volume', 'form'], 5: ['form', 'recovery', 'volume', 'recovery', 'form'], 6: ['form', 'recovery', 'volume', 'recovery', 'form', 'recovery'] } },
  habit: { icon: 'calendar-check', name: ['Regelmaat', 'Consistency'], text: ['Haalbare trainingen op vaste dagen. Volhouden is hier het doel, niet zwaarder worden.', 'Doable workouts on fixed days. Keeping it up is the goal here, not getting heavier.'], type: 'weeks', grow: 1.02, mix: { 1: ['volume'], 2: ['volume', 'endurance'], 3: ['volume', 'recovery', 'endurance'], 4: ['volume', 'recovery', 'endurance', 'recovery'], 5: ['volume', 'recovery', 'endurance', 'recovery', 'volume'], 6: ['volume', 'recovery', 'endurance', 'recovery', 'volume', 'recovery'] } },
};
// Vier niveaus. from: vanaf zoveel op rij past het bij je. days: zoveel trainingsdagen stellen we voor. sets: zoveel keer het gewone aantal sets. grow: hoe hard het weektotaal per week hooguit groeit.
export const PLAN_LEVELS = [{ name: ['Beginner', 'Beginner'], from: 0, days: 2, sets: 0.8, grow: 1.06 }, { name: ['Gemiddeld', 'Intermediate'], from: 15, days: 3, sets: 1, grow: 1.08 }, { name: ['Gevorderd', 'Advanced'], from: 35, days: 4, sets: 1.15, grow: 1.07 }, { name: ['Elite', 'Elite'], from: 65, days: 5, sets: 1.3, grow: 1.05 }];
export const planLevel = (best) => PLAN_LEVELS.reduce((a, l, i) => (best >= l.from ? i : a), 0);
// Een passend doel bij wat je nu kunt. Wat je doet in een week is het uitgangspunt, niet wat je zou willen.
export function draftPlan(focus, lvl, max, avgWeek) { const type = FOCUS[focus].type, r = (x, s) => Math.ceil(x / s) * s; return { type, to: type === 'max' ? Math.max(max + 2, max < 10 ? round(max * (focus === 'strength' ? 1.4 : 1.6)) : r(max * (focus === 'strength' ? 1.25 : 1.4), 5)) : type === 'week' ? r(Math.max(60, avgWeek * [1.4, 1.5, 1.4, 1.3][lvl]), 10) : focus === 'form' ? 6 : 8 }; }
const planName = (plan) => (plan.type === 'weeks' ? [`${FOCUS[plan.focus]?.name[0] || 'Volhouden'}, ${plan.to} weken`, `${FOCUS[plan.focus]?.name[1] || 'Keep going'}, ${plan.to} weeks`] : plan.type === 'week' ? [`${plan.to} per week`, `${plan.to} per week`] : [`Naar ${plan.to} op rij`, `To ${plan.to} in a row`]);
const planDef = (plan) => PLANS.find((p) => p.id === plan.id) || (plan.id === 'own' && plan.to > 0 ? { id: 'own', type: ['week', 'weeks'].includes(plan.type) ? plan.type : 'max', to: plan.to, name: planName(plan) } : null);
const daysOn = (plan, date) => { let d = plan.days; for (const s of plan.sched || []) if (s.from <= date) d = s.days; return d; };
// Hoe zwaarder je al traint, hoe langzamer je maximum stijgt. Vaker trainen helpt een beetje.
const pace = (m, k) => (m < 10 ? 0.08 : m < 20 ? 0.06 : m < 35 ? 0.05 : m < 60 ? 0.04 : 0.032) * (k <= 2 ? 0.8 : k >= 4 ? 1.1 : 1);
const MIX = { 1: ['volume'], 2: ['volume', 'strength'], 3: ['volume', 'pyramid', 'strength'], 4: ['volume', 'recovery', 'pyramid', 'strength'], 5: ['volume', 'recovery', 'pyramid', 'recovery', 'strength'], 6: ['volume', 'recovery', 'pyramid', 'recovery', 'strength', 'recovery'] };
// Welke training op welke dag. Twee zware dagen direct achter elkaar komen niet voor.
// Uithouding wisselt om de week af met volume, en bij een plan op weektotaal met de piramide: daar draait het juist om lang volhouden.
function kindsFor(dates, w, light, type, focus) {
  const k = dates.length; if (!k) return []; if (light) return dates.map((d, i) => (type === 'max' && i === k - 1 ? 'test' : 'recovery'));
  const own = FOCUS[focus]?.mix; if (own) { const out = []; dates.forEach((d, i) => { let q = own[Math.min(6, k)][i % Math.min(6, k)]; if (i && dayNum(d) - dayNum(dates[i - 1]) === 1 && HARD.has(out[i - 1]) && HARD.has(q)) q = 'recovery'; out.push(q); }); return out; }
  const old = dates[0] < V50_WEEK, swap = type === 'max' ? 'volume' : 'pyramid', mix = MIX[Math.min(6, k)].map((q) => (!old && q === (k < 3 ? 'volume' : swap) && (w % 2 || (type !== 'max' && k > 2)) ? 'endurance' : q)), out = []; dates.forEach((d, i) => { let q = k === 2 && i === 1 && (old ? w % 2 : w % 4 > 1) ? 'pyramid' : mix[i % mix.length]; if (i && dayNum(d) - dayNum(dates[i - 1]) === 1 && HARD.has(out[i - 1]) && HARD.has(q)) q = 'recovery'; out.push(q); }); return out;
}
// De sets van één training. m: waar je nu ongeveer op zit, wave: 0, 1 of 2 in de zware weken, vol: gewenst totaal (alleen bij een plan op weektotaal).
function setsFor(kind, m, wave, goal, vol = 0, load = 1) {
  const n = (x) => Math.max(m < 6 ? 2 : 3, Math.min(Math.max(2, Math.ceil(m) - 1), round(m * x))), many = (q, k) => Array(load === 1 ? k : Math.max(2, round(k * load))).fill(q);
  if (kind === 'test') return { sets: [Math.max(3, round(Math.min(m * 1.05, goal)))], rest: 0 };
  if (kind === 'recovery') return { sets: many(n(vol ? clamp(vol / 3 / m, 0.3, 0.45) : 0.4), 3), rest: 60 };
  if (kind === 'form') return { sets: vol ? many(n(clamp(vol / clamp(round(vol / (m * 0.42)), 3, 9) / m, 0.25, 0.5)), clamp(round(vol / (m * 0.42)), 3, 9) / load) : many(n(0.42), 4), rest: 90 };
  if (vol) { // op weektotaal: de setgrootte volgt je maximum, het aantal sets het totaal
    if (kind === 'pyramid') { const k = clamp(round(vol / (m * 0.52)) | 1, 5, 11), h = (k - 1) / 2, wgt = Array.from({ length: k }, (_, i) => 0.78 + 0.44 * (1 - Math.abs(i - h) / h)), q = sum(wgt); return { sets: wgt.map((x) => n(Math.min(0.75, (vol * x) / q / m))), rest: 75 }; }
    if (kind === 'endurance') { const k = clamp(round(vol / (m * 0.38)), 5, 18); return { sets: many(n(clamp(vol / k / m, 0.28, 0.5)), k), rest: 40 }; }
    const x = kind === 'strength' ? 0.68 : 0.54, k = clamp(round(vol / (m * x)), 3, kind === 'strength' ? 9 : 14); return { sets: many(n(clamp(vol / k / m, 0.35, 0.75)), k), rest: kind === 'strength' ? 150 : 75 };
  }
  if (kind === 'pyramid') return { sets: [0.4, 0.5, 0.62, 0.5, 0.4].map((x) => n(x + 0.02 * wave)), rest: 90 };
  if (kind === 'endurance') return { sets: many(n(0.36 + 0.02 * wave), 7), rest: 40 };
  return kind === 'strength' ? { sets: many(n(0.68 + 0.02 * wave), 4), rest: 150 } : { sets: many(n(0.52 + 0.02 * wave), 5), rest: 90 };
}
const total = (s) => ({ ...s, total: sum(s.sets) });

export function buildPlan(plan, S) {
  const real = simulate(plan, S); if (!real) return null; const ideal = simulate(plan, S, true), T = S.today, all = real.weeks.flatMap((w) => w.sessions), wkNow = weekStart(T);
  const next = all.find((s) => s.date >= T && s.state !== 'done'), today = real.catchup || all.find((s) => s.date === T) || null, here = (l) => l.weeks.find((w) => w.from === wkNow) || l.weeks.at(-1);
  // Lig je voor of achter op het plan zoals het bij de start bedoeld was?
  const a = here(real).m, b = here(ideal).m, late = (dayNum(real.end) - dayNum(ideal.end)) / 7, ahead = a > b * 1.04 ? 'ahead' : a < b * 0.96 || late > 1.5 ? 'behind' : 'on';
  return { def: real.def, goal: real.def.to, now: real.now, level: Math.round(a), reached: real.reached, weeks: real.weeks, today, next: today && today.state !== 'done' && today.state !== 'part' ? today : next, catchup: real.catchup, done: all.filter((s) => s.state === 'done').length, missed: all.filter((s) => s.state === 'missed').length, count: all.length, end: real.end, first: ideal.end, notes: real.notes, pace: ahead, late: Math.round(late), curve: real.weeks.map((w, i) => ({ from: w.from, m: w.m, best: w.best, plan: ideal.weeks[i]?.m ?? null })), days: daysOn(plan, T) };
}

// ideal: alsof je alles precies deed zoals gepland. Dat is de streep waarmee we je vergelijken.
function simulate(plan, S, ideal = false) {
  const def = planDef(plan); if (!def || !plan.days?.length) return null; const T = S.today, by = S.byDay || {}, reps = (d) => by[d]?.reps || 0, best = (d) => by[d]?.best || 0, isMax = def.type === 'max', isLen = def.type === 'weeks', goal = isLen ? Infinity : def.to, L = PLAN_LEVELS[plan.lvl], F = FOCUS[plan.focus], load = L?.sets || 1, up = isLen ? F?.grow || 1.03 : L?.grow || 1.08; let kept = 0;
  const first = Object.keys(by).sort()[0] || T, peak = (to, n) => { let m = 0; for (let i = 0; i < n; i++) m = Math.max(m, best(addDays(to, -i))); return m; }, w0 = weekStart(plan.start);
  // Startpunt: wat je zelf opgaf, of beter als je dat de laatste zes weken al liet zien.
  let m = Math.max(3, plan.max || 5, peak(addDays(plan.start, -1), 42)), v = isMax ? 0 : Math.max(30, plan.avgWeek || 0) * (isLen ? 0.85 : 1), hard = 0, lost = 0, brake = 1; const weeks = [], notes = [], note = (from, id, x = {}) => { if (!ideal) notes.push({ from, id, ...x }); };
  let top = isMax ? 0 : v, reached = false, wasTired = false; if (isMax && m >= goal) reached = true;
  for (let w = 0; w < 60; w++) {
    const from = addDays(w0, w * 7), end = addDays(from, 6), past = !ideal && end < T, dates = Array.from({ length: 7 }, (_, i) => addDays(from, i)).filter((d) => d >= plan.start && daysOn(plan, d).includes(weekday(d)));
    const light = hard >= 3, last = isLen ? kept >= def.to - 1 : isMax ? m >= goal : v >= goal, wave = Math.min(2, hard), kinds = kindsFor(dates, w, light && !last, def.type, plan.focus); if (last && isMax && kinds.length) { kinds[kinds.length - 1] = 'test'; for (let i = 0; i < kinds.length - 1; i++) kinds[i] = i === kinds.length - 2 ? 'recovery' : kinds[i]; }
    // Verdeling van het weektotaal: volume zwaarst, herstel het lichtst.
    const share = { volume: 1.2, endurance: 1.1, pyramid: 1, strength: 0.85, form: 0.9, recovery: 0.4 }, parts = sum(kinds.map((k) => share[k] || 0)) || 1, aim = isMax ? 0 : (light && !last ? 0.6 : 1) * Math.min(v, goal);
    const sessions = dates.map((date, i) => ({ date, kind: kinds[i], ...total(setsFor(kinds[i], m, wave, goal, isMax ? 0 : (aim * share[kinds[i]]) / parts, isMax && HARD.has(kinds[i]) ? load : 1)), state: 'plan' }));
    // De eerste weken springen nooit ver boven wat je gewend bent, welk niveau je ook koos: hooguit 15% meer dan je gewone week, en daarna 8% per week.
    if (L && isMax && plan.avgWeek > 0) {
      const most = Math.max(m * 5, plan.avgWeek * 1.15 * 1.08 ** w) * (w ? 1 : Math.max(0.35, dates.length / daysOn(plan, plan.start).length)); // begin je halverwege de week, dan hoort daar ook maar een deel bij
      let all = sum(sessions.map((s) => s.total)); // steeds één set eraf bij de grootste training, tot het past
      while (all > most) { const s = sessions.filter((q) => q.kind !== 'test' && q.sets.length > 2).sort((a, b) => b.total - a.total)[0]; if (!s) break; const n = s.total; Object.assign(s, total({ sets: s.kind === 'pyramid' && s.sets.length % 2 ? s.sets.slice(1) : s.sets.slice(0, -1), rest: s.rest })); all -= n - s.total; }
    }
    // Wat geweest is: vermoeid op die dag maakt de training lichter, en ingehaald op een vrije dag erna telt ook.
    let ok = 0, seen = 0; if (!ideal) sessions.forEach((s, i) => {
      if (s.date > T) return; const load = strain(series(by, s.date, first)); if (load !== 'ready' && HARD.has(s.kind) && !(s.date < T && reps(s.date) >= s.total * 0.8)) { const old = s.kind; if (load === 'rest' || s.kind === 'test') Object.assign(s, total(setsFor('recovery', m, 0, goal)), { kind: 'recovery', was: old, tired: load }); else Object.assign(s, total({ sets: s.sets.slice(0, Math.max(2, Math.ceil(s.sets.length * 0.6))), rest: s.rest }), { was: old, tired: load }); if (s.date === T) wasTired = true; }
      const until = sessions[i + 1]?.date || addDays(from, 7); let got = 0, on = null; for (let d = s.date; d < until && d <= T; d = addDays(d, 1)) if (reps(d) > got) { got = reps(d); on = d; }
      const need = s.kind === 'test' ? 0.6 : 0.8; s.got = got; s.on = on; s.state = got >= s.total * need ? 'done' : got >= s.total * 0.35 ? 'part' : s.date < T ? 'missed' : 'plan'; if (s.date < T || s.state === 'done') { seen++; ok += s.state === 'done' ? 1 : s.state === 'part' ? 0.5 : 0; }
    });
    const row = { n: w + 1, from, m: Math.round(m * 10) / 10, light: light && !last, last, sessions, total: sum(sessions.map((s) => s.total)), best: ideal ? null : peak(end < T ? end : T, 7) || null, state: past ? 'past' : from <= T && end >= T ? 'now' : 'next' }; weeks.push(row);
    if (isLen && last && from <= T && sessions.length && sessions.every((s) => s.state === 'done')) reached = true;
    if (reached && !past && end >= T) break; if (last && !past) { if (sessions.length) break; } // zonder dagen in deze week schuift de laatste test naar de volgende
    const k = sessions.length; if (!k) continue; const open = past ? 0 : k - seen, rate = ideal ? 1 : (ok + open) / k; if (isLen) row.kept = rate >= 0.66; const g = pace(m, k) * brake;
    if (light) { hard = 0; if (past) note(from, 'light'); if (!isMax && past && rate < 0.34) lost++; } else if (rate >= 0.66) { hard++; lost = 0; if (isMax) m *= 1 + g; else { v *= up; m *= 1.01; } if (past) note(from, rate < 1 ? 'most' : 'up', { ok, k, g: Math.round((isMax ? g : up - 1) * 100) }); } else if (rate >= 0.34) { hard++; note(from, 'hold', { ok, k }); } else { hard = 0; lost++; note(from, 'lost', { k }); if (lost >= 2) { m *= 0.95; v *= 0.9; note(from, 'back'); } }
    if (isLen && rate >= 0.66) { if (past || ideal || from > T) kept++; else if (!last) kept++; if (past && last) reached = true; }
    if (ideal || from > T) continue;
    // Wat je echt liet zien gaat boven wat gepland was: sneller omhoog, of iets terug na een eerlijke test.
    const b = peak(past ? end : T, 7), tst = sessions.find((s) => s.kind === 'test' && s.state === 'done'); if (b > m) { const to = Math.min(b, row.m * GROW * (1 + g)); if (to > m * 1.01) { note(from, to < b * 0.98 ? 'capped' : 'faster', { b, to: Math.round(to) }); m = to; } brake = 1; } else if (tst && b < row.m * 0.95) { m = Math.max(b, row.m * 0.85); brake = 0.4; note(from, 'slower', { b }); } else if (tst) brake = 1; // viel de test tegen, dan een maand lang kleinere stappen
    if (!isMax && past) { const q = S.weeks?.[from]?.reps || 0; if (q > v) v = Math.min(q, row.total * GROW * 1.02); top = Math.max(top, q); }
    if (isMax && b >= goal) reached = true; if (!isMax && !isLen && (S.weeks?.[from]?.reps || 0) >= goal) reached = true;
  }
  const lastS = weeks.flatMap((w) => w.sessions).at(-1), now = isLen ? weeks.filter((w) => w.state === 'past' ? w.kept : w.state === 'now' && w.sessions.length > 0 && w.sessions.every((s) => s.state === 'done')).length : isMax ? Math.max(peak(T, 60), plan.start > addDays(T, -60) ? plan.max || 0 : 0) || plan.max || 0 : S.weeks?.[weekStart(T)]?.reps || 0; if (wasTired) note(weekStart(T), 'tired');
  return { def, weeks, notes, now, reached: reached && !ideal, end: lastS?.date || T, catchup: ideal ? null : catchUp(weeks, T, reps) };
}
// De laatste 28 dagen vóór een dag, zoals strain ze wil hebben. Dagen van vóór je allereerste training tellen niet mee, anders lijkt elke beginner overbelast.
const series = (by, day, first) => { const out = []; for (let i = 27; i > 0; i--) { const d = addDays(day, -i); if (d >= first) out.push(by[d]?.reps || 0); } return [...out, 0]; };
// Een gemiste zware training mag je inhalen als er vandaag niets staat en er daarna nog minstens één rustdag is. Anders vervalt hij: twee zware dagen achter elkaar is erger dan er één overslaan.
function catchUp(weeks, T, reps) {
  const all = weeks.flatMap((w) => w.sessions), miss = all.filter((s) => s.date < T).at(-1), nxt = all.find((s) => s.date >= T); if (!miss || miss.state !== 'missed' || miss.kind === 'recovery' || dayNum(T) - dayNum(miss.date) > 3) return null;
  if (nxt && dayNum(nxt.date) - dayNum(T) < 2) return null; if (reps(T) >= miss.total * 0.8) return null; return { ...miss, date: T, from: miss.date, state: 'plan', late: true };
}
// Andere trainingsdagen zonder het plan te verliezen. Geldt vanaf vandaag, of vanaf morgen als je vandaag al trainde.
export function moveDays(plan, days, today, trained) {
  const from = trained ? addDays(today, 1) : today, old = (plan.sched || []).filter((s) => s.from < from); return { ...plan, sched: [...old, { from, days: [...days].sort((a, b) => ((a + 6) % 7) - ((b + 6) % 7)) }].slice(-40) };
}
