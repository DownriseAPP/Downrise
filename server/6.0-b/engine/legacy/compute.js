// Bevroren regels van versie 1. Alleen nog nodig om oude trainingen om te rekenen; niet meer aanpassen.
// Het hart van REPUP. Leidt XP, levels, ranks, streaks, achievements, challenges en statistieken af uit de opgeslagen trainingen.
// Zelfde invoer = zelfde uitkomst. Daardoor kan niets dubbel tellen en zijn al je apparaten het vanzelf eens.
import { addDays, dayNum, weekday, weekStart, monthKey, goalsAt, levelOf, rankOf, XP, RARITY, RP, STREAK_MILES } from './rules.js';
import { assess } from './anticheat.js';
import { ACHIEVEMENTS } from './achievements.js';
import { dailyChallenges, weeklyChallenges, autoEvents, joinedEvent, eventProgress, scaleOf } from './challenges.js';

export function compute(workouts, profile = {}, today, now = Date.now()) {
  const seen = new Set(), videos = new Set();
  const list = workouts.filter((w) => w && w.id && w.day && !seen.has(w.id) && seen.add(w.id)).sort((a, b) => a.start - b.start || (a.id < b.id ? -1 : 1));
  const S = {
    xp: 0, level: 1, rp: 0, rank: 0, total: 0, sessions: 0, secs: 0, partialTotal: 0,
    streak: 0, streakBest: 0, freezes: 1, frozen: [], bestSet: 0, bestSession: 0, bestDay: 0, prs: 0, prLog: [],
    early: 0, night: 0, comeback: 0, perfect: 0, rankBest: 0, challenges: 0, weeklies: 0, eventsDone: 0, goalsMet: 0, weekGoals: 0, monthGoals: 0,
    best60: 0, bestTimed: {}, setsDone: 0, friends: profile.ext?.friends | 0, duelsWon: profile.ext?.duelsWon | 0,
    ach: {}, events: [], byDay: {}, weeks: {}, months: {}, seasons: [], verdict: {}, comp: { day: 0, week: 0, month: 0, all: 0, days: {} },
    done: {}, today, activeDays: 0, repMs: 0, repN: 0, flagged: 0, goalDays: {},
  };
  const emit = (type, key, ts, data) => S.events.push({ type, key: `${type}:${key}`, ts, ...data });
  const gain = (n, ts) => {
    S.xp += n; const l = levelOf(S.xp);
    while (S.level < l) { S.level++; emit('level', S.level, ts, { level: S.level }); }
  };
  const points = (n, ts) => {
    S.rp = Math.max(0, S.rp + n); const r = rankOf(S.rp);
    if (r > S.rank) for (let k = S.rank + 1; k <= r; k++) emit('rank', `${monthKey(cur)}:${k}`, ts, { rank: k });
    S.rank = r; S.rankBest = Math.max(S.rankBest, r);
  };
  const awards = (ts) => {
    for (let again = true; again;) { // een beloning kan een level geven en dat weer een achievement
      again = false;
      for (const a of ACHIEVEMENTS) if (!S.ach[a.id] && S[a.metric] >= a.n) { S.ach[a.id] = ts; emit('ach', a.id, ts, { id: a.id }); gain(RARITY[a.rarity], ts); again = true; }
    }
  };
  const goalList = profile.goals || [];
  const joined = (profile.joined || []).map(joinedEvent).filter(Boolean);
  let cur = list[0]?.day && list[0].day < today ? list[0].day : today, i = 0, prevEnd = 0, lastActive = null, recent = [];
  let wk = null, mo = null, scaleD = 0, scaleW = 0;
  const startWeek = (d) => { scaleW = scaleOf(avg14()); wk = { key: weekStart(d), reps: 0, days: 0, goals: 0, prs: 0, sets: 0, met: false }; };
  const avg14 = () => { const a = recent.slice(-14).filter((n) => n > 0); return a.length ? a.reduce((x, y) => x + y, 0) / Math.max(4, a.length) : 0; };

  for (; cur <= today; cur = addDays(cur, 1)) {
    const g = goalsAt(goalList, cur), D = { reps: 0, sessions: 0, secs: 0, best: 0, sets: 0, clean: 0, timed: 0, partial: 0, scoreSum: 0, comp: 0, rp: 0 };
    if (!wk || wk.key !== weekStart(cur)) startWeek(cur);
    if (!mo || mo.key !== monthKey(cur)) {
      if (mo) { S.seasons.push({ month: mo.key, rp: S.rp, rank: S.rank, reps: mo.reps }); S.rp = Math.round(S.rp * RP.carry); S.rank = rankOf(S.rp); }
      mo = { key: monthKey(cur), reps: 0, met: false };
    }
    scaleD = scaleOf(avg14());
    const daily = dailyChallenges(cur, scaleD, { bestSet: S.bestSet, bestDay: S.bestDay, days: S.activeDays }), weekly = weeklyChallenges(cur, scaleW), autos = autoEvents(cur, scaleW);
    let goalMet = false, counted = false, vol = 0, formed = false;
    const rpDay = (n, ts) => { D.rp += n; points(n, ts); };

    for (; i < list.length && list[i].day <= cur; i++) {
      const w = list[i], v = assess(w, { prevEnd, dayTotal: D.reps, now, again: w.vh && videos.has(w.vh) }), ts = w.end; if (w.vh) videos.add(w.vh);
      S.verdict[w.id] = v; prevEnd = Math.max(prevEnd, w.end);
      if (v.void) { S.flagged++; continue; }
      const n = w.reps | 0, tries = n + (w.partial | 0), good = (w.r || []).filter((r) => r[3] && r[4] >= 90).length;
      D.sessions++; D.secs += w.secs | 0; D.partial += w.partial | 0; S.partialTotal += w.partial | 0; S.secs += w.secs | 0;
      if (!n) continue;
      if (lastActive && dayNum(cur) - dayNum(lastActive) >= 14) S.comeback++;
      if (!D.reps) S.activeDays++;
      lastActive = cur; S.sessions++;
      D.reps += n; S.total += n; D.sets += (w.sets || []).filter((x) => x > 0).length || 1; D.best = Math.max(D.best, w.best | 0);
      D.clean += (w.r || []).filter((r) => r[3] && r[4] >= 80).length; if (w.mode === 'timed') D.timed++;
      for (const r of w.r || []) if (r[3]) { S.repMs += r[1] * 10; S.repN++; D.scoreSum += r[4]; }
      gain((n - good) * XP.rep + good * XP.perfectRep, ts);
      if (v.compete) { D.comp += n; S.comp.all += n; S.comp.days[cur] = D.comp; }

      const h = w.hour ?? new Date(w.start).getHours();
      if (h < 7) S.early++; if (h >= 22) S.night++;
      if (n >= 20 && n / tries >= 0.95) S.perfect++;
      if (w.mode === 'sets' && w.done) S.setsDone++;
      S.bestSession = Math.max(S.bestSession, n); S.bestDay = Math.max(S.bestDay, D.reps);
      if (w.mode === 'timed' && w.cfg?.secs && !w.paused) S.bestTimed[w.cfg.secs] = Math.max(S.bestTimed[w.cfg.secs] || 0, n);
      S.best60 = Math.max(S.best60, windowBest(w.r, 600));
      if ((w.best | 0) > S.bestSet) {
        if (S.bestSet) { S.prs++; wk.prs++; gain(XP.record, ts); emit('pr', w.id, ts, { n: w.best, prev: S.bestSet }); }
        S.bestSet = w.best; S.prLog.push({ day: cur, n: w.best });
      }
      wk.sets += (w.sets || []).filter((x) => x > 0).length || 1;
      wk.reps += n; mo.reps += n;
      if (D.reps === n) wk.days++;

      // Seizoenspunten alleen voor gevalideerde herhalingen.
      if (v.compete) {
        if (D.comp >= Math.min(g.min, 10) && !counted) rpDay(RP.active, ts);
        const nv = Math.min(RP.volumeMax, Math.round(Math.sqrt(D.comp) * 2)); if (nv > vol) { rpDay(nv - vol, ts); vol = nv; }
        if (!formed && n >= 10 && n / tries >= 0.85) { formed = true; rpDay(RP.form, ts); }
      }
      if (!counted && D.reps >= g.min) {
        counted = true; S.streak++; S.streakBest = Math.max(S.streakBest, S.streak);
        gain(Math.min(XP.streakDayMax, XP.streakDay * S.streak), ts);
        if (S.streak % 7 === 0) S.freezes = Math.min(2, S.freezes + 1);
        for (const [d, x] of STREAK_MILES) if (S.streak === d) { gain(x, ts); emit('streak', `${cur}:${d}`, ts, { days: d, xp: x }); }
      }
      if (!goalMet && D.reps >= g.daily) { goalMet = true; S.goalsMet++; wk.goals++; S.goalDays[cur] = 1; gain(XP.dailyGoal, ts); emit('goal', cur, ts, { span: 'day', n: g.daily, xp: XP.dailyGoal }); if (v.compete && g.daily >= 10) rpDay(RP.goal, ts); }
      if (!wk.met && wk.reps >= g.weekly) { wk.met = true; S.weekGoals++; gain(XP.weeklyGoal, ts); emit('goal', 'w' + wk.key, ts, { span: 'week', n: g.weekly, xp: XP.weeklyGoal }); }
      if (!mo.met && mo.reps >= g.monthly) { mo.met = true; S.monthGoals++; gain(XP.monthlyGoal, ts); emit('goal', 'm' + mo.key, ts, { span: 'month', n: g.monthly, xp: XP.monthlyGoal }); }

      S.byDay[cur] = D;
      const val = { reps: D.reps, sets: D.sets, sessions: D.sessions, timed: D.timed, clean: D.clean, bestSet: D.best, wReps: wk.reps, wDays: wk.days, wGoals: wk.goals, wPrs: wk.prs, wSets: wk.sets };
      for (const c of [...daily, ...weekly]) if (!S.done[c.id] && val[c.type] >= c.n) {
        S.done[c.id] = ts; const week = c.id[0] === 'w'; S[week ? 'weeklies' : 'challenges']++;
        gain(c.xp, ts); emit('challenge', c.id, ts, { title: c.title, xp: c.xp, week }); if (v.compete) rpDay(week ? RP.weekly : RP.challenge, ts);
      }
      for (const e of [...autos, ...joined]) if (!S.done[e.id] && cur >= e.from && cur <= e.until && eventProgress(e, S.byDay, cur).done) {
        S.done[e.id] = ts; S.eventsDone++; gain(e.xp, ts); emit('event', e.id, ts, { name: e.name, xp: e.xp }); if (v.compete) rpDay(RP.event, ts);
      }
      awards(ts);
    }
    if (D.sessions) S.byDay[cur] = D;
    const W = (S.weeks[wk.key] ||= { reps: 0, days: 0 }); W.reps = wk.reps; W.days = wk.days;
    if (mo.reps) S.months[mo.key] = { reps: mo.reps };
    if (cur === today) {
      const val = { reps: D.reps, sets: D.sets, sessions: D.sessions, timed: D.timed, clean: D.clean, bestSet: D.best, wReps: wk.reps, wDays: wk.days, wGoals: wk.goals, wPrs: wk.prs, wSets: wk.sets };
      const p = (c) => ({ ...c, cur: S.done[c.id] ? c.n : Math.min(c.n, val[c.type] || 0), done: !!S.done[c.id] });
      S.now = {
        reps: D.reps, comp: D.comp, sessions: D.sessions, sets: D.sets, rp: D.rp, goals: g, counted, goalMet, rest: g.rest.includes(weekday(cur)), scale: scaleW,
        week: wk.reps, weekDays: wk.days, month: mo.reps, daily: daily.map(p), weekly: weekly.map(p),
        events: [...autos, ...joined.filter((e) => addDays(e.until, 3) >= today)].map((e) => ({ ...e, ...eventProgress(e, S.byDay, today), done: !!S.done[e.id] })),
      };
      S.comp.day = D.comp;
    } else {
      const rest = g.rest.includes(weekday(cur));
      if (!counted) {
        if (!rest && S.streak) { if (g.freeze && S.freezes > 0) { S.freezes--; S.frozen.push(cur); } else S.streak = 0; }
        if (!rest && S.rp > 0) points(RP.idle, 0);
      }
    }
    recent.push(D.reps); if (recent.length > 28) recent.shift();
  }
  awards(now); // sociale mijlpalen kunnen los van een training binnenkomen
  const ws = weekStart(today);
  for (const [d, n] of Object.entries(S.comp.days)) { if (d >= ws) S.comp.week += n; if (monthKey(d) === monthKey(today)) S.comp.month += n; }
  S.avg14 = avg14(); S.recent = recent; S.lastActive = lastActive;
  S.next = ACHIEVEMENTS.filter((a) => !S.ach[a.id]).map((a) => ({ a, pct: Math.min(1, (S[a.metric] || 0) / a.n), cur: S[a.metric] || 0 })).sort((x, y) => y.pct - x.pct || x.a.n - y.a.n)[0] || null;
  return S;
}

// Meeste geldige herhalingen binnen een venster (in tienden van seconden).
function windowBest(r, span) {
  const t = (r || []).filter((x) => x[3]).map((x) => x[0]); let a = 0, best = 0;
  for (let b = 0; b < t.length; b++) { while (t[b] - t[a] > span) a++; best = Math.max(best, b - a + 1); }
  return best;
}

// Statistieken over een gekozen periode.
export function stats(S, from, to) {
  let reps = 0, sessions = 0, secs = 0, active = 0, best = ['', 0]; const days = [];
  for (let d = from; d <= to; d = addDays(d, 1)) {
    const q = S.byDay[d]; days.push({ day: d, reps: q?.reps || 0, on: !!q?.reps });
    if (q) { reps += q.reps; sessions += q.sessions; secs += q.secs; if (q.reps) active++; if (q.reps > best[1]) best = [d, q.reps]; }
  }
  return { reps, sessions, secs, active, days, best, perDay: reps / Math.max(1, days.length), perSession: sessions ? reps / sessions : 0 };
}
