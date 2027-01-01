// Het hart van de app. Leidt XP, levels, ranks, streaks, achievements, uitdagingen en statistieken af uit de opgeslagen trainingen.
// Zelfde invoer = zelfde uitkomst. Daardoor kan niets dubbel tellen en zijn al je apparaten het vanzelf eens.
import { addDays, dayNum, weekday, weekStart, monthKey, goalsAt, levelOf, rankOf, rankFrom, repFactor, maxFreeze, RANKS, XP, RP, rpAt, rpByAt, PROMO, promoAt, FREE_MISS, capOf, V2_AT, V21_AT, POT_RATE, STREAK_MILES, SEASON_DAYS, BANNER_FROM, SESSION_MIN, MAX_LEVEL, xpForLevel, V51_AT, V51_DAY, V51_WEEK, V51_MONTH, V53_DAY, V53_AT, V54_DAY, SPECIAL_SHARE, SPECIAL_AGAIN } from './rules.js';
import { legacyStanding } from './migrate.js';
import { assess, copied, leapt } from './anticheat.js';
import { bestOf, paidBest, FAIR_AT, FAIR_DAY } from './row.js';
import { held } from './interval.js';
import { ACHIEVEMENTS } from './achievements.js';
import { dailyChallenges, weeklyChallenges, monthlyChallenges, autoEvents as autoOld, scaleOf } from './missions50.js';
import { dailyMissions, weeklyMissions, monthlyMissions, autoEvents, joinedEvent, fairStart, eventProgress, progressOf, tally, diffOf, EVENT_METRIC } from './challenges.js';
import { athleteAt } from './athlete.js';
import { windowBest } from './duels.js';
import { tierFor, opened, COMMON_AT, MYTHIC_RANK } from './chests.js';
import { prizes } from './prizes.js';
import { SEASON_FROM, CHEST_TIER, FORM, seasonStart, seasonStep, starsOf } from './season.js';

// Per herhaling bewaard: [tijd (0,1 s), duur (0,01 s), ellebooghoek, geldig, score, onderdelen], sinds 5.4 met zekerheid en grootste hoek erachter, zie form.js. Onderdelen: vijf cijfers 0-9 voor diepte, strekking, houding, controle, stabiliteit; houding 0 = niet te zien.
export const PARTS = ['depth', 'lock', 'posture', 'control', 'stability'];
export const partsOf = (r) => { const n = r[5]; if (n == null) return null; if (Number.isInteger(n) && n >= 0 && n < 1e5) return [(n / 1e4) | 0, ((n / 1e3) | 0) % 10, ((n / 100) | 0) % 10, ((n / 10) | 0) % 10, n % 10]; return String(n).padStart(5, '0').split('').map(Number); };
// De langste reeks nette push-ups (score 80 of hoger) binnen één set. Een afgekeurde poging of een nieuwe set begint opnieuw.
function cleanRun(w) { const ends = new Set(); let z = 0, k = 0, run = 0, best = 0; for (const n of w.sets || []) if (n > 0) ends.add(z += n); for (const r of w.r || []) { if (!r[3]) { run = 0; continue; } run = r[4] >= 80 ? run + 1 : 0; if (run > best) best = run; if (ends.has(++k)) run = 0; } return best; }
export const avgScore = (w) => { let n = 0, s = 0; for (const r of w.r || []) if (r[3]) { n++; s += r[4]; } return n ? s / n : 0; };

// Wat alleen van de training zelf afhangt, tellen we één keer per training. Bij honderden trainingen scheelt dat veel werk, elke keer dat de app opnieuw rekent.
const tallies = new WeakMap();
function countOf(w) {
  let c = tallies.get(w); if (c) return c; c = { n: 0, clean: 0, good: 0, sum: 0, ms: 0, q: [0, 0, 0, 0, 0], qn: 0, pn: 0, min: windowBest(w.r, 600), five: windowBest(w.r, 3000), run: cleanRun(w) };
  for (const r of w.r || []) if (r[3]) { c.n++; if (r[4] >= 80) c.clean++; if (r[4] >= 90) c.good++; c.sum += r[4]; c.ms += r[1] * 10; const q = partsOf(r); if (q) { for (let z = 0; z < 5; z++) c.q[z] += q[z]; c.qn++; if (q[2]) c.pn++; } }
  tallies.set(w, c); return c;
}

