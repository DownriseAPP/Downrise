// Welke meldingen je de komende twee weken op je telefoon krijgt. Alleen rekenen, zodat een test alles kan nalopen.
// Een melding wordt vooraf klaargezet en kan niet meer kijken wat je intussen deed. Daarom geldt: na elke training en elke keer dat je de app opent rekenen we opnieuw,
// en een melding voor later mag alleen zeggen wat ook nog waar is als je tot dan niet traint.
import { addDays, dayNum, weekday, weekStart, monthKey, xpForLevel, MAX_LEVEL } from '../engine/rules.js';
import { REWARDS } from '../engine/outfit.js';

const WAIT = 90 * 6e4, MONTH = [['januari', 'January'], ['februari', 'February'], ['maart', 'March'], ['april', 'April'], ['mei', 'May'], ['juni', 'June'], ['juli', 'July'], ['augustus', 'August'], ['september', 'September'], ['oktober', 'October'], ['november', 'November'], ['december', 'December']];
export const PER_DAY = [1, 2, 3];
const at = (day, hm) => new Date(`${day}T${hm}:00`).getTime();
const n = (x, l) => x.toLocaleString(l ? 'en-GB' : 'nl-NL'), pu = (x, l) => `${n(x, l)} push-up${x === 1 ? '' : 's'}`, two = (f) => [f(0), f(1)];

// Eén training verwijderd van een badge? Alleen badges die je met een gewone training zeker haalt, en waarvan de stand niet verandert als je niet traint.
const ONE_MORE = { sessions: 1, activeDays: 1 };
export function nearBadge(S) {
  if (!S.fit || S.sessions < 3) return null; const ses = Math.max(5, Math.round(S.fit.session * 0.9));
  for (const x of S.nextAch) { const left = x.a.n - x.cur, of = x.a.metric === 'total' ? left <= ses : ONE_MORE[x.a.metric] >= left; if (left > 0 && of) return { a: x.a, left, title: x.a.metric === 'total' ? [`Nog ${pu(left, 0)} en je hebt de badge ${x.a.name}`, `${pu(left, 1)} to go for the ${x.a.name} badge`] : [`Nog één training en je hebt de badge ${x.a.name}`, `One more workout for the ${x.a.name} badge`] }; }
  return null;
}
// Zat je de laatste week vlak onder je record? Dan is het de moeite waard om het te zeggen.
function nearRecord(S) {
  if (S.bestSet < 10) return null; let top = 0; for (let i = 0; i < 7; i++) top = Math.max(top, S.byDay[addDays(S.today, -i)]?.best || 0); const pr = S.prLog.at(-1);
  return top < S.bestSet && top >= Math.max(S.bestSet * 0.88, S.bestSet - 4) && pr && dayNum(S.today) - dayNum(pr.day) >= 4 ? { top, best: S.bestSet } : null;
}

