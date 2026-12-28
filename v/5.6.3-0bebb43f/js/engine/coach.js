// De coach: één advies per dag, uit je eigen trainingen. Kracht, uithouding, normaal, licht, techniek, een recordpoging of rust, met de reden erbij en een training die je meteen kunt starten.
// Word je sterker, dan komt er vanzelf wat bij. Gaat het minder, dan gaat er wat af. Waaraan hij dat ziet, staat in course().
// Het is trainingsadvies en geen medisch advies. Alles rekent op je eigen toestel, en dezelfde dag geeft altijd hetzelfde antwoord.
import { addDays, dayNum, weekday } from './rules.js';
import { recovery } from './planner.js';
import { GROW } from './targets.js';

const DAYS = [['zondag', 'Sunday'], ['maandag', 'Monday'], ['dinsdag', 'Tuesday'], ['woensdag', 'Wednesday'], ['donderdag', 'Thursday'], ['vrijdag', 'Friday'], ['zaterdag', 'Saturday']];
export const TONE = { rest: 'bed', done: 'circle-check-big', easy: 'leaf', form: 'ruler', normal: 'dumbbell', power: 'anvil', endure: 'wind', record: 'trophy', plan: 'calendar-check' };
const lim = (n, a, b) => Math.max(a, Math.min(b, n)), mean = (l) => (l.length ? l.reduce((a, b) => a + b, 0) / l.length : 0);
const top3 = (l) => mean(l.map((q) => q.best).sort((a, b) => b - a).slice(0, 3)), span = (S, a, b) => { const l = []; for (let i = a; i <= b; i++) { const q = S.byDay[addDays(S.today, -i)]; if (q?.reps) l.push(q); } return l; };

// Word je sterker? De laatste twee weken naast de twee weken ervoor, op vijf punten. Je sets op rij tellen dubbel, want dat is het eerlijkste teken van kracht.
// dir: 1 sterker, 0 gelijk, -1 minder. f: zoveel zwaarder of lichter worden je trainingen, nooit meer dan een tiende erbij.
export function course(S) {
  const a = span(S, 0, 13), b = span(S, 14, 27); if (!S.fit?.known || a.length < 3 || b.length < 3) return { known: false, dir: 0, f: 1, list: [] };
  const sum = (l, k) => l.reduce((x, q) => x + q[k], 0), form = (l) => sum(l, 'scoreSum') / Math.max(1, sum(l, 'sn')), from = new Date(addDays(S.today, -13) + 'T00:00:00').getTime(), prev = new Date(addDays(S.today, -27) + 'T00:00:00').getTime(), won = (x, y) => S.chLog.filter((c) => !c.missed && c.ts >= x && c.ts < y).length;
  const mark = (now, was, up, down) => (was > 0 ? (now / was >= up ? 1 : now / was <= down ? -1 : 0) : 0), diff = (now, was, up, down) => (now - was >= up ? 1 : now - was <= down ? -1 : 0), row = (id, now, was, v, w = 1) => ({ id, now, was, v, w });
  const x = [top3(a), top3(b)], y = [sum(a, 'reps'), sum(b, 'reps')], z = [form(a), form(b)], c = [won(from, Infinity), won(prev, from)], list = [row('set', ...x, mark(...x, 1.06, 0.92), 2), row('vol', ...y, mark(...y, 1.12, 0.8)), row('form', ...z, diff(...z, 3, -5)), row('days', a.length, b.length, diff(a.length, b.length, 3, -3)), row('ch', ...c, diff(...c, 6, -8))];
  const pts = list.reduce((n, q) => n + q.v * q.w, 0), hard = S.fit.load > 1.5 || S.fit.tired, one = list[0].v, dir = pts <= -2 && one < 0 ? -1 : pts >= 2 && one >= 0 && !hard ? 1 : 0; // na een veel te zware week komt er niets bij, ook al gaat het goed
  return { known: true, dir, f: dir > 0 ? Math.min(1.1, 1 + 0.03 * pts) : dir < 0 ? 0.88 : 1, list };
}
// Je doel voor deze vier weken: een langste set die past bij wat je nu kunt. Een beginner groeit sneller dan iemand die al honderd haalt, dus de stap wordt kleiner naarmate je sterker bent.
// Het blok ligt vast, en het doel volgt uit wat je deed vóór het blok begon. Hij kan dus niet onderweg verschuiven.
const BLOCK = '2026-12-28';
export function aim(S) {
  if (!S.sessions) return null; const k = Math.floor((dayNum(S.today) - dayNum(BLOCK)) / 28), from = addDays(BLOCK, k * 28), until = addDays(from, 27), days = Object.keys(S.byDay).filter((d) => S.byDay[d].reps).sort(), old = days.filter((d) => d < from && d >= addDays(from, -21)), own = old.length >= 2 ? old : days.filter((d) => d >= from).slice(0, 2);
  const base = Math.round(old.length >= 2 ? top3(own.map((d) => S.byDay[d])) : Math.max(...own.map((d) => S.byDay[d].best), 1)), often = old.length >= 2 ? (old.length / Math.min(21, dayNum(from) - dayNum(old[0]))) * 7 : 3, g = GROW.find(([to]) => base < to)[1] * (often >= 3 ? 1 : often >= 2 ? 0.75 : 0.5);
  const n = base + Math.max(base < 8 ? 2 : 1, Math.round(base * g)), cur = days.filter((d) => d >= from).reduce((a, d) => Math.max(a, S.byDay[d].best), 0); return { n, base, cur, done: cur >= n, from, until, left: dayNum(until) - dayNum(S.today) + 1, often, fresh: old.length < 2 };
}
// Sets die aflopen, samen ongeveer het totaal. De eerste zit altijd onder je langste set.
export function setsFor(total, top) { const out = []; let left = Math.max(3, Math.round(total)), n = Math.max(2, Math.round(top)); while (left > 0 && out.length < 8) { const s = Math.min(left, Math.max(2, Math.round(n))); out.push(s); left -= s; n *= out.length < 2 ? 0.92 : 0.94; } if (out.length > 1 && out.at(-1) < 3) { const x = out.pop(); out[0 + (out.length > 1 ? 1 : 0)] += x; } return out; }

