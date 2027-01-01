// Het openbare kaartje van een speler: precies wat anderen mogen zien, en niets meer.
import { dayKey, weekStart, monthKey, addDays, tierOf, MAX_LEVEL } from './rules.js';
import { duelScore } from './duels.js';
import { levelFrame, fxOf } from './frames.js';
import { hasTitle, cardTitle, cleanPins } from './cosmetics.js';
import { backOf, wearOf, wearKey, showOf } from './outfit.js';

const pickEvents = new Set(['pr', 'record', 'level', 'ach', 'challenge', 'rank', 'event', 'season']);
// Een rankbanner hoort bij het seizoen erna en is te zien aan sb: de rank waarmee je het vorige seizoen afsloot.
export const themeIdOf = (p, S) => (p.look?.theme === 'rank' && S.banner ? 'rank' : backOf(p.look?.theme, S.level, S.ach, S.box).id);
// Achtergrond en kleding gaan als keuze mee op het kaartje. Of ze bij iemand horen rekent de lezer na, uit het level en de badges op hetzelfde kaartje (zie cleanCard).
const short = (x) => (typeof x === 'string' ? x.slice(0, 12) : ''), chosen = (p, S) => (p.look?.theme === 'rank' && !S.banner ? 'base' : short(p.look?.theme) || 'base');
export const frameOf = (p, level) => levelFrame(p.look, level);
export const effectOf = (p, S) => fxOf(p.look?.frame, S);
// duels: jouw stand per lopend of recent duel, altijd berekend uit gevalideerde trainingen.
export function makeCard(p, S, now = Date.now(), duels = [], workouts = []) {
  const pv = p.privacy || {}, base = { v: 2, name: p.name, av: p.av, cc: p.cc || '', at: now, fr: frameOf(p, S.level), ...(['friends', 'none'].includes(pv.requests) && { rq: pv.requests }) };
  const du = {}; for (const d of duels.filter((x) => x.reply === 'yes').sort((a, b) => b.ts - a.ts).slice(0, 40)) { const q = duelScore(d, workouts, (w) => !!S.verdict[w.id]?.compete); du[d.id] = q.t ? [q.n, q.t] : [q.n]; }
  if (Object.keys(du).length) base.du = du;
  if (pv.public === false) return { ...base, priv: true };
  const days = {}, from = addDays(S.today, -31); for (const [d, n] of Object.entries(S.comp.days)) if (d >= from) days[d] = n;
  const c = { ...base, xp: S.xp, lv: S.level, rk: S.rank, rp: S.rp, rm: monthKey(S.today), th: chosen(p, S), ...(p.look?.wear && { wr: ['kit', 'head', 'aura'].map((k) => short(p.look.wear[k])) }), ...(S.banner && { sb: S.banner.rank }), ...(Object.keys(S.box || {}).length && { bx: Object.keys(S.box) }), ...(S.medals.length && { md: S.medals.slice(-24).map((m) => [m.month, m.rank, ...(m.stars ? [m.stars] : [])]) }), all: S.comp.all, mo: [monthKey(S.today), S.comp.month], wk: [weekStart(S.today), S.comp.week], dy: [S.today, S.comp.day], days };
  if (effectOf(p, S)) c.fx = p.look.frame; // alleen de soort: de trap volgt bij de lezer uit je eigen cijfers
  if (showOf(p.look?.show, S.box)) c.sh = p.look.show;
  if (p.look?.accent) c.ac = 1; if (hasTitle(p.look?.title, S)) c.tt = p.look.title; const pins = cleanPins(p.look?.pins, (k) => !!S.ach[k]); if (pins.length) c.pn = pins;
  if (pv.board === false) c.noboard = true;
  if (pv.stats !== false) Object.assign(c, { total: S.total, best: S.bestSet, min: S.best60, wb: S.bestWeek, streak: S.streak, streakBest: S.streakBest, trained: S.activeDays, ach: Object.keys(S.ach) });
  if (pv.feed !== false) c.ev = S.events.filter((e) => pickEvents.has(e.type) && !(e.type === 'challenge' && e.span === 'day') && !(e.type === 'record' && ['set', 'minute'].includes(e.kind)) && e.ts > now - 21 * 864e5).slice(-20).map((e) => ({ k: e.key, t: e.type, ts: e.ts, ...(e.n && { n: e.n }), ...(e.level && { l: e.level }), ...(e.rank != null && { r: e.rank }), ...(e.id && { id: e.id }), ...(e.title && { ti: e.title }), ...(e.name && { nm: e.name }), ...(e.kind && { kd: e.kind }), ...(e.month && { m: e.month }) }));
  return c;
}