// o: { S, set, planOn, duels, contest, now }. planOn(dag) geeft je plan zoals het er op die dag uitziet als je tot dan niet traint: na rust wordt een training zwaarder, na een zware week lichter.
// Geeft { id, at, kind, title, body, go }, waarbij title en body [nl, en] zijn.
export function planReminders({ S, set, planOn = null, duels = [], contest = null, now = Date.now() }) {
  const N = S.now, G = N.goals, on = { plan: true, week: true, back: true, ...set.notif }, max = PER_DAY.includes(set.perDay) ? set.perDay : 2, T = S.today, out = [];
  const first = !S.sessions, last = first ? null : S.lastActive || T, min = G.min, best = S.bestSet || 0;
  const thisWeek = weekStart(T), week = N.week, before = S.weeks?.[addDays(thisWeek, -7)]?.reps || 0, next = REWARDS.find((r) => r.lv === S.level + 1);
  const need = xpForLevel(S.level + 1) - S.xp, span = xpForLevel(S.level + 1) - xpForLevel(S.level);

  // Een dagdoel kun je op veel manieren zeggen. Per dag een andere, en alles klopt.
  const goalText = (day) => {
    const t = [two((l) => (l ? `No push-ups yet today. Your goal is ${n(G.daily, l)}.` : `Nog geen push-ups vandaag. Je doel is ${n(G.daily, l)}.`))];
    if (G.daily >= 9) t.push(two((l) => (l ? `Today's goal: ${pu(G.daily, l)}. Three sets of ${Math.ceil(G.daily / 3)} and you're done.` : `Dagdoel: ${pu(G.daily, l)}. Drie sets van ${Math.ceil(G.daily / 3)} en je bent er.`)));
    if (best >= 5) t.push(two((l) => (l ? `Your best set is ${best}. Is ${best + 1} in there today?` : `Je beste set is ${best}. Zit er vandaag ${best + 1} in?`)));
    if (G.daily >= 20) t.push(two((l) => (l ? `Start small: ${pu(Math.max(5, Math.round(G.daily / 4)), l)} and you're on your way.` : `Begin klein: ${pu(Math.max(5, Math.round(G.daily / 4)), l)} en je bent op weg.`)));
    return t[dayNum(day) % t.length];
  };
  for (let i = 0; i < 15; i++) {
    const day = addDays(T, i), rest = G.rest.includes(weekday(day)), gap = last ? dayNum(day) - dayNum(last) : i + 1, L = [], add = (rank, kind, hm, go, title, body) => { const t = typeof hm === 'number' ? hm : at(day, hm); if (on[kind] && t > now + 6e4) L.push({ rank, kind, at: t, go, title, body }); };
    const P = planOn && gap <= 7 ? planOn(day) : null, s = P && !P.reached ? P.weeks.flatMap((w) => w.sessions).find((x) => x.date === day && x.state === 'plan') : null, base = at(day, set.remind);
    // Je streak. Alleen vandaag, of morgen als je vandaag al trainde: verder vooruit weten we het niet.
    const risk = S.streak >= 2 && !rest && ((i === 0 && !N.counted) || (i === 1 && N.counted)), todo = Math.max(1, min - (i === 0 ? N.reps : 0)), safe = G.freeze && S.freezes > 0;
    const evening = base >= at(day, '19:00'), both = risk && s && evening && on.plan && on.streak; // één melding voor je training en je streak samen
    if (risk && !both) { const late = Math.min(at(day, '22:00'), Math.max(at(day, '20:30'), base + WAIT)); add(1, 'streak', evening ? base : late, 'train', two((l) => (l ? `${S.streak} days in a row` : `${S.streak} dagen op rij`)), two((l) => (safe ? (l ? `${pu(todo, l)} to go and it becomes ${S.streak + 1}.` : `Nog ${pu(todo, l)} en het worden er ${S.streak + 1}.`) : l ? `Your streak ends tonight. ${pu(todo, l)} will keep it.` : `Je streak loopt vannacht af. Met ${pu(todo, l)} houd je hem.`))); }
    // Je training of je dagdoel, op het tijdstip dat jij koos. Drie dagen niets gedaan, dan stoppen we met elke dag vragen.
    const busy = i === 0 && N.goalMet, half = i === 0 && N.reps > 0;
    if (s && !busy) add(both ? 1 : 2, 'plan', set.remind, 'plan', ['Je training staat klaar', 'Your workout is ready'], s.kind === 'test' ? ['Testdag: één set, zoveel als je netjes kunt.', 'Test day: one set, as many as you can with good form.'] : two((l) => (l ? `${s.sets.length} sets, ${pu(s.total, l)} in total.` : `${s.sets.length} sets, samen ${pu(s.total, l)}.`) + (both ? (l ? ` That also keeps your streak of ${S.streak} days going.` : ` Daarmee gaat ook je streak van ${S.streak} dagen door.`) : l ? ` The first set is ${s.sets[0]}.` : ` De eerste set is ${s.sets[0]}.`)));
    if ((!s || !on.plan) && !busy && !rest && (first ? i < 3 : gap <= 3 || i === 0)) {
      if (i === 0 && S.promo && on.rank) add(3, 'rank', set.remind, 'ranks', ['Promotiewedstrijd', 'Promotion match'], [`Haal vandaag je dagdoel. Dat is dag ${S.promo.wins + 1} van ${S.promo.need}.`, `Reach your daily goal today. That's day ${S.promo.wins + 1} of ${S.promo.need}.`]);
      else add(3, 'goal', set.remind, 'train', half ? ['Bijna je dagdoel', 'Close to your goal'] : first ? ['Je eerste push-ups', 'Your first push-ups'] : ['Tijd voor push-ups', 'Time for push-ups'], half ? two((l) => (l ? `${pu(G.daily - N.reps, l)} to go. You already did ${n(N.reps, l)}.` : `Nog ${pu(G.daily - N.reps, l)}. Je hebt er al ${n(N.reps, l)}.`)) : first ? ['Zet je telefoon neer en doe er een paar. De app telt mee.', 'Put your phone down and do a few. The app counts along.'] : goalText(day));
    }
    if (!first && [5, 9, 14].includes(gap)) add(4, 'back', set.remind, 'train', ['Zin om weer te beginnen?', 'Ready to start again?'], gap === 5 ? ['Tien push-ups is genoeg voor vandaag.', 'Ten push-ups is enough for today.'] : gap === 9 ? two((l) => (l ? `You've done ${pu(S.total, l)} so far. Those stay yours. Add a few?` : `Je hebt er al ${n(S.total, l)} gedaan. Die pakt niemand je af. Doe er een paar bij?`)) : ['Je level, badges en records staan er nog. Eén set en je bent weer bezig.', "Your level, badges and records are still here. One set and you're back."]);
    // Laatste dag van iets waar je aan bezig bent.
    for (const e of N.events || []) if (e.joined && !e.done && !e.stopped && e.until === day && e.cur > 0 && e.cur < e.n) add(5, 'daily', '12:00', 'challenges', two((l) => (l ? `Last day of ${e.name}` : `Laatste dag van ${e.name}`)), two((l) => (l ? `You're at ${n(e.cur, l)} of ${n(e.n, l)}.` : `Je staat op ${n(e.cur, l)} van ${n(e.n, l)}.`)));
    if (weekday(day) === 0 && weekStart(day) === thisWeek) { const c = N.weekly.filter((x) => !x.done && x.cur / x.n >= 0.4).sort((a, b) => b.cur / b.n - a.cur / a.n)[0]; if (c) add(6, 'daily', '11:00', 'challenges', ['Laatste dag voor je weekdoel', 'Last day for your weekly goal'], [`${c.title[0]}: ${n(c.cur)} van ${n(c.n)}.`, `${c.title[1]}: ${n(c.cur, 1)} of ${n(c.n, 1)}.`]); }
    // Terugblik. Alleen als er iets te vieren is; een mindere week noemen we niet.
    if (day.endsWith('-01') && i > 0 && N.month > 0 && monthKey(addDays(day, -1)) === monthKey(T)) { const m = MONTH[+T.slice(5, 7) - 1]; add(7, 'week', '10:00', 'stats', [`Jouw ${m[0]}`, `Your ${m[1]}`], two((l) => (l ? `${pu(N.month, l)} on ${N.monthDays} ${N.monthDays === 1 ? 'day' : 'days'}. See your month.` : `${pu(N.month, l)} op ${N.monthDays} ${N.monthDays === 1 ? 'dag' : 'dagen'}. Bekijk je maand.`))); }
    if (weekday(day) === 1 && i > 0 && i < 8 && week > 0) add(8, 'week', '09:00', 'stats', ['Jouw week', 'Your week'], two((l) => (l ? `${pu(week, l)} on ${N.weekDays} ${N.weekDays === 1 ? 'day' : 'days'}` : `${pu(week, l)} op ${N.weekDays} ${N.weekDays === 1 ? 'dag' : 'dagen'}`) + (before && week > before ? (l ? `, ${n(week - before, l)} more than the week before.` : `, ${n(week - before, l)} meer dan de week ervoor.`) : '.') + (l ? ' New goals are ready.' : ' Er staan nieuwe doelen klaar.')));
    if (i === 1 && !first && S.level < MAX_LEVEL && need / span < 0.2) add(9, 'level', '12:30', 'levels', two((l) => (l ? `Close to level ${S.level + 1}` : `Bijna level ${S.level + 1}`)), two((l) => (l ? `${n(need, l)} XP to go.` : `Nog ${n(need, l)} XP.`) + (next ? (l ? ` You'll get: ${next.name[1]}.` : ` Je krijgt dan: ${next.name[0]}.`) : '')));
    for (const d of duels) {
      const end = d.until ? new Date(d.until) : null, lastDay = d.until ? addDays(T, dayNum(`${end.getFullYear()}-${String(end.getMonth() + 1).padStart(2, '0')}-${String(end.getDate()).padStart(2, '0')}`) - dayNum(T)) : d.end;
      if (d.state === 'on' && lastDay === day) add(2.5, 'duel', d.until ? Math.min(at(day, '17:30'), d.until - 2 * 36e5) : '17:30', 'duels', ['Je duel is bijna voorbij', 'Your duel is almost over'], [`Vandaag is de laatste kans tegen ${d.name}.`, `Today is your last chance against ${d.name}.`]);
      if (d.state === 'open' && d.mine && i === 1) add(8.5, 'duel', '17:00', 'duels', ['Je bent uitgedaagd', "You've been challenged"], [`${d.name} wacht op je antwoord.`, `${d.name} is waiting for your answer.`]);
    }
    // Eén training van een badge, of vlak onder je record. Hooguit één keer, op de eerste dag dat het kan.
    if (i === 1 && !rest && gap <= 3) { const b = nearBadge(S), r = nearRecord(S); if (b) add(4.5, 'ach', '16:00', 'train', ['Bijna een nieuwe badge', 'Close to a new badge'], [`${b.title[0]}.`, `${b.title[1]}.`]); else if (r) add(4.6, 'ach', '16:00', 'train', ['Je record is dichtbij', 'Your record is close'], [`Deze week deed je er ${r.top} op rij. Je record is ${r.best}.`, `You did ${r.top} in a row this week. Your record is ${r.best}.`]); }
    if (contest && weekday(day) === 0 && contest.from === weekStart(day) && contest.from === thisWeek) add(4.2, 'duel', '17:00', 'contest', ['De weekstrijd stopt vanavond', 'The weekly contest ends tonight'], contest.n ? two((l) => (l ? `You're at ${pu(contest.n, l)}. You have until midnight.` : `Jij staat op ${pu(contest.n, l)}. Je hebt tot 24:00 uur.`)) : ['Je hebt nog tot 24:00 uur om mee te doen.', 'You have until midnight to take part.']);
    if (N.daily.length && !first && i > 0 && gap <= 2) add(10, 'daily', '09:00', 'challenges', ['Nieuwe uitdagingen', 'New challenges'], [`Er staan er ${N.daily.length} klaar voor vandaag.`, `There are ${N.daily.length} ready for today.`]);
    // Het belangrijkste eerst, hooguit zoveel als je wilt, en nooit twee kort na elkaar.
    const pick = []; for (const x of L.sort((a, b) => a.rank - b.rank || a.at - b.at)) if (pick.length < max && pick.every((y) => Math.abs(y.at - x.at) >= WAIT)) pick.push(x);
    out.push(...pick.sort((a, b) => a.at - b.at));
  }
  return out.map(({ rank, ...x }, k) => ({ id: 100 + k, ...x }));
}