export function compute(workouts, profile = {}, today, now = Date.now()) {
  const seen = new Set(), videos = new Set();
  const list = workouts.filter((w) => w && w.id && w.day && !seen.has(w.id) && seen.add(w.id)).sort((a, b) => a.start - b.start || (a.id < b.id ? -1 : 1));
  const copies = copied(list), leaps = leapt(list); let inRow = 0, lastRun = '';
  const S = {
    xp: 0, level: 1, rp: 0, rank: 0, total: 0, sessions: 0, secs: 0, partialTotal: 0,
    streak: 0, streakBest: 0, freezes: 1, frozen: [], bestSet: 0, bestSession: 0, bestDay: 0, bestWeek: 0, prs: 0, prLog: [],
    midnight: 0, exact100: 0, triple: 0, friday13: 0, repdigit: 0, lastDay: 0, dawnDusk: 0, intervals: 0, intervalsHeld: 0, early: 0, night: 0, comeback: 0, perfect: 0, rankBest: 0, challenges: 0, weeklies: 0, monthlies: 0, sweeps: 0, eventsDone: 0, goalsMet: 0, weekGoals: 0, monthGoals: 0,
    best60: 0, bestTimed: {}, setsDone: 0, customDone: 0, planDone: 0, modesUsed: 0, weekends: 0, twoADay: 0, bestAvg: 0, cleanTotal: 0, newYear: 0, seasonsDone: 0, stars: 0, starSeasons: 0, recordKinds: 0,
    evWeekend: 0, evChamp: 0, evGlobal: 0, evWinter: 0, evSummer: 0, ev7: 0, ev30: 0, ev1000: 0, sp28: 0, spForm: 0, spUp: 0, sp100: 0, sp90: 0, spWar: 0, spRec: 0, spMas: 0, spVol: 0, spUlt: 0, grow: 0, chAll: 0, chHard: 0, chExt: 0, fort: 0, fortKinds: 0, specials: 0, hiScore: 0, bestMonth: 0, best5: 0, leaps: 0, week5: 0, bestMix: 0, bestPure: 0, bestRow: 0, evenSets: 0, stairs: 0, chestN: 0, chestTop: 0, leap20: 0, weekRun: 0, dayRuns: 0, weekWins: profile.ext?.weekWins | 0, levelWins: profile.ext?.levelWins | 0,
    friends: profile.ext?.friends | 0, duelsWon: profile.ext?.duelsWon | 0, calibrated: profile.set?.calib ? 1 : 0,
    ach: {}, events: [], byDay: {}, weeks: {}, months: {}, seasons: [], verdict: {}, comp: { day: 0, week: 0, month: 0, all: 0, days: {} },
    rec: {}, recLog: [], longest: null, bestScore: null, xpBy: { reps: 0, session: 0, goals: 0, challenges: 0, events: 0, streak: 0, records: 0, badges: 0, seasons: 0 }, ledger: [], levelLog: [], pot: 0, bank: 0, held: 0, medals: [], banner: null, legacy: null, gained: {}, rpDays: {}, chLog: [], promo: null, promoLog: [], chests: [], box: {}, runs: [],
    done: {}, today, activeDays: 0, compDays: 0, repMs: 0, repN: 0, flagged: 0, goalDays: {}, shield: 0,
  };
  const emit = (type, key, ts, data) => S.events.push({ type, key: `${type}:${key}`, ts, ...data });
  // Elke XP-toekenning is één boeking met een vaste verwijzing. Dezelfde verwijzing kan nooit twee keer worden geboekt.
  const refs = new Set(), used = { day: 0, week: 0, month: 0 }, repXp = { day: 0, week: 0, month: 0 };
  const left = (cap) => (cap ? capOf(cap, repXp[cap], cur) - used[cap] : Infinity);
  let unpaid = false;
  const grant = (ref, n, ts, by, cap) => {
    if (curW && unpaid) return 0; // overgezet uit een bestand of duidelijk niet echt: wel geschiedenis en badges, geen XP
    n = Math.min(Math.floor(n), left(cap)); if (!(n > 0) || !Number.isFinite(n) || ts < V2_AT || refs.has(ref)) return 0;
    refs.add(ref); if (cap) used[cap] += n;
    S.xp += n; S.xpBy[by] += n; S.ledger.push({ ref, n, ts, by }); if (curW) S.gained[curW] = (S.gained[curW] || 0) + n;
    const l = levelOf(S.xp); while (S.level < l) { S.level++; S.levelLog.push({ level: S.level, ts }); emit('level', S.level, ts, { level: S.level }); }
    return n;
  };
  // Stijgen gaat direct tot en met Platinum; daarboven win je eerst een promotiewedstrijd. Dalen kan pas als de bescherming voorbij is.
  const promote = (r, ts) => { for (let k = S.rank + 1; k <= r; k++) emit('rank', `${monthKey(cur)}:${k}`, ts, { rank: k }); S.rank = r; S.shield = RP.shield; };
  // bank: wat je tijdens een promotiewedstrijd boven de grens verdient. Het komt erbij zodra je wint en vangt een gemiste dag op.
  const points = (n, ts) => {
    const all = Math.max(0, S.rp + S.bank + n), r = rankOf(all, cur); S.rp = all; S.bank = 0;
    if (r > S.rank) {
      const free = Math.min(r, PROMO.from - 1); if (free > S.rank) promote(free, ts);
      if (r > S.rank) { const to = S.rank + 1; S.rp = rankFrom(to, cur) - 1; if (cur >= V54_DAY) S.bank = all - S.rp; if (!S.promo) { S.promo = { to, from: cur, until: addDays(cur, PROMO.days), wins: 0, need: promoAt(cur).wins[to] }; emit('promo', `${cur}:${to}`, ts, { rank: to }); } }
    } else if (r < S.rank) { if (S.shield > 0) S.rp = rankFrom(S.rank, cur); else { emit('demote', `${cur}:${r}`, ts, { rank: r }); S.rank = r; S.promo = null; } }
    S.rankBest = Math.max(S.rankBest, S.rank); if (mo) { mo.peak = Math.max(mo.peak, S.rp); mo.top = Math.max(mo.top, S.rank); }
  };
  let open = ACHIEVEMENTS; // badges die je al hebt, hoeven we niet steeds opnieuw na te lopen
  const awards = (ts, idle = false) => {
    for (let again = true; again;) { // een beloning kan een level geven en dat weer een achievement
      again = false;
      for (const a of open) if (S[a.metric] >= a.n && ts >= a.since && ts < a.until && !(idle && a.since) && !S.ach[a.id]) { S.ach[a.id] = ts; emit('ach', a.id, ts, { id: a.id, xp: badge(a, ts), pot: ts >= V21_AT }); again = true; } if (again) open = ACHIEVEMENTS.filter((a) => !S.ach[a.id]);
    }
  };
  // Badge-XP: vanaf 2.1 via de pot, en uitbetaald naar verhouding van de push-ups in deze training.
  const badge = (a, ts) => { const n = a.xp; if (fair.had.has(a.id)) return 0; if (ts < V21_AT) return grant('ach:' + a.id, n, ts, 'badges'); if (curW && unpaid) return 0; S.pot += n; return n; };
  const payPot = (id, rx, ts) => { if (S.pot > 0 && rx > 0 && ts >= V21_AT) S.pot -= grant('pot:' + id, Math.min(S.pot, Math.ceil(rx * POT_RATE)), ts, 'badges'); };
  const goalList = profile.goals || [], modes = new Set(), wkEnds = new Set(), evScale = {};
  const joined = [...new Map((profile.joined || []).map(joinedEvent).filter(Boolean).map((e) => [e.id, e])).values()]; // staat er een dubbel in je profiel, dan telt hij één keer
  let cur = list[0]?.day && list[0].day < today ? list[0].day : today, i = 0, prevEnd = 0, lastActive = null, recent = [], curW = null;
  let day = null, wk = null, mo = null, scaleD = 0, scaleW = 0, dayRep = 0, fit = null;
  const avg14 = () => { const a = recent.slice(-14).filter((n) => n > 0); return a.length ? a.reduce((x, y) => x + y, 0) / Math.max(4, a.length) : 0; };
  const startWeek = (d) => { scaleW = scaleOf(avg14()); used.week = repXp.week = 0; wk = { key: weekStart(d), miss: 0, reps: 0, days: 0, goals: 0, prs: 0, sets: 0, sessions: 0, met: false, recd: false, k: tally() }; };
  // Een evenement houdt de zwaarte waarmee het voor jou begon.
  // Een kist, hooguit één keer per reden. Van uitdagingen die je zelf start krijg je er per week hooguit één van elke soort.
  const chest = (ref, tier, ts, why) => { if (tier < 0 || ts < V53_AT || S.chests.some((c) => c.ref === ref)) return; S.chests.push({ ref, tier, ts, why, item: null }); S.chestN++; if (tier === 4) S.chestTop++; emit('chest', ref, ts, { ref, tier, why }); };
  let lastD = [], lastW = { ch: [], reps: 0, key: '' }, lastM = { ch: [], reps: 0 }; const kindsOf = (ch) => (ch?.list || []).map((c) => c.kind).filter(Boolean);
  const all = {}, hold = (c) => { if (c?.key) all[c.key] = c.specs; return c; }; // elk doel dat onderweg gold, zodat de server ze zelf kan bewaren
  const kept = profile.kept || {}, auto = {}, fortKinds = new Set(), specKinds = new Set();
  const autos = (d) => [...autoOld(d, scaleW).filter((e) => e.from < V51_WEEK).map((e) => { const s = (evScale[e.id] ??= scaleW); return s === scaleW ? e : autoOld(d, s).find((x) => x.id === e.id) || e; }), ...(d >= V51_WEEK ? autoEvents(d, fit, kept, auto) : [])];
  // Een verbroken record geeft XP, hooguit één keer per week en pas na je derde trainingsdag. Stapje voor stapje records breken loont dus niet.
  const recXp = (ts) => { if (S.activeDays >= 3) grant('rec:' + wk.key, XP.record, ts, 'records', 'day'); };
  // Je record op rij, eerlijk nagerekend (row.js). Loopt mee naast wat er toen gold, en neemt het over vanaf FAIR_AT. Badges voor een record dat niet klopte gaan er dan af. De XP houd je, dus haal je zo'n badge later echt, dan krijg je hem terug zonder nog een keer XP (had).
  const fair = { on: false, best: 0, log: [], rec: null, recs: [], of: new Map(), had: new Set(), m: { bestSet: 0, prs: 0, leaps: 0, leap20: 0, grow: 0 } };
  const fairly = (w, n) => { if (fair.on || n <= fair.best) return; fair.of.set(`pr:${w.id}`, { n, prev: fair.best }); if (fair.rec) fair.recs.push({ kind: 'set', n, prev: fair.best, day: cur }); fair.rec = { n, day: cur, id: w.id }; if (fair.best) { fair.m.prs++; if (fair.best >= 15 && n >= fair.best * 1.1) { fair.m.leaps++; if (n >= fair.best * 1.2) fair.m.leap20++; } } fair.best = fair.m.bestSet = n; fair.log.push({ day: cur, n }); fair.m.grow = Math.floor(n / Math.max(5, fair.log[0].n)); };
  const straighten = () => {
    if (fair.on) return; fair.on = true; Object.assign(S, fair.m); S.prLog = fair.log; if (fair.rec) S.rec.set = fair.rec; S.recLog = [...S.recLog.filter((r) => r.kind !== 'set'), ...fair.recs].sort((a, b) => (a.day < b.day ? -1 : a.day > b.day ? 1 : 0));
    for (const q of [...Object.values(S.byDay), ...(day ? [day] : [])]) q.best = q.fair; S.events = S.events.filter((e) => e.type !== 'pr' || fair.of.get(e.key)?.prev).map((e) => (e.type === 'pr' ? { ...e, ...fair.of.get(e.key) } : e));
    for (const a of ACHIEVEMENTS) if (a.metric in fair.m && S.ach[a.id] && S[a.metric] < a.n) { delete S.ach[a.id]; fair.had.add(a.id); } if (fair.had.size) { S.events = S.events.filter((e) => e.type !== 'ach' || !fair.had.has(e.id)); open = ACHIEVEMENTS.filter((a) => !S.ach[a.id]); }
  };
  const record = (kind, n, ts, w) => {
    const old = S.rec[kind]; if (n <= (old?.n || 0)) return; S.rec[kind] = { n, day: cur, id: w?.id || null };
    if (!old) { S.recordKinds++; return; }
    S.recLog.push({ kind, n, prev: old.n, day: cur }); if (day && !unpaid && !day.k.kinds.includes(kind)) day.k.kinds.push(kind);
    if (kind === 'set') return; emit('record', `${kind}:${cur}`, ts, { kind, n, prev: old.n }); recXp(ts);
  };

  // Speciale uitdagingen staan buiten het maandplafond, maar geven nooit meer dan de helft van wat je er met push-ups voor verdiende. Opnieuw doen mag, voor minder.
  const specialXp = (e) => { let rep = 0; for (let d = e.from; d <= cur; d = addDays(d, 1)) rep += S.byDay[d]?.rx || 0; return Math.min(e.xp * (specKinds.has(e.key) ? SPECIAL_AGAIN : 1), rep * SPECIAL_SHARE); };
  const base = legacyStanding(list, profile); if (base) { S.legacy = { level: base.level, xp: base.xp, oldXp: base.oldXp }; S.xp = base.xp; S.levelLog = base.log.slice(); for (const e of base.log) emit('level', e.level, e.ts, { level: e.level }); }
  const oldLevel = (ts) => { let l = 1; for (const e of base.log) if (e.ts <= ts) l = e.level; return l; };

  for (; cur <= today; cur = addDays(cur, 1)) {
    if (cur >= FAIR_DAY) straighten();
    if (wk && wk.key !== weekStart(cur)) lastW = { ch: kindsOf(wk.ch), reps: wk.key === addDays(weekStart(cur), -7) ? wk.k.reps : 0 };
    const g = goalsAt(goalList, cur), D = { reps: 0, sessions: 0, secs: 0, best: 0, fair: 0, sets: 0, clean: 0, timed: 0, partial: 0, scoreSum: 0, sn: 0, ms: 0, q: [0, 0, 0, 0, 0], qn: 0, pn: 0, comp: 0, rp: 0, rpBy: {}, xp: 0, rx: 0, k: tally() };
    dayRep = 0; day = D; used.day = repXp.day = 0; const xp0 = S.xp; if (!wk || wk.key !== weekStart(cur)) startWeek(cur);
    if (!mo || mo.key !== monthKey(cur)) {
      if (mo) {
        const at = new Date(cur + 'T00:00:00').getTime(), ok = mo.comp >= SEASON_DAYS;
        S.seasons.push({ month: mo.key, rp: S.rp, rank: S.rank, peak: mo.peak, best: mo.top, reps: mo.reps, days: mo.days, comp: mo.comp, medal: ok, ...(mo.sg && { goals: mo.sg }) });
        S.banner = ok && mo.top >= BANNER_FROM ? { rank: mo.top, month: monthKey(cur) } : null; // geldt alleen in het seizoen erna
        if (ok) { S.seasonsDone++; S.medals.push({ month: mo.key, rank: mo.top, ...(mo.sg && { stars: starsOf(mo.sg).length }) }); emit('season', mo.key, at, { month: mo.key, rank: mo.top }); if (mo.key >= V54_DAY.slice(0, 7) && mo.top >= MYTHIC_RANK) chest(`s:${mo.key}`, 4, at, [`Een seizoen op ${RANKS[mo.top].name}`, `A season at ${RANKS[mo.top].name}`]); }
        S.rp = Math.round(S.rp * RP.carry); S.rank = rankOf(S.rp, cur); S.shield = RP.shield; S.promo = null; S.bank = 0;
      }
      if (mo) lastM = { ch: kindsOf(mo.ch), reps: mo.reps }; used.month = repXp.month = 0;
      mo = { prev: mo?.reps || 0, sessions: 0, key: monthKey(cur), reps: 0, met: false, days: 0, comp: 0, clean: 0, goals: 0, peak: S.rp, from: S.rp, top: S.rank, scale: scaleW, rpBy: {}, k: tally() };
    }
    if (S.shield > 0) S.shield--;
    if (S.promo && cur > S.promo.until) { S.promoLog.push({ ...S.promo, won: false }); emit('promofail', `${cur}:${S.promo.to}`, new Date(cur + 'T00:00:00').getTime(), { rank: S.promo.to }); S.promo = null; const all = Math.max(rankFrom(S.rank, cur), S.rp + S.bank - PROMO.loss); S.rp = Math.min(all, rankFrom(S.rank + 1, cur) - 1); S.bank = all - S.rp; }
    scaleD = scaleOf(avg14());
    // Vanaf 5.1 volgen de doelen uit je eigen laatste weken. Ze staan vast vanaf het begin van de dag, week of maand.
    const v51 = cur >= V51_DAY; let fresh = null;
    if (v51) {
      fit = athleteAt(S.byDay, cur, { best: S.bestSet || profile.start?.max | 0, days: S.activeDays, goal: g.daily, was: fit?.level }); const x = { best60: S.best60, bestDay: S.bestDay, bestWeek: S.bestWeek, prev: mo.prev, best5: S.best5, last: lastD, prevDay: (lastActive && S.byDay[lastActive]?.k.reps) || 0, on: cur, rest: g.rest.includes(weekday(cur)) };
      if (!wk.ch) wk.whole = S.activeDays > 0 && cur === wk.key; if (!mo.ch) mo.whole = S.activeDays > 0 && cur.endsWith('-01'); // een kist vraagt een hele week of maand, met doelen die bij je passen
      if (mo.key >= SEASON_FROM) mo.sg ??= seasonStart(fit);
      fresh = hold(dailyMissions(cur, fit, x, kept)); lastD = kindsOf(fresh); if (cur >= V51_WEEK) wk.ch ??= hold(weeklyMissions(wk.key, fit, { ...x, last: lastW.ch, prev: lastW.reps }, kept)); if (mo.key >= V51_MONTH) mo.ch ??= hold(monthlyMissions(mo.key, fit, { ...x, last: lastM.ch, prev: lastM.reps }, kept));
      // strict: alleen op de server. Een zelf gestarte uitdaging mag niet makkelijker zijn dan wat er toen te kiezen was.
      if (profile.strict) for (const e of joined) if (!e.fair && cur >= e.from) { e.fair = true; fairStart(e, fit); }
    }
    const before = cur <= V51_DAY ? dailyChallenges(cur, scaleD, { bestSet: S.bestSet, bestDay: S.bestDay, days: S.activeDays }) : [], weekly = wk.ch?.list || weeklyChallenges(cur, scaleW), monthly = mo.ch?.list || monthlyChallenges(cur, mo.scale, mo.prev), evs = autos(cur);
    const dailyAt = (ts) => (v51 && ts >= V51_AT ? fresh.list : before), T = { day: cur === V51_DAY ? tally() : D.k, week: wk.k, month: mo.k };
    let goalMet = false, counted = false, vol = 0, form = 0, prog = false; const base14 = avg14();
    const rpDay = (n, ts, why) => { const k = S.compDays <= RP.placement ? n * 2 : n; D.rp += k; D.rpBy[why] = (D.rpBy[why] || 0) + k; mo.rpBy[why] = (mo.rpBy[why] || 0) + k; points(k, ts); };
    const P = rpAt(cur), BY = rpByAt(cur); let match = false; const qualify = (ts) => { // wedstrijddag: dagdoel gehaald met nette techniek
      if (!S.promo || match || cur === S.promo.from || D.comp < Math.max(10, g.daily) || D.scoreSum / Math.max(1, D.sn) < PROMO.score) return;
      match = true; if (++S.promo.wins < S.promo.need) return; const to = S.promo.to; S.promoLog.push({ ...S.promo, won: true, day: cur }); S.promo = null; S.rp = Math.max(rankFrom(to, cur) + 10, S.rp + S.bank); S.bank = 0; promote(to, ts); S.rankBest = Math.max(S.rankBest, to); mo.peak = Math.max(mo.peak, S.rp); mo.top = Math.max(mo.top, to); if (cur >= V54_DAY) points(0, ts); // had je al genoeg voor nog een rank, dan begint die wedstrijd meteen
    };

    for (; i < list.length && list[i].day <= cur; i++) {
      const w = list[i], v = assess(w, { prevEnd, dayTotal: D.reps, now, again: w.vh && videos.has(w.vh), copy: copies.has(w.id), leap: leaps.has(w.id) }), ts = w.end; if (w.vh) videos.add(w.vh);
      S.verdict[w.id] = v; prevEnd = Math.max(prevEnd, w.end);
      if (v.void) { S.flagged++; continue; } if (v.hold) S.held++; if (ts >= FAIR_AT) straighten(); const own = bestOf(w), paid = paidBest(w);
      const n = w.reps | 0, miss = Math.max(0, w.partial | 0), tries = n + miss, secs = Math.max(0, Math.min(w.secs | 0, Math.ceil((w.end - w.start) / 1000) + 5)); /* nooit langer dan de training zelf */ curW = w.id; unpaid = !v.xp; if (base) S.level = ts < V2_AT ? oldLevel(ts) : Math.max(S.level, base.level);
      D.sessions++; D.secs += secs; D.partial += miss; S.partialTotal += miss; S.secs += secs;
      if (!n) { curW = null; continue; }
      if (lastActive && dayNum(cur) - dayNum(lastActive) >= 14) S.comeback++;
      const firstToday = !D.reps; if (firstToday) S.activeDays++;
      lastActive = cur; S.sessions++;
      // XP per push-up, met aflopende waarde op één dag en minder bij soepele stand of video.
      const daily = dailyAt(ts), c = countOf(w), { clean, good, sum } = c; if (ts >= V2_AT) for (let z = 1; z <= c.n; z++) D.xf = (D.xf || 0) + XP.rep * repFactor(D.reps + z) * v.xp;
      S.repMs += c.ms; S.repN += c.n; D.ms += c.ms; D.sn += c.n; D.scoreSum += sum; D.qn += c.qn; D.pn += c.pn; for (let z = 0; z < 5; z++) D.q[z] += c.q[z];
      D.reps += n; S.total += n; S.cleanTotal += good; D.sets += (w.sets || []).filter((x) => x > 0).length || 1; D.fair = Math.max(D.fair, own); D.best = Math.max(D.best, paid); D.clean += clean; mo.clean += clean;
      if (w.mode === 'timed') D.timed++;
      const rx = Math.max(0, Math.floor((D.xf || 0) + 1e-6) - dayRep); if (rx > 0) { dayRep += rx; D.rx = dayRep; for (const k in repXp) repXp[k] += rx; grant('reps:' + w.id, rx, ts, 'reps'); }
      if (v.xp && D.reps >= SESSION_MIN && ts >= V2_AT) grant('first:' + cur, XP.session, ts, 'session', 'day');
      if (v.compete) { if (!D.comp) { S.compDays++; mo.comp++; } D.comp += n; S.comp.all += n; S.comp.days[cur] = D.comp; }

      const h = w.hour >= 0 && w.hour < 24 ? w.hour : new Date(w.start).getHours(), avg = sum / n;
      if (h < 7) S.early++; if (h >= 22) S.night++; if (D.sessions >= 2) S.twoADay = 1; if (cur.slice(5) === '01-01') S.newYear = 1;
      // Verborgen achievements
      if (h === 0) S.midnight = 1; if (n === 100) S.exact100 = 1; if (D.sessions >= 3) S.triple = 1; if (cur.slice(8) === '13' && weekday(cur) === 5) S.friday13 = 1; if (cur.slice(5) === '12-31') S.lastDay = 1; if (h < 7) D.dawn = 1; if (h >= 22) D.dusk = 1; if (D.dawn && D.dusk) S.dawnDusk = 1;
      if (w.mode === 'interval' && w.done) { S.intervals++; D.int = 1; if ((held(w.cfg?.iv) || 0) >= 0.9) S.intervalsHeld++; }
      if (weekday(cur) % 6 === 0) { wkEnds.add(wk.key); S.weekends = wkEnds.size; }
      modes.add(w.mode === 'sets' && w.cfg?.tpl ? 'own' : w.mode); S.modesUsed = modes.size;
      if (n >= 20 && n / tries >= 0.95) S.perfect++; if (n >= 20 && avg > S.bestAvg) S.bestAvg = Math.round(avg * 10) / 10;
      if (n >= 10 && avg > (S.bestScore?.n || 0)) S.bestScore = { n: Math.round(avg), day: cur, id: w.id };
      if (w.mode === 'sets' && w.done) S.setsDone++; if (w.cfg?.tpl && w.done) S.customDone++; if (w.cfg?.plan && w.done) S.planDone++;
      S.bestSession = Math.max(S.bestSession, n); S.bestDay = Math.max(S.bestDay, D.reps);
      if (secs > (S.longest?.secs || 0)) S.longest = { secs, day: cur, id: w.id };
      if (w.mode === 'timed' && w.cfg?.secs && !w.paused) S.bestTimed[w.cfg.secs] = Math.max(S.bestTimed[w.cfg.secs] || 0, n);
      const { min, five, run } = c; S.best60 = Math.max(S.best60, min); if (n >= 20 && avg >= 90) S.hiScore++;
      const bad = miss, sizes = (w.sets || []).filter((x) => x > 0); S.best5 = Math.max(S.best5, five); S.bestRow = Math.max(S.bestRow, run); if (!bad) S.bestPure = Math.max(S.bestPure, n);
      if (sizes.length >= 3 && sizes[0] >= 10 && sizes.every((x) => x === sizes[0])) S.evenSets = 1; if (sizes.length >= 4 && sizes[0] >= 5 && sizes.every((x, z) => !z || x > sizes[z - 1])) S.stairs = 1;
      // De telling voor uitdagingen: alleen trainingen die echt meetellen. Verdachte en overgezette trainingen horen er niet bij.
      if (!unpaid) for (const t of new Set([D.k, wk.k, mo.k, ...(ts >= V51_AT ? [T.day] : [])])) {
        if (t.on !== cur) { t.on = cur; t.days.push(0); } t.days[t.days.length - 1] += n; t.reps += n; t.clean += clean; t.best = Math.max(t.best, paid); for (const x of w.sets || []) if (x > 0) t.sets.push(x); t.wo.push([n, avg, paid, min, w.mode === 'interval' && w.done ? 1 : 0, five, sizes.length || 1, bad, run]); const kind = w.mode === 'sets' && w.cfg?.tpl ? 'own' : w.mode; t.modes[kind] = Math.max(t.modes[kind] || 0, n);
      }
      fairly(w, own);
      if (paid > S.bestSet) {
        if (S.bestSet) { S.prs++; wk.prs++; if (S.bestSet >= 15 && paid >= S.bestSet * 1.1) { S.leaps++; if (paid >= S.bestSet * 1.2) S.leap20++; } recXp(ts); emit('pr', w.id, ts, { n: paid, prev: S.bestSet }); }
        S.bestSet = paid; S.prLog.push({ day: cur, n: paid }); S.grow = Math.floor(S.bestSet / Math.max(5, S.prLog[0].n));
      }
      wk.sets += (w.sets || []).filter((x) => x > 0).length || 1;
      wk.reps += n; mo.reps += n; wk.sessions++; mo.sessions++; S.bestWeek = Math.max(S.bestWeek, wk.reps); S.bestMonth = Math.max(S.bestMonth, mo.reps);
      if (firstToday) { wk.days++; mo.days++; if (wk.days === 5) S.week5++; if (wk.days === 3) { inRow = lastRun === addDays(weekStart(cur), -7) ? inRow + 1 : 1; lastRun = weekStart(cur); S.weekRun = Math.max(S.weekRun, inRow); } } S.bestMix = Math.max(S.bestMix, Object.values(wk.k.modes).filter((q) => q >= 10).length);
      record('set', paid, ts, w); record('minute', min, ts, w); record('session', n, ts, w); record('day', D.reps, ts, w);
      if (S.rec.week && S.rec.week.key !== wk.key && wk.reps > S.rec.week.n) { record('week', wk.reps, ts, w); S.rec.week.key = wk.key; } else if (!S.rec.week || S.rec.week.key === wk.key) { if (!S.rec.week) S.recordKinds++; S.rec.week = { n: Math.max(wk.reps, S.rec.week?.n || 0), day: cur, id: w.id, key: wk.key }; }

      // Seizoenspunten alleen voor gevalideerde herhalingen.
      if (v.compete) {
        if (D.comp >= Math.min(g.min, 10) && !counted) rpDay(P.active, ts, 'active');
        const nv = Math.min(P.volumeMax, Math.round(D.comp ** (P.volumePow || 0.5) * P.volumeRate)); if (nv > vol) { rpDay(nv - vol, ts, 'volume'); vol = nv; }
        // Techniek: tot 15 punten, op basis van je gemiddelde score en het aandeel goede herhalingen.
        const nf = n >= 10 && n / tries >= 0.8 ? Math.round(P.form * Math.max(0, Math.min(1, (avg - 60) / 30))) : 0; if (nf > form) { rpDay(nf - form, ts, 'form'); form = nf; }
        if (!prog && S.activeDays > 3 && D.comp >= Math.max(10, base14 * 1.1)) { prog = true; rpDay(P.progress, ts, 'progress'); }
        qualify(ts);
        if (mo.sg) { const neat = !D.neat && D.comp >= SESSION_MIN && D.scoreSum / D.sn >= FORM; if (neat) D.neat = 1; for (const k of seasonStep(mo.sg, { days: mo.comp, form: neat, reps: n })) { S.stars++; emit('star', `${mo.key}:${k}`, ts, { id: k, month: mo.key }); if (starsOf(mo.sg).length === 3) { S.starSeasons++; chest(`g:${mo.key}`, CHEST_TIER, ts, ['Alle drie je seizoensdoelen', 'All three season goals']); } } }
      }
      if (!counted && D.reps >= g.min && !v.flags.includes('clock')) {
        counted = true; S.streak++; S.streakBest = Math.max(S.streakBest, S.streak);
        grant('day:' + cur, Math.min(XP.streakDayMax, S.streak), ts, 'streak', 'day');
        if (S.streak % 7 === 0) S.freezes = Math.min(maxFreeze(S.level), S.freezes + 1);
        for (const [d, x] of STREAK_MILES) if (S.streak === d) emit('streak', `${cur}:${d}`, ts, { days: d, xp: grant('streak:' + d, x, ts, 'streak') });
      }
      if (!goalMet && D.reps >= g.daily) { goalMet = true; D.goal = 1; S.goalsMet++; wk.goals++; mo.goals++; S.goalDays[cur] = 1; emit('goal', cur, ts, { span: 'day', n: g.daily, xp: grant('goal:' + cur, Math.min(XP.dailyGoal, g.daily), ts, 'goals', 'day') }); if (v.compete && g.daily >= 10) rpDay(P.goal, ts, 'goal'); }
      if (!wk.met && wk.reps >= g.weekly) { wk.met = true; S.weekGoals++; emit('goal', 'w' + wk.key, ts, { span: 'week', n: g.weekly, xp: grant('goal:w' + wk.key, Math.min(XP.weeklyGoal, g.weekly), ts, 'goals', 'week') }); }
      if (!mo.met && mo.reps >= g.monthly) { mo.met = true; S.monthGoals++; emit('goal', 'm' + mo.key, ts, { span: 'month', n: g.monthly, xp: grant('goal:m' + mo.key, Math.min(XP.monthlyGoal, g.monthly), ts, 'goals', 'month') }); }

      S.byDay[cur] = D;
      const val = values(D, wk, mo);
      const full = (c) => { S.chAll++; const d = diffOf(c); if (c.d != null && d >= 3) S.chHard++; if (c.d === 4) S.chExt++; };
      for (const c of [...daily, ...weekly, ...monthly]) if (!S.done[c.id] && (c.kind ? !unpaid && progressOf(c, T[c.span]) : val[c.type]) >= c.n) {
        S.done[c.id] = ts; S[{ day: 'challenges', week: 'weeklies', month: 'monthlies' }[c.span]]++; full(c); const x = grant('ch:' + c.id, c.xp, ts, 'challenges', c.span); S.chLog.push({ id: c.id, icon: c.icon, title: c.title, xp: x, span: c.span, ts, ...(c.d != null && { d: c.d }) });
        emit('challenge', c.id, ts, { title: c.title, xp: x, span: c.span, week: c.span === 'week', ...(c.d != null && { d: c.d }) }); if (v.compete) rpDay(c.d != null ? BY[c.span][c.d] : { day: P.challenge, week: P.weekly, month: P.monthly }[c.span], ts, 'challenge');
        if (c.span === 'day' && cur >= V54_DAY && (wk.dch = (wk.dch || 0) + 1) === COMMON_AT) { S.dayRuns++; chest(`d:${wk.key}`, 0, ts, ['Zeven daguitdagingen in één week', 'Seven daily challenges in one week']); }
        if (c.span === 'day' && (cur < V53_DAY || S.activeDays > 1) && daily.every((x) => S.done[x.id])) S.sweeps++; // de drie kennismakingsopdrachten van je eerste dag tellen niet als een volle dag
        if (cur >= V53_DAY && c.span !== 'day' && c.d != null && (c.span === 'week' ? wk : mo).whole && (c.span === 'week' ? weekly : monthly).every((x) => S.done[x.id])) chest(`${c.span[0]}:${c.span === 'week' ? wk.key : mo.key}`, c.span === 'week' ? 1 : 2, ts, c.span === 'week' ? ['Alle drie je weekuitdagingen', 'All three weekly challenges'] : ['Alle drie je maanduitdagingen', 'All three monthly challenges']);
      }
      for (const e of [...evs, ...joined]) if (!S.done[e.id] && cur >= e.from && cur <= e.until && eventProgress(e, S.byDay, cur).done) {
        S.done[e.id] = ts; S.eventsDone++; full(e); if (EVENT_METRIC[e.key] && !(e.key === 'c1000' && e.n < 1000)) S[EVENT_METRIC[e.key]]++; if (e.group === 'two') { S.fort++; fortKinds.add(e.key); S.fortKinds = fortKinds.size; }
        const title = e.label || [e.name, e.name], x = grant('ev:' + e.id, e.group === 'special' ? specialXp(e) : e.xp, ts, 'events', e.group === 'special' ? null : e.key === 'weekend' ? 'week' : 'month'); if (e.special) { specKinds.add(e.key); S.specials = specKinds.size; } if (v.xp) { const k = tierFor(e, ts); chest(e.joined ? `j:${wk.key}:${k}` : e.id, k, ts, title); }
        S.chLog.push({ id: e.id, icon: e.icon, title, xp: x, span: 'event', ts, ...(e.d != null && { d: e.d }) }); emit('event', e.id, ts, { name: e.name, title, xp: x, ...(e.d != null && { d: e.d }) }); if (v.compete) rpDay(P.event, ts, 'challenge');
      }
      awards(ts); payPot(w.id, rx, ts); awards(ts); curW = null;
    }
    if (D.sessions) S.byDay[cur] = D; D.xp = S.xp - xp0; if (cur < today && [111, 222, 333, 444].includes(D.reps)) S.repdigit = 1;
    const W = (S.weeks[wk.key] ||= { reps: 0, days: 0 }); W.reps = wk.reps; W.days = wk.days;
    if (mo.reps) S.months[mo.key] = { reps: mo.reps, days: mo.days };
    if (cur === today) {
      const daily = dailyAt(now), val = values(D, wk, mo), p = (c) => ({ ...c, cur: S.done[c.id] ? c.n : Math.min(c.n, (c.kind ? progressOf(c, T[c.span]) : val[c.type]) || 0), done: !!S.done[c.id] });
      S.fit = fit || athleteAt(S.byDay, cur, { best: S.bestSet, days: S.activeDays, goal: g.daily });
      // Doelen die vandaag, deze week en deze maand gelden. De app bewaart ze, zodat ze tijdens de looptijd niet meer kunnen schuiven.
      S.keep = Object.fromEntries([[fresh?.key, fresh?.specs], [wk.ch?.key, wk.ch?.specs], [mo.ch?.key, mo.ch?.specs], ...evs.filter((e) => e.keep).map((e) => [e.keep, e.needs])].filter(([k]) => k));
      S.pinned = { ...all, ...auto };
      S.now = {
        reps: D.reps, comp: D.comp, sessions: D.sessions, sets: D.sets, secs: D.secs, rp: D.rp, rpBy: D.rpBy, xp: D.xp, caps: Object.fromEntries(Object.keys(used).map((k) => [k, [used[k], capOf(k, repXp[k], cur)]])), goals: g, counted, goalMet, rest: g.rest.includes(weekday(cur)), scale: scaleW,
        week: wk.reps, weekSessions: wk.sessions, weekDays: wk.days, month: mo.reps, monthDays: mo.days, daily: daily.map(p), weekly: weekly.map(p), monthly: monthly.map(p),
        events: [...evs, ...joined.filter((e) => addDays(e.until, 3) >= today)].map((e) => ({ ...e, ...eventProgress(e, S.byDay, today), done: !!S.done[e.id] })),
      };
      S.season = { month: mo.key, from: mo.from, peak: mo.peak, comp: mo.comp, days: mo.days, reps: mo.reps, rpBy: mo.rpBy, goals: mo.sg || null }; S.comp.day = D.comp;
    } else {
      const rest = g.rest.includes(weekday(cur));
      if (!counted) {
        if (!rest && S.streak) { if (g.freeze && S.freezes > 0) { S.freezes--; S.frozen.push(cur); } else { if (S.streak > 1) S.runs.push({ n: S.streak, day: lastActive }); S.streak = 0; } }
        if (!rest && S.rp > 0 && !(cur >= V54_DAY && ++wk.miss <= FREE_MISS - g.rest.length)) { const n = RP.idle[S.rank]; mo.rpBy.idle = (mo.rpBy.idle || 0) + n; points(n, new Date(cur + 'T23:59:00').getTime()); }
      }
    }
    S.rpDays[cur] = S.rp;
    recent.push(D.reps); if (recent.length > 28) recent.shift();
  }
  if (now >= FAIR_AT) straighten();
  if (base) S.level = Math.max(S.level, base.level); S.box = { ...opened(S.chests, profile.box), ...prizes(S.medals, S.levelLog, S.level) };
  awards(now, true); // sociale mijlpalen kunnen los van een training binnenkomen. Nieuwe achievements wachten op je eerstvolgende training: dan staat de dag vast en vier je ze.
  const ws = weekStart(today);
  for (const [d, n] of Object.entries(S.comp.days)) { if (d >= ws) S.comp.week += n; if (monthKey(d) === monthKey(today)) S.comp.month += n; }
  S.avg14 = avg14(); S.recent = recent; S.lastActive = lastActive;
  // Gemiste evenementen waar je zelf aan begon horen ook in je geschiedenis.
  for (const e of joined) if (!S.done[e.id] && (e.until < today || e.stopped)) S.chLog.push({ id: e.id, icon: e.icon, title: e.label || [e.name, e.name], xp: 0, span: 'event', ts: new Date(e.until + 'T23:59:00').getTime(), missed: true, ...(e.stopped && { stopped: true }) });
  S.chLog.sort((a, b) => b.ts - a.ts);
  S.nextAch = ACHIEVEMENTS.filter((a) => !S.ach[a.id] && !a.hidden && now < a.until).map((a) => ({ a, pct: Math.min(1, (S[a.metric] || 0) / a.n), cur: S[a.metric] || 0 })).sort((x, y) => y.pct - x.pct || x.a.n - y.a.n); S.next = S.nextAch[0] || null;
  return S;
}
const values = (D, wk, mo) => ({ dGoal: D.goal || 0, dInt: D.int || 0, wSessions: wk.sessions, mSessions: mo.sessions, reps: D.reps, sets: D.sets, sessions: D.sessions, timed: D.timed, clean: D.clean, bestSet: D.best, wReps: wk.reps, wDays: wk.days, wGoals: wk.goals, wPrs: wk.prs, wSets: wk.sets, mReps: mo.reps, mDays: mo.days, mClean: mo.clean, mGoals: mo.goals });

