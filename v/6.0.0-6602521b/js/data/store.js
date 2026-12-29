// Lokale opslag: alles wat de app weet, staat hier en op dit toestel. Schermen lezen alleen hieruit.
// Dit bestand weet niets van een server. Wie iets met een server wil doen, haakt aan via 'hooks' (zie ../online/link.js). Zonder server verandert er dus niets.
import { kv } from './idb.js';
import { wipeTapes, dropTape } from './tapes.js';
import { compute } from '../engine/compute.js';
import { targetState } from '../engine/targets.js';
import { fxOf } from '../engine/frames.js';
import { cleanWorkouts, cleanProfile } from '../engine/clean.js';
import { dayKey, addDays, goalsAt } from '../engine/rules.js';
import { burned, kgOn, addKg, validKg } from '../engine/energy.js';

const DEFAULT_SET = { lang: 'nl', theme: 'dark', sound: true, voice: true, vibrate: true, facing: 'user', mirror: true, skeleton: true, saver: false, sounds: 'full', haptics: 'strong', notif: { goal: true, streak: true, ach: true, level: true, duel: true, rank: true, daily: true, plan: true, week: true, back: true }, perDay: 2, remind: '19:00', motion: true, unit: 'kg', intro: true, beat: true, text: 'n', tape: true };
const listeners = new Set(); let raf = 0;
export const store = {
  body: { log: [], asked: false }, ready: false, uid: null, dev: null, profile: null, workouts: [], synced: {}, sig: '', contest: null, S: null, cards: [], social: { edges: [], likes: [], comments: [], duels: [] },
  adapter: null, status: 'local', // local | syncing | synced | offline
  on(f) { listeners.add(f); return () => listeners.delete(f); },
};
// Wat in hetzelfde beeldje gebeurt gaat in één keer naar het scherm. Deze drie doen meer dan alleen opnieuw tekenen, dus die mogen daarbij niet wegvallen.
const MORE = ['boot', 'naam', 'cards'], whys = new Set();
export const emit = (why) => { store.why = why; whys.add(why); if (!raf) raf = requestAnimationFrame(() => { raf = 0; const more = MORE.filter((w) => whys.has(w)), l = more.length ? more : [store.why]; whys.clear(); for (const w of l) { store.why = w; listeners.forEach((f) => f(w)); } }); };
// Hier haakt de online laag aan. profile: er is iets aan je profiel gewijzigd. workouts: er kwam een training bij.
export const hooks = { profile: null, workouts: null };
const id = () => crypto.randomUUID?.() || Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, '0')).join('');
export const newId = id;
export const key = () => 'user:' + (store.uid || 'local');
// Twee records per gebruiker: alles samen, en (':p') een losse, nieuwere versie van alleen het profiel. Een schakelaar omzetten schrijft zo niet je hele geschiedenis opnieuw weg.
// sig: het kenmerk van de server bij deze trainingen. Staat bewust in hetzelfde record: zijn de trainingen weg, dan is het kenmerk dat ook en komt alles opnieuw binnen.
export const record = () => ({ profile: store.profile, workouts: store.workouts, synced: store.synced, sig: store.sig });
let owed = false, retry = 0; // owed: de laatste keer dat alles bewaard moest worden is dat niet gelukt
export async function persist(all = true) {
  all ||= owed; const k = key(), ok = await kv.put(all ? { [k]: record(), [k + ':p']: undefined } : { [k + ':p']: store.profile });
  if (all) owed = !ok; if (ok) mark(1); if (store.unsaved !== owed) { store.unsaved = owed; emit('storage'); }
  if (owed && kv.state === 'ok') { clearTimeout(retry); retry = setTimeout(() => persist(), 15000); } return ok;
}
// Onthoudt buiten de database dat hier ooit een profiel stond. Kan de database niet gelezen worden, dan weten we dat dit een storing is en geen nieuwe gebruiker.
const mark = (on) => { try { localStorage.setItem('repup-user', String(on)); } catch { /* */ } };
export const known = () => { try { return localStorage.getItem('repup-user') === '1'; } catch { return false; } };
class StorageError extends Error { name = 'StorageError'; }
export async function load(k) {
  const [a, b] = await Promise.all([kv.read(k), kv.read(k + ':p')]); if (!a.ok || !b.ok) throw new StorageError('lezen mislukt');
  const d = a.v && typeof a.v === 'object' ? a.v : {}, q = cleanWorkouts(d.workouts), old = cleanProfile(d.profile), neu = cleanProfile(b.v); if (q.bad.length) aside(q.bad);
  return { profile: neu && (neu.u || 0) >= (old?.u || 0) ? neu : old, workouts: q.ok, synced: d.synced && typeof d.synced === 'object' ? d.synced : {}, sig: typeof d.sig === 'string' && !q.bad.length ? d.sig : '' };
}
// Onleesbare trainingen gooien we niet weg: ze gaan opzij en zitten in je reservekopie.
async function aside(bad) { console.warn('DOWNRISE', bad.length, 'onleesbare trainingen opzij gezet'); store.aside = [...((await kv.get('apart')) || []), ...bad].slice(-200); await kv.set('apart', store.aside); }
export const set = () => ({ ...DEFAULT_SET, ...(store.profile?.set || {}), notif: { ...DEFAULT_SET.notif, ...(store.profile?.set?.notif || {}) } });
export const live = () => store.workouts.filter((w) => !store.profile?.del?.[w.id]);