// S: de uitkomst van compute. plan: je trainingsplan van vandaag, als je dat hebt. goal: je langere doel; is er iets te kiezen, dan kiest de coach wat daarbij helpt. Geeft { id, icon, title, text, sets, rest, start } of null zolang je nog nooit trainde.
export function coachToday(S, plan = null, goal = null) {
  const A = S.fit, N = S.now, T = S.today; if (!S.sessions || !A) return null;
  const did = (k) => S.byDay[addDays(T, -k)]?.reps || 0, y = did(1), y2 = did(2), name = (k) => (k === 1 ? ['gisteren', 'yesterday'] : DAYS[weekday(addDays(T, -k))]), Name = (k, l) => { const s = name(k)[l]; return s[0].toUpperCase() + s.slice(1); };
  let gap = 1; while (gap < 60 && !did(gap)) gap++; const last = did(gap), typ = Math.max(8, Math.round(A.typ)), best = Math.max(1, S.bestSet), top = Math.max(3, Math.min(best, Math.max(A.set, best * 0.6))), v = dayNum(T), rec = recovery(S), pick = (l) => l[v % l.length], C = course(S);
  const make = (id, title, text, total = 0, f = 0, more = {}) => { const sets = total ? setsFor(total, top * f) : null, sum = sets?.reduce((a, b) => a + b, 0) || 0; return { id, icon: TONE[id], title, text, sets, total: sum, rest: id === 'normal' ? 75 : 60, start: sets ? { mode: 'sets', list: sets, rest: id === 'normal' ? 75 : 60 } : null, course: C, ...more }; };
  const same = (id, title, text, n, k, rest) => { const list = Array(k).fill(n); return make(id, title, text, 0, 0, { sets: list, total: n * k, rest, start: { mode: 'sets', list, rest } }); };
  const light = lim(typ * 0.45, Math.min(12, best * 2), 120), two = y && y2 ? [`${Name(2, 0)} deed je er ${y2} en gisteren ${y}.`, `You did ${y2} on ${name(2)[1]} and ${y} yesterday.`] : null;

  // Vandaag al flink bezig geweest.
  if (N.reps > 0 && (rec.id === 'done' || N.reps >= typ * 0.85)) return make('done', ['Klaar voor vandaag', 'Done for today'], pick([
    [`${N.reps} push-ups vandaag. Normaal doe je er ongeveer ${typ} op een dag, dus dit zit goed.`, `${N.reps} push-ups today. You normally do about ${typ} a day, so this is plenty.`],
    [`Je werk voor vandaag zit erop: ${N.reps} push-ups. Morgen weer verder.`, `Today's work is done: ${N.reps} push-ups. More tomorrow.`],
    [`Mooi, ${N.reps} push-ups. Alles wat je nu nog doet is extra.`, `Nice, ${N.reps} push-ups. Anything you do now is a bonus.`]]));
  if (N.rest && !N.reps) return make('rest', ['Vandaag is je rustdag', 'Today is your rest day'], [`Die heb je zelf gekozen, en je streak is veilig.${last ? ` ${Name(gap, 0)} deed je er nog ${last}.` : ''}`, `You picked it yourself, and your streak is safe.${last ? ` You did ${last} ${gap === 1 ? '' : 'on '}${name(gap)[1]}.` : ''}`], light, 0.5, { extra: true });
  if (rec.id === 'rest') return make('rest', ['Neem vandaag rust', 'Take a rest day'], rec.row >= 6 ? [`Je trainde ${rec.row} dagen achter elkaar. Van een dag rust word je sterker, en je kunt er morgen weer vol voor gaan.`, `You trained ${rec.row} days in a row. A day off makes you stronger, and you can go all in again tomorrow.`] : [`${two ? two[0] : 'Je hebt een paar zware dagen gehad.'} Dat is veel voor jou. Rust hoort bij sterker worden.`, `${two ? two[1] : "You've had a few hard days."} That's a lot for you. Rest is part of getting stronger.`], light, 0.5, { extra: true });
  if (plan && !plan.reached && plan.today && plan.today.state !== 'done' && plan.today.kind !== 'rest') return make('plan', ['Vandaag uit je plan', 'From your plan today'], plan.today.kind === 'test' ? ['Testdag: één set, zoveel als je netjes kunt. Daarna past je plan zich aan.', 'Test day: one set, as many clean ones as you can. Your plan adapts after that.'] : ['Je plan houdt al rekening met wat je de laatste weken deed.', 'Your plan already takes your last weeks into account.'], 0, 0, { sets: plan.today.sets || null, total: plan.today.total || 0, act: 'plango' });
  // Je bent al begonnen: maak je dag af, met wat er nog aan ontbreekt.
  if (N.reps > 0) { const left = Math.max(6, Math.round((rec.id === 'easy' ? typ * 0.9 : typ) - N.reps)); return make('normal', ['Maak je dag af', 'Finish your day'], [`Je hebt er vandaag al ${N.reps}. Met nog ongeveer ${left} zit je op wat je normaal op een dag doet.`, `You already have ${N.reps} today. About ${left} more and you're at what you normally do in a day.`], left, 0.6); }
  if (rec.id === 'easy' || (y > typ * 1.35 && y >= 30)) return make('easy', ['Vandaag rustig aan', 'Take it easy today'], y > typ * 1.35 ? [`Gisteren deed je er ${y}, meer dan je normale ${typ}. Een lichte training houdt je in het ritme.`, `Yesterday you did ${y}, more than your usual ${typ}. A light workout keeps you in rhythm.`] : [`Je doet deze week flink meer dan normaal. Vandaag een lichte training, dan kun je het volhouden.`, `You're doing a lot more than usual this week. A light workout today helps you keep it up.`], light, 0.5);
  // Lang niet geweest: klein beginnen.
  if (gap >= 5) return make('easy', ['Rustig weer opbouwen', 'Ease back in'], [`Je laatste training was ${gap >= 60 ? 'een tijd' : `${gap} dagen`} geleden. Begin met iets dat je zeker haalt.`, `Your last workout was ${gap >= 60 ? 'a while' : `${gap} days`} ago. Start with something you know you can do.`], typ * 0.6, 0.6);

  const pr = S.prLog.at(-1), since = pr ? dayNum(T) - dayNum(pr.day) : 99, rested = y < typ * 0.7, form = A.score, lastRec = Object.entries(S.byDay).reduce((a, [d, q]) => (q.k?.modes?.record && d > a ? d : a), ''), tried = lastRec ? dayNum(T) - dayNum(lastRec) : 99;
  const close = A.set >= best * 0.85;
  if (A.known && rested && since >= 9 && tried >= 6 && close && form >= 70 && !N.reps && v % 2 === 0) return make('record', ['Probeer je record', 'Go for your record'], pick([
    [`Je record is ${best} op rij, al ${since} dagen. Je zit er de laatste tijd vlak onder en je bent uitgerust.`, `Your record is ${best} in a row, for ${since} days now. You've been close lately and you're rested.`],
    [`Uitgerust, en je sets zitten rond de ${Math.round(A.set)}. Een goede dag om ${best + 1} te proberen.`, `Rested, with sets around ${Math.round(A.set)}. A good day to try ${best + 1}.`]]), 0, 0, { goal: best + 1, start: { mode: 'record' } });
  const neat = goal?.kind === 'score' && !goal.done && form && form < goal.n; if (form && (form < 74 ? v % 3 !== 0 : neat && v % 2 === 0)) return make('form', ['Vandaag: netjes', 'Today: clean reps'], [`Je gemiddelde score is ${Math.round(form)}. Minder push-ups, wel dieper en rustiger. Daar word je sterker van.`, `Your average score is ${Math.round(form)}. Fewer push-ups, but deeper and slower. That's what builds strength.`], typ * 0.7, 0.55);
  // Kracht en uithouding om en om: waar je de laatste week het minst van deed, is aan de beurt. Sets van minstens twee derde van je langste zijn zwaar, rond de helft is licht.
  const heavyDays = [1, 2, 3].filter((k) => did(k) >= typ * 1.15).length, style = [1, 2, 3, 4, 5, 6].map((k) => S.byDay[addDays(T, -k)]?.k?.sets || []).filter((l) => l.length).map((l) => (mean(l) >= top * 0.68 ? 1 : mean(l) <= top * 0.52 ? -1 : 0)), lean = style.reduce((a, b) => a + b, 0) + (style[0] || 0), aims = { set: 'power', week: 'endure', total: 'endure' }[goal && !goal.done && !goal.failed && goal.kind], want = lean && Math.abs(lean) > (aims ? 2 : 0) ? (lean > 0 ? 'endure' : 'power') : aims || (v % 2 ? 'power' : 'endure');
  if (A.known && rested && !heavyDays && v % 4 !== 1) {
    if (want === 'power') { const n = lim(Math.round(top * 0.72 * C.f), 2, best), k = lim(Math.floor((typ * 1.3) / n), 3, top < 8 ? 4 : 5); return same('power', ['Vandaag: kracht', 'Today: strength'], pick([
      [`Zware sets van ${n}, met twee minuten rust ertussen. Daar word je sterker van.`, `Heavy sets of ${n}, with two minutes of rest in between. That's what builds strength.`],
      [y ? `Gisteren hield je het bij ${y}, dus je hebt kracht over. Vandaag weinig sets, wel zware.` : 'Je hebt gisteren gerust. Vandaag weinig sets, wel zware.', y ? `Yesterday you kept it to ${y}, so you have strength left. Few sets today, but heavy ones.` : 'You rested yesterday. Few sets today, but heavy ones.'],
      [`Je langste sets zitten rond de ${Math.round(top)}. Met ${k} keer ${n} train je daar vlak onder.`, `Your longest sets are around ${Math.round(top)}. ${k} times ${n} keeps you just below that.`]]), n, k, 120); }
    const total = lim(typ * 1.12 * C.f, 10, 400), n = lim(Math.round(Math.max(top * 0.42, total / 8)), 2, Math.max(2, Math.round(top * 0.62))), k = lim(Math.round(total / n), 4, 8); return same('endure', ['Vandaag: uithouding', 'Today: endurance'], pick([
      [`Lichte sets van ${n}, met maar 40 seconden rust. Zo houd je het steeds langer vol.`, `Light sets of ${n}, with only 40 seconds of rest. That's how you last longer and longer.`],
      [lean > 0 ? 'Je deed de laatste dagen vooral zware sets. Vandaag veel korte, met weinig rust.' : 'Vandaag veel korte sets, met weinig rust. Dat is een ander soort zwaar dan je langste set.', lean > 0 ? 'You mostly did heavy sets lately. Today many short ones, with little rest.' : "Many short sets today, with little rest. That's a different kind of hard than your longest set."],
      [`${k} keer ${n} met korte pauzes. Het begint makkelijk, en juist het eind telt.`, `${k} times ${n} with short breaks. It feels easy at first, but the end is what counts.`]]), n, k, 40);
  }
  return make('normal', ['Vandaag: gewoon doen', 'Today: a normal day'], pick([
    [last ? `${Name(gap, 0)} deed je er ${last}. Vandaag een gewone training, met iets over in elke set.` : 'Een gewone training, met iets over in elke set.', last ? `You did ${last} ${gap === 1 ? '' : 'on '}${name(gap)[1]}. A normal workout today, with something left in every set.` : 'A normal workout, with something left in every set.'],
    [`Ongeveer wat je gewend bent. Regelmaat telt zwaarder dan één grote dag.`, `About what you're used to. Consistency beats one big day.`],
    [`Je zit op ongeveer ${Math.round(A.week)} per week. Met deze training blijf je op koers.`, `You're at about ${Math.round(A.week)} a week. This workout keeps you on course.`],
    [`Stop elke set een paar voordat je niet meer kunt. Dan blijft je vorm goed.`, `End each set a few before you can't go on. That keeps your form good.`]]), typ * C.f, 0.72);
}
