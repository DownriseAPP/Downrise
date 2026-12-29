// Controleert opgeslagen gegevens voordat de rekenkern ze ziet. Eén kapotte regel mag nooit de hele app tegenhouden.
// Wat klopt blijft precies hetzelfde object, dus aan goede gegevens verandert niets. Kapotte trainingen komen apart terug, zodat de app ze kan bewaren.
import { TARGETS } from './targets.js';
import { PLANS } from './planner.js';
const isObj = (x) => !!x && typeof x === 'object' && !Array.isArray(x), obj = (x) => (isObj(x) ? x : {}), DAY = /^\d{4}-\d\d-\d\d$/, isDay = (x) => typeof x === 'string' && DAY.test(x), fin = Number.isFinite;
const every = (a, f) => { for (let i = 0; i < a.length; i++) if (!f(a[i])) return false; return true; };
const row = (x) => Array.isArray(x) && fin(x[0]) && fin(x[1]) && fin(x[4]);

// Een dag die niet bij de starttijd past, of van vóór deze app, komt van een verkeerd lopende klok of een kapot bestand. De rekenkern zou dan duizenden lege dagen doorlopen.
const FIRST = '2020-01-01', fits = (w) => w.day >= FIRST && Math.abs(Date.parse(w.day) - w.start) < 3 * 864e5;
function cleanWorkout(w) {
  if (!isObj(w) || typeof w.id !== 'string' || !w.id || !isDay(w.day) || !fin(w.start) || !fin(w.end) || !fits(w)) return null;
  const r = Array.isArray(w.r) && every(w.r, row), sets = w.sets == null || (Array.isArray(w.sets) && every(w.sets, fin)), cfg = w.cfg == null || isObj(w.cfg), sv = w.sv == null || Array.isArray(w.sv), mode = typeof w.mode === 'string'; if (r && sets && cfg && sv && mode) return w;
  return { ...w, r: r ? w.r : Array.isArray(w.r) ? w.r.filter(row) : [], sets: sets ? w.sets : [], cfg: cfg ? w.cfg : {}, sv: sv ? w.sv : undefined, mode: mode ? w.mode : 'free' };
}
export function cleanWorkouts(list) {
  const ok = [], bad = []; if (!Array.isArray(list)) return { ok, bad: list == null || (isObj(list) && !Object.keys(list).length) ? [] : [list] };
  for (const w of list) { const c = cleanWorkout(w); if (c) ok.push(c); if (c !== w && w != null) bad.push(w); } return { ok, bad };
}

// Per onderdeel van het profiel: klopt de vorm? Zo niet, dan de veilige waarde. Alleen onderdelen die echt kapot zijn worden vervangen.
const list = (good) => (v) => (Array.isArray(v) ? (every(v, good) ? v : v.filter(good)) : []), map = (v) => (isObj(v) ? v : {}), text = (d) => (v) => (typeof v === 'string' ? v : d);
const days = (l) => Array.isArray(l) && l.length > 0 && every(l, (d) => Number.isInteger(d) && d >= 0 && d < 7);
const SHAPE = {
  goals: list((g) => isObj(g) && isDay(g.from) && ['daily', 'weekly', 'monthly', 'min'].every((k) => g[k] == null || (fin(g[k]) && g[k] > 0)) && (g.rest == null || (Array.isArray(g.rest) && every(g.rest, fin)))),
  joined: list((j) => isObj(j) && typeof j.id === 'string' && isDay(j.start)),
  custom: list((t) => isObj(t) && typeof t.id === 'string' && Array.isArray(t.sets) && every(t.sets, (x) => isObj(x) && fin(x.n))),
  targets: list((t) => isObj(t) && typeof t.id === 'string' && !!TARGETS[t.kind] && fin(t.n) && isDay(t.from) && isDay(t.until)),
  plan: (p) => { if (!isObj(p) || !(PLANS.some((q) => q.id === p.id) || (p.id === 'own' && fin(p.to) && p.to > 0)) || !isDay(p.start) || !days(p.days) || !fin(p.max)) return null; const ok = p.sched == null || (Array.isArray(p.sched) && every(p.sched, (s) => isObj(s) && isDay(s.from) && days(s.days))); return ok ? p : { ...p, sched: [] }; },
  look: map, ext: map, privacy: map, av: map, del: map, at: map, customGone: map, set: map, box: (v) => { if (!isObj(v)) return {}; const e = Object.entries(v), ok = ([k, x]) => k.length < 60 && typeof x === 'string' && x.length < 24; return e.every(ok) ? v : Object.fromEntries(e.filter(ok)); }, kept: (v) => { if (!isObj(v)) return {}; const e = Object.entries(v), ok = ([k, l]) => /^[dwme]:\d{4}-\d\d/.test(k) && Array.isArray(l) && l.length > 0 && every(l, Array.isArray); return e.every(ok) ? v : Object.fromEntries(e.filter(ok)); }, name: text('Speler'), cc: text(''),
};
const TIME = /^([01]\d|2[0-3]):[0-5]\d$/, SETS = { lang: (v) => v === 'nl' || v === 'en', theme: (v) => ['dark', 'light', 'auto'].includes(v), unit: (v) => v === 'kg' || v === 'lb', remind: (v) => typeof v === 'string' && TIME.test(v), notif: isObj, facing: (v) => v === 'user' || v === 'environment', calib: (v) => v === null || (isObj(v) && every(Object.values(v), isObj)) };
export function cleanProfile(p) {
  if (!isObj(p)) return null; let out = p; const put = (k, v) => { if (out === p) out = { ...p }; out[k] = v; };
  for (const [k, f] of Object.entries(SHAPE)) if (k in p && p[k] !== undefined) { const v = f(p[k]); if (v !== p[k]) put(k, v); }
  const s = obj(out.set), wrong = Object.keys(s).filter((k) => SETS[k] && s[k] !== undefined && !SETS[k](s[k])); if (wrong.length) { const n = { ...s }; for (const k of wrong) delete n[k]; put('set', n); }
  if (out.ext && out.ext.blocked != null && !isObj(out.ext.blocked)) put('ext', { ...out.ext, blocked: {} }); return out;
}