export function recompute() {
  store.S = compute(live(), store.profile || {}, dayKey(Date.now())); keepGoals(); return store.S;
}
// Doelen van vandaag, deze week, deze maand en lopende evenementen worden bewaard zodra ze gelden. Verwijder je daarna een training of verander je je dagdoel, dan blijft je opdracht hetzelfde.
function keepGoals() {
  const p = store.profile, now = store.S.keep || {}; if (!p) return; const old = p.kept || {}; if (Object.keys(now).every((k) => old[k])) return;
  const day = 'd:' + addDays(store.S.today, -40), week = 'w:' + addDays(store.S.today, -130), stay = Object.entries(old).filter(([k]) => (k[0] === 'd' ? k >= day : k[0] === 'w' ? k >= week : true)).slice(-160);
  store.profile = { ...p, kept: { ...now, ...Object.fromEntries(stay) }, at: { ...(p.at || {}), kept: Date.now() } }; if (store.ready) persist(false);
}

// ---- De klok van je telefoon ----
// Zonder server is de telefoonklok de enige klok. Wie hem verzet om dagen over te slaan of in te halen, krijgt dat terug: zo'n training telt half voor XP, niet voor je rank en niet voor je streak.
const SLACK = 10 * 6e4;
function clockCheck(now = Date.now()) {
  let hit = false; store.workouts = store.workouts.map((w) => (!w.clk && !w.imp && w.start > now + SLACK ? ((hit = true), { ...w, clk: 1 }) : w));     // gemaakt in de toekomst: toen stond de klok voor
  if (hit || !(store.seen > now + SLACK)) { store.seen = now; kv.set('klok', now); } return hit;
}
// Liep de klok bij deze training terug ten opzichte van wat we eerder zagen?
const wentBack = (w, seen) => { const last = store.workouts.reduce((a, x) => (x.clk || x.imp ? a : Math.max(a, x.end)), 0); return !w.imp && w.src !== 'video' && (w.start < last - SLACK || w.start < (seen || 0) - SLACK); };

export async function boot() {
  store.dev = await kv.get('dev'); if (!store.dev) { store.dev = id().slice(0, 8); await kv.set('dev', store.dev); } // willekeurig nummer van deze installatie; zegt niets over jou of je telefoon
  const u = await kv.read('uid'); if (!u.ok) throw new StorageError('lezen mislukt'); store.uid = u.v || null;
  Object.assign(store, await load(key())); store.unsaved = owed = kv.state !== 'ok'; store.aside = await kv.get('apart'); store.body = cleanBody(await kv.get('lichaam')); if (store.profile && !owed) mark(1);
  store.seen = (await kv.get('klok')) || 0; const clk = clockCheck(); recompute(); store.ready = !!store.profile; if (clk && !owed) persist(); emit('boot');
}
export const union = (a, b) => { const m = new Map(a.map((w) => [w.id, w])); for (const w of b) if (!m.has(w.id)) m.set(w.id, w); return [...m.values()].sort((x, y) => x.start - y.start); };

