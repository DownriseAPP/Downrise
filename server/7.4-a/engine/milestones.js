// Je tijdlijn: de momenten die ertoe deden, afgeleid uit je trainingen. Er wordt niets apart bewaard, dus hij klopt altijd met je geschiedenis.
import { TIERS } from './rules.js';
import { bestOf } from './row.js';
const TOTALS = [1, 100, 500, 1000, 2500, 5000, 10000, 15000, 20000, 25000, 30000, 40000, 50000, 75000, 100000, 150000, 200000, 250000], SETS = [10, 20, 30, 40, 50, 60, 75, 100, 125, 150], DAYS = [10, 25, 50, 100, 150, 200, 250, 300, 365, 500, 730, 1000], STREAKS = [7, 14, 30, 60, 100, 200, 365];
// [{ts, kind, n, id?}], nieuwste eerst. kind: total, set, days, streak, tier, special
export function milestones(S, workouts) {
  const out = [], push = (ts, kind, n, x = {}) => out.push({ ts, kind, n, ...x }); let total = 0, best = 0, days = 0, last = '';
  for (const w of workouts.slice().sort((a, b) => a.start - b.start)) {
    if (!w.reps || S.verdict[w.id]?.void) continue; const was = total; total += w.reps;
    for (const n of TOTALS) if (was < n && total >= n) push(w.end, 'total', n, { id: w.id });
    const b = bestOf(w); for (const n of SETS) if (best < n && b >= n) push(w.end, 'set', n, { id: w.id }); best = Math.max(best, b);
    if (w.day !== last) { last = w.day; days++; if (DAYS.includes(days)) push(w.end, 'days', days, { id: w.id }); }
  }
  const seen = new Set();
  for (const e of S.events) {
    if (e.type === 'streak' && STREAKS.includes(e.days) && !seen.has('s' + e.days)) { seen.add('s' + e.days); push(e.ts, 'streak', e.days); }
    if (e.type === 'level' && e.level > 1 && TIERS.some((t) => t.from === e.level)) push(e.ts, 'tier', e.level);
    if (e.type === 'event' && /:(n-)?(s28|pure|up|c100|c90|c30|w30|prb|pfm|evol|ult|winter|summer)$/.test(e.key)) push(e.ts, 'special', 1, { name: e.name });
  }
  return out.sort((a, b) => b.ts - a.ts);
}
// Wat er hierna komt, met hoe ver je bent. Dichtstbijzijnde eerst.
export function nextMilestones(S) {
  const nx = (l, v, kind) => { const n = l.find((x) => x > v); return n ? { kind, n, cur: v, pct: v / n } : null; }, t = TIERS.find((x) => x.from > S.level);
  return [nx(TOTALS, S.total, 'total'), nx(SETS, S.bestSet, 'set'), nx(DAYS, S.activeDays, 'days'), nx(STREAKS, S.streak, 'streak'), t && { kind: 'tier', n: t.from, cur: S.level, pct: S.level / t.from }].filter(Boolean).sort((a, b) => b.pct - a.pct);
}
