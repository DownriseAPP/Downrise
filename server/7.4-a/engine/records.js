// Je records, met hun hele geschiedenis. Uitgerekend uit je trainingen, dus er valt niets dubbel te bewaren en niets te vervalsen: hetzelfde record op dezelfde dag of in dezelfde week staat er één keer.
// Per soort een rij van oud naar nieuw: {n, day, id, was}. was is het record ervoor, en ontbreekt bij je allereerste.
import { addDays, dayNum, weekStart } from './rules.js';
import { avgScore } from './compute.js';
import { windowBest } from './duels.js';
import { techOf } from './form.js';
import { bestOf } from './row.js';

export const KINDS = ['set', 'minute', 'session', 'day', 'week', 'tech', 'streak', 'challenge', 'growth'];
const TECH_MIN = 10, GROWTH_MIN = 10; // techniek telt vanaf tien push-ups in een training, groei vanaf een record van tien. Van 2 naar 4 is ook een verdubbeling, maar zegt weinig.
let memo = [null, null];
export function records(S, list) {
  if (memo[0] === S) return memo[1]; const R = Object.fromEntries(KINDS.map((k) => [k, []])), days = {}, weeks = {};
  // step: zoveel moet het minstens beter zijn. slot: binnen dezelfde dag of week schuift het record op in plaats van dat er een bij komt.
  const put = (k, n, day, id, { step = 1, slot = day, ...x } = {}) => { const l = R[k], o = l.at(-1); if (!(n > 0) || (o && n < o.n + step)) return; if (o && o.slot === slot) { Object.assign(o, { n, day, id, ...x }); return; } l.push({ n, day, id, slot, ...(o && { was: o.n, wasDay: o.day, wasId: o.id }), ...x }); };
  for (const w of list.slice().sort((a, b) => a.start - b.start)) {
    const v = S.verdict[w.id]; if (!v || v.void || v.hold || !(w.reps > 0)) continue; const d = w.day, wk = weekStart(d); days[d] = (days[d] || 0) + w.reps; weeks[wk] = (weeks[wk] || 0) + w.reps;
    put('set', bestOf(w), d, w.id); put('minute', windowBest(w.r, 600), d, w.id); put('session', w.reps, d, w.id); put('day', days[d], d, w.id); put('week', weeks[wk], d, w.id, { slot: wk });
    // Je beste techniek telt alleen als de camera je goed zag. Een geschat cijfer is geen record.
    if (w.reps >= TECH_MIN) { const q = techOf(w); if (!q.few) put('tech', Math.round(avgScore(w)), d, w.id); }
  }
  for (const r of S.runs || []) put('streak', r.n, r.day, null); if (S.streak > 1) put('streak', S.streak, S.lastActive || S.today, null, { live: true });
  for (const c of S.chLog.filter((x) => !x.missed && x.d != null).sort((a, b) => a.ts - b.ts)) put('challenge', c.d + 1, dayOf(c.ts), null, { title: c.title, slot: c.id });
  for (const r of R.set) if (r.was >= GROWTH_MIN) put('growth', Math.round((r.n / r.was - 1) * 100), r.day, r.id, { from: r.was, to: r.n });
  memo = [S, R]; return R;
}
const dayOf = (ts) => { const d = new Date(ts); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
export const topOf = (R, k) => R[k].at(-1) || null;

// Wat kun je bijna verbeteren? Alleen wat echt dichtbij is, met wat er nog ontbreekt. Records van de laatste dagen tellen niet als kans: die heb je net neergezet.
// go: de training waarmee je het probeert. now: hoe ver je er nu mee bent.
export function almost(S, list, R = records(S, list)) {
  const T = S.today, out = [], near = list.filter((w) => w.day > addDays(T, -14) && w.reps && S.verdict[w.id] && !S.verdict[w.id].void && !S.verdict[w.id].hold), max = (f) => near.reduce((a, w) => Math.max(a, f(w)), 0), fresh = (r, n) => dayNum(T) - dayNum(r.day) < n;
  const add = (k, now, from, wait, go, live = false) => { const r = topOf(R, k); if (!r || !(now > 0) || fresh(r, wait) || now > r.n || now < r.n * from) return; out.push({ kind: k, now, best: r.n, left: r.n + 1 - now, pct: Math.min(1, now / (r.n + 1)), go, live }); };
  if (S.sessions < 3) return [];
  add('set', max(bestOf), 0.8, 3, 'mode:record'); add('minute', max((w) => windowBest(w.r, 600)), 0.8, 3, 'go60'); add('session', max((w) => w.reps), 0.8, 3, 'go:free');
  add('day', S.now.reps, 0.5, 1, 'go:free', true); add('week', S.now.week, 0.55, 1, 'go:free', true); add('streak', S.streak, 0.6, 1, '', true);
  add('tech', max((w) => (w.reps >= TECH_MIN && !techOf(w).few ? Math.round(avgScore(w)) : 0)), 0.94, 3, 'go:free');
  return out.sort((a, b) => b.live - a.live || b.pct - a.pct).slice(0, 4);
}
// Twee prestaties van dezelfde soort naast elkaar: wat werd er beter, en hoeveel dagen zat ertussen?
export const between = (a, b) => ({ diff: b.n - a.n, pct: a.n ? Math.round((b.n / a.n - 1) * 100) : 0, days: dayNum(b.day) - dayNum(a.day) });