const inputs = (p) => [p?.goals, p?.joined, p?.del, p?.ext?.friends | 0, p?.ext?.duelsWon | 0, !!p?.set?.calib, p?.box, p?.ext?.weekWins | 0, p?.ext?.levelWins | 0];
export function saveProfile(patch) {
  const p = store.profile || { created: Date.now(), goals: [], joined: [], custom: [], look: {}, privacy: { public: true, board: true, feed: true, stats: true }, set: {}, ext: {}, del: {}, prov: !store.adapter };
  const now = Date.now(), at = { ...(p.at || {}) }; for (const k of Object.keys(patch)) at[k] = now;
  const was = inputs(store.profile); store.profile = { ...p, ...patch, at, u: now }; // rekenen hoeft alleen als er iets veranderde waar XP en ranks van afhangen
  if (store.S?.today !== dayKey(now) || inputs(store.profile).some((x, i) => x !== was[i])) recompute(); persist(false); emit('profile');
  hooks.profile?.();
}
export const saveSet = (patch) => saveProfile({ set: { ...store.profile?.set, ...patch } });
// Een nieuw doel gaat vandaag in, behalve als je het dagdoel al hebt gehaald: dan vanaf morgen.
export function saveGoals(patch) {
  const today = dayKey(Date.now()), from = store.S?.now?.goalMet && patch.daily != null ? addDays(today, 1) : today, list = store.profile?.goals || [];
  const next = { ...goalsAt(list, from), ...patch, from };
  saveProfile({ goals: [...list.filter((g) => g.from < from), next] }); return from;
}

// Bewaart een training en geeft terug wat er daardoor is vrijgespeeld.
// Wat deze training losmaakte naast XP: een eigen doel gehaald, of een rand die groeit.
const goalsDone = () => new Set((store.profile.targets || []).filter((t) => targetState(t, store.S).done).map((t) => t.id)), grown = () => Object.fromEntries(['streak', 'rank', 'total', 'pure', 'days', 'forge', 'ult'].map((k) => [k, +fxOf(k, store.S).split(':')[1] || 0]));
export function addWorkout(w, { resumed = false } = {}) {
  const tg = goalsDone(), fx = grown();
  const refs = new Set(store.S.ledger.map((x) => x.ref)), before = new Set(store.S.events.map((e) => e.key)), old = { xp: store.S.xp, level: store.S.level, rank: store.S.rank, rp: store.S.rp, streak: store.S.streak, pot: store.S.pot };
  if (!store.workouts.some((x) => x.id === w.id)) { const seen = store.seen, ahead = clockCheck(), clk = !resumed && wentBack(w, ahead ? 0 : seen); store.workouts = union(store.workouts, [{ ...w, dev: store.dev, ...(clk && { clk: 1 }) }]); if (clk) store.seen = Date.now(); }
  recompute(); const saved = persist(); emit('workouts'); hooks.workouts?.();
  // De bon van deze training: precies welke boekingen erbij kwamen. Opgeteld is dat altijd het verschil in XP.
  const xp = {}; for (const x of store.S.ledger) if (!refs.has(x.ref)) xp[x.by] = (xp[x.by] || 0) + x.n;
  const now = grown(), more = [...(store.profile.targets || []).filter((t) => !tg.has(t.id) && goalsDone().has(t.id)).map((t) => ({ type: 'target', kind: t.kind, n: t.n })), ...Object.keys(now).filter((k) => now[k] > fx[k] && (k !== 'rank' || !fx.rank)).map((k) => ({ type: 'frame', id: k, first: !fx[k], fx: fxOf(k, store.S) }))];
  return { saved, old, xp, pot: store.S.pot, events: [...store.S.events.filter((e) => !before.has(e.key)), ...more], verdict: store.S.verdict[w.id] };
}
// Je gewicht staat alleen op dit toestel. Het zit bewust niet in je profiel, want dat gaat bij een account mee naar de server.
const cleanBody = (b) => ({ log: Array.isArray(b?.log) ? b.log.filter((x) => typeof x?.day === 'string' && validKg(x.kg)) : [], asked: !!b?.asked });
export const setBody = (b) => saveBody({ ...cleanBody(b), asked: true });
const saveBody = (b) => { store.body = b; emit('body'); return kv.set('lichaam', b); };
export const saveKg = (kg) => saveBody({ log: kg == null ? [] : addKg(store.body.log, dayKey(Date.now()), kg), asked: true });
export const skipKg = () => saveBody({ ...store.body, asked: true });
export const kcalOf = (w) => burned(w, store.body.log);
export const myKg = () => kgOn(store.body.log, '9999-12-31');
export const removeWorkout = (wid) => { saveProfile({ del: { ...store.profile.del, [wid]: 1 } }); dropTape(wid); };
export const saveLive = (w) => kv.set('live', w); export const getLive = () => kv.get('live'); export const clearLive = () => kv.del('live');

export function clearLocal() {
  clearTimeout(retry); owed = store.unsaved = false; mark(0); wipeTapes(); store.aside = null; store.body = cleanBody(null); kv.del(key(), key() + ':p', 'live', 'notes', 'guest', 'apart', 'lichaam', 'bestand', 'klok', 'tour'); store.seen = 0;
  store.profile = null; store.workouts = []; store.synced = {}; store.sig = ''; store.contest = null; recompute();
}