// Statistieken over een gekozen periode.
export function stats(S, from, to) {
  let reps = 0, xp = 0, sessions = 0, secs = 0, active = 0, best = ['', 0], score = 0, sn = 0, ms = 0, tries = 0, qn = 0, pn = 0; const days = [], q5 = [0, 0, 0, 0, 0];
  for (let d = from; d <= to; d = addDays(d, 1)) {
    const q = S.byDay[d]; days.push({ day: d, reps: q?.reps || 0, on: !!q?.reps, best: q?.best || 0, sessions: q?.sessions || 0, secs: q?.secs || 0, score: q?.sn ? q.scoreSum / q.sn : null, speed: q?.sn ? q.ms / q.sn / 1000 : null, xp: q?.xp || 0, rp: S.rpDays[d] ?? null });
    if (q) { xp += q.xp; reps += q.reps; sessions += q.sessions; secs += q.secs; score += q.scoreSum; sn += q.sn; ms += q.ms; tries += q.reps + q.partial; for (let z = 0; z < 5; z++) q5[z] += q.q[z]; qn += q.qn; pn += q.pn; if (q.reps) active++; if (q.reps > best[1]) best = [d, q.reps]; }
  }
  const parts = qn ? q5.map((x, z) => { const m = z === 2 ? pn : qn; return m ? Math.min(100, Math.round((x / m) * 11.12)) : null; }) : null;
  return { reps, xp, sessions, secs, active, days, best, score: sn ? score / sn : null, speed: sn ? ms / sn / 1000 : null, valid: tries ? reps / tries : null, parts, perDay: reps / Math.max(1, days.length), perSession: sessions ? reps / sessions : 0 };
}

// Schatting op basis van wat je de laatste 28 dagen echt verdiende. Zonder training in de laatste twee weken doen we geen uitspraak.
export function pace(S, level = S.level + 1) {
  if (level > MAX_LEVEL) return null; const from = addDays(S.today, -27); let xp = 0, first = null, recent = 0;
  for (const [d, q] of Object.entries(S.byDay)) if (q.reps) { if (!first || d < first) first = d; if (d >= from) { xp += q.xp; if (d > addDays(S.today, -14)) recent++; } }
  if (!recent || !(xp > 0)) return null; const days = Math.max(3, Math.min(28, dayNum(S.today) - dayNum(first) + 1)), perDay = xp / days, need = xpForLevel(level) - S.xp;
  return { perDay, days: Math.max(1, Math.ceil(need / perDay)), sure: days >= 10 };
}