// Kaartjes van anderen zijn onbetrouwbare invoer: alles wordt gecontroleerd en begrensd.
const n = (x, max = 1e9) => (Number.isFinite(x) && x > 0 ? Math.min(max, Math.floor(x)) : 0);
const s = (x, l = 24) => (typeof x === 'string' ? x.slice(0, l) : '');
const cleanAvatar = (a) => (a && typeof a === 'object' ? { c: n(a.c, 11), i: s(a.i, 24), img: typeof a.img === 'string' && a.img.length < 20000 && /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(a.img) ? a.img : '' } : { c: 0, i: '', img: '' });
export function cleanCard(id, d, now = Date.now()) {
  if (!d || typeof d !== 'object' || !s(d.name)) return null;
  const c = { id, name: s(d.name, 20), av: cleanAvatar(d.av), cc: /^[A-Z]{2}$/.test(d.cc) ? d.cc : '', priv: !!d.priv, noboard: !!d.noboard, at: n(d.at, now), xp: n(d.xp, 1e8), lv: Math.max(1, n(d.lv, MAX_LEVEL)), rk: n(d.rk, 9), rp: n(d.rp, 1e5), fr: 0, th: s(d.th, 12), du: {}, min: n(d.min, 200), wb: n(d.wb, 20000), all: n(d.all, 1e7), total: n(d.total, 1e7), best: n(d.best, 250), streak: n(d.streak, 1e5), streakBest: n(d.streakBest, 1e5), trained: n(d.trained, 1e5), stats: d.total != null, days: {}, ach: [], ev: [] };
  c.fr = Math.min(tierOf(c.lv), n(d.fr, 11)); c.sb = Number.isInteger(d.sb) && d.sb >= 3 && d.sb <= 9 && d.rm === monthKey(dayKey(now)) ? d.sb : null; c.md = Array.isArray(d.md) ? d.md.slice(-24).filter((m) => Array.isArray(m) && /^\d{4}-\d\d$/.test(m[0])).map((m) => ({ month: m[0], rank: n(m[1], 9), ...(m[2] > 0 && { stars: n(m[2], 3) }) })) : []; // nooit een rand of thema dat bij een hoger level hoort
  const box = Object.fromEntries((Array.isArray(d.bx) ? d.bx.slice(0, 240) : []).filter((k) => typeof k === 'string' && k.length < 20).map((k) => [k, 1])); c.sh = showOf(d.sh, box);
  c.fx = fxOf(d.fx, { box, streak: c.streak, rank: c.rk, total: c.total, level: c.lv, ach: Object.fromEntries((Array.isArray(d.ach) ? d.ach : []).filter((k) => typeof k === 'string' && k.length < 12).map((k) => [k, 1])) }); // wie zijn cijfers afschermt, verraadt ze ook niet met zijn rand
  if (d.du && typeof d.du === 'object') for (const [k, v] of Object.entries(d.du).slice(0, 40)) if (Array.isArray(v)) c.du[k.slice(0, 40)] = { n: n(v[0], 1e6), t: n(v[1], now + 6e5) };
  const today = dayKey(now), at = (p, key) => (Array.isArray(p) && p[0] === key ? n(p[1], 1e6) : 0);
  c.day = at(d.dy, today); c.week = at(d.wk, weekStart(today)); c.month = at(d.mo, monthKey(today)); if (d.rm !== monthKey(today)) c.rp = Math.round(c.rp * 0.25); // seizoen voorbij, nog niet teruggekomen
  if (d.days && typeof d.days === 'object') for (const [k, v] of Object.entries(d.days).slice(0, 40)) if (/^\d{4}-\d\d-\d\d$/.test(k)) c.days[k] = n(v, 2500);
  if (Array.isArray(d.ach)) c.ach = d.ach.slice(0, 240).filter((x) => typeof x === 'string');
  const has = Object.fromEntries(c.ach.map((k) => [k, 1])); c.th = c.th === 'rank' && c.sb != null ? 'rank' : backOf(c.th, c.lv, has, box).id; c.wr = wearKey(wearOf(Array.isArray(d.wr) ? { kit: d.wr[0], head: d.wr[1], aura: d.wr[2] } : null, c.lv, has, box));
  c.ac = !!d.ac; c.rq = ['friends', 'none'].includes(d.rq) ? d.rq : ''; c.tt = cardTitle(d.tt, { ...c, box }); c.pn = cleanPins(d.pn, (k) => c.ach.includes(k));
  if (Array.isArray(d.ev)) c.ev = d.ev.slice(-20).filter((e) => e && typeof e.k === 'string' && e.k.length < 90 && Number.isFinite(e.ts) && e.ts <= now + 6e5).map((e) => ({ key: `${id}|${e.k}`, by: id, type: s(e.t, 12), ts: e.ts, n: n(e.n, 1e5), level: n(e.l, MAX_LEVEL), rank: n(e.r, 9), ach: s(e.id, 20), title: Array.isArray(e.ti) ? e.ti.slice(0, 2).map((x) => s(x, 90)) : null, name: s(e.nm, 60), kind: s(e.kd, 10), month: s(e.m, 7) }));
  return c;
}
