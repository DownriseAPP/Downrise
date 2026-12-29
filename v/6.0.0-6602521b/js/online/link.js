// De online laag: verbinden, synchroniseren, ranglijst, vrienden en duels. Alleen dit bestand praat met een server, via een 'adapter'.
// Een nieuwe server toevoegen is één bestand schrijven met de functies uit docs/ARCHITECTUUR.md, en het hieronder in connect() kiezen.
// Zonder server blijft store.adapter leeg. Alles in de app werkt dan gewoon, alleen zonder andere spelers.
import { kv } from '../data/idb.js';
import { store, emit, hooks, key, record, load, persist, union, live, saveProfile, recompute, clearLocal } from '../data/store.js';
import { alike, mergeProfile } from '../engine/merge.js';
import { dropCopies } from '../data/backup.js';
import { checkConfig, readUpdate } from './server.js';
import { BRAND } from '../brand.js';
import { claudeAdapter } from './claude.js';
import { dayKey, addDays, weekStart } from '../engine/rules.js';
import { hasTitle, cleanPins } from '../engine/cosmetics.js';
import { makeCard, frameOf, effectOf, themeIdOf } from '../engine/card.js';
import { wearOf, wearKey } from '../engine/outfit.js';
import { cleanWorkouts, cleanProfile } from '../engine/clean.js';
import { duelScore, duelState } from '../engine/duels.js';

// Verbinden bij het opstarten. Kent dit toestel nog geen profiel, dan wachten we kort op de server, zodat een bestaand account niet opnieuw hoeft te beginnen.
export async function link() {
  const go = connect().catch(() => null); if (store.profile) return;
  await Promise.race([go.then((ok) => ok && firstProfile), new Promise((r) => setTimeout(r, 9000))]); store.ready = true; emit('boot');
}
// Is er iets online, of komt dat er? Zonder ingestelde server is het antwoord nee, en dan laat de app niets zien dat een server nodig heeft.
export const online = () => !!store.adapter || !!store.gate || !['none', undefined].includes(store.server);
let firstProfile = null;
async function connect() {
  let A = null;
  const cfg = globalThis.REPUP_CONFIG, conf = checkConfig(cfg); store.server = conf;
  if (conf === 'ok') {
    const m = await import('./supabase.js'); A = await m.supabaseAdapter(cfg); store.server = await A.check(); store.gate = A; if (store.server !== 'unreachable') heard(A);
    if (store.server === 'schema') { console.warn('Database nog niet ingericht'); emit('status'); return false; } // app werkt gewoon door op dit toestel
    if (A.unsure && store.uid && store.profile) A.stay(store.uid); // geen verbinding: nooit het inlogscherm voor iemand die al was ingelogd
    if (A.needsLogin) { if (await kv.get('guest')) { emit('status'); return false; } store.adapter = A; store.needsLogin = true; store.ready = true; emit('login'); return false; }
  } else if (conf !== 'none') { console.warn('Serverinstelling: ' + conf); emit('status'); return false; }
  else A = await claudeAdapter();
  if (!A) return false;
  return attach(A);
}
// Is er een nieuwere versie van de app? Dat vragen we bij het openen, en als de app lang openstaat hooguit eens per zes uur opnieuw.
let asked = 0; export const later = { v: '', until: 0 };
function heard(A) { asked = Date.now(); const u = readUpdate(A.apk, BRAND.version, globalThis.REPUP_CONFIG?.supabaseUrl); if (JSON.stringify(u) === JSON.stringify(store.update || null)) return; store.update = u; kv.get('later').then((x) => { if (x?.v) Object.assign(later, x); }, () => {}).then(() => emit('update')); }
// Geeft de nieuwe versie, null als je bij bent, en undefined als de server niet antwoordt.
export async function lookForUpdate(now) {
  const A = store.gate; if (!A?.check) return undefined; if (!now && Date.now() - asked < 6 * 36e5) return store.update || null;
  if ((await A.check()) === 'unreachable') return undefined; heard(A); return store.update || null;
}
export const notNow = () => { Object.assign(later, { v: store.update?.v || '', until: Date.now() + 2 * 864e5 }); emit('update'); return kv.set('later', { ...later }); };
// Eerst zonder account proberen. Inloggen kan later alsnog; wat je hebt gedaan gaat dan mee.
export async function asGuest() { await kv.set('guest', 1); store.adapter = null; store.needsLogin = false; store.ready = true; emit('boot'); }
export async function toLogin() { if (!store.gate) return; await kv.del('guest'); store.adapter = store.gate; store.needsLogin = true; emit('login'); }
export async function attach(A) {
  store.adapter = A; store.needsLogin = false; store.status = 'syncing';
  if (store.uid !== A.uid) {
    // Eerst lezen, dan alles in één keer omzetten. Valt de app precies hier uit, dan staat óf de oude óf de nieuwe stand er, nooit niets.
    const anon = !store.uid && store.profile ? { p: store.profile, w: store.workouts } : null, d = await load('user:' + A.uid);
    store.uid = A.uid; Object.assign(store, d); if (anon) { store.profile ||= anon.p; store.workouts = union(store.workouts, anon.w); }
    await kv.put({ uid: A.uid, [key()]: record(), [key() + ':p']: undefined, ...(anon && { 'user:local': undefined, 'user:local:p': undefined }) });
  }
  let done; firstProfile = new Promise((r) => { done = r; });
  let gotP = false, gotW = false; const flush = () => { if (gotP && gotW) sync(true); };
  A.subscribe({
    known: () => ({ sig: store.sig, n: Object.keys(store.synced).length }),
    // De server heeft je uitgelogd. Je gegevens blijven gewoon op dit toestel staan.
    onOut() { store.needsLogin = true; store.status = 'offline'; emit('login'); },
    onProfile(p, sure) {
      if (p && !p.gone) p = cleanProfile(p);
      if (p?.gone) { if (store.profile && (store.profile.created || 0) < p.gone) forget(); p = null; }
      // Twee toestellen die allebei iets wijzigden: per onderdeel wint de nieuwste, en lijsten worden samengevoegd.
      const mine = store.profile, next = p && mine && !mine.prov ? mergeProfile(mine, p) : p;
      if (next && !alike(next, mine)) { store.profile = next; persist(false); recompute(); emit('profile'); }
      if (sure) { if (store.profile?.prov) delete store.profile.prov; const push = store.profile && (!p || !alike(store.profile, p)), ok = () => { gotP = true; flush(); }; if (push) A.saveProfile(store.profile).then(ok, fail); else ok(); } // trainingen pas versturen als je profiel er staat
      if (sure || p) done(true);
    },
    onWorkouts(ws, sure, sig = '') {
      if (!ws) { gotW = true; return flush(); } // niets veranderd sinds de vorige keer
      const before = store.workouts.length, sent = Object.keys(store.synced).length; let judged = false; ws = cleanWorkouts(ws).ok; for (const w of ws) store.synced[w.id] = 1; const old = store.sig; store.sig = sig;
      // Het oordeel van de server (sv) nemen we over, zodat app en server altijd hetzelfde rekenen.
      const sv = new Map(ws.filter((w) => w.sv?.length).map((w) => [w.id, w.sv])); store.workouts = store.workouts.map((w) => (sv.has(w.id) && String(w.sv || '') !== String(sv.get(w.id)) ? ((judged = true), { ...w, sv: sv.get(w.id) }) : w));
      store.workouts = union(store.workouts, ws);
      if (judged || store.workouts.length !== before) { recompute(); emit('workouts'); persist(); } else if (Object.keys(store.synced).length !== sent || sig !== old) persist();
      if (sure) { gotW = true; flush(); }
    },
    onCards(c) { store.all = c; store.cards = c.filter((x) => !blocked(x.id)); duelsCheck(); emit('cards'); },
    onSocial(s) { store.social = s; duelsCheck(); emit('social'); },
    onError: fail,
  });
  emit('status'); return true;
}

// Je naam is al van iemand anders, of hij mag niet. Dan kan er niets opgeslagen worden tot je een andere kiest; de app vraagt daar meteen om.
export const badName = () => /^(23505|23514)$/.test(store.error || '');
function fail(e) { store.status = 'offline'; store.error = e?.code || String(e?.message || e || ''); emit('status'); if (badName()) emit('naam'); else retry(); }
// Ging het mis op de server, dan proberen we het vanzelf opnieuw: na 15 tellen, een halve minuut, een minuut en daarna om de vijf minuten. Niet als de app op de achtergrond staat.
let tries = 0, wait = 0;
function retry() {
  clearTimeout(wait); if (!store.adapter?.refresh) return; wait = setTimeout(async () => {
    if (!store.adapter?.refresh || store.needsLogin || store.status === 'synced' || badName()) { tries = 0; return; }
    if (!document.hidden && navigator.onLine !== false) { tries++; await store.adapter.refresh(); await sync(); }
    if (store.status === 'synced') tries = 0; else retry();
  }, [15, 30, 60, 300][Math.min(tries, 3)] * 1000);
}

hooks.profile = () => { if (store.adapter && !store.needsLogin) store.adapter.saveProfile(store.profile).then(() => { if (badName()) store.error = ''; sync(); }, fail); };
hooks.workouts = () => { sync(); };
let syncing = null, again = false, lastCard = '', spoke = false;
// heard: de server heeft net geantwoord. Zonder antwoord en zonder iets te versturen weten we niet of hij er is, en dan zeggen we dat ook niet.
export function sync(heard) {
  if (!store.adapter || store.needsLogin || !store.profile || badName()) return Promise.resolve(false); if (heard === true) spoke = true;
  if (syncing) { again = true; return syncing; }
  return syncing = (async () => {
    const was = store.status; await null; // eerst moet 'syncing' gezet zijn. Is er niets te versturen, dan loopt dit anders in één keer door en blijft de vlag voor altijd staan
    try {
      store.status = 'syncing'; emit('status'); let sent = false;
      do {
        again = false;
        const fresh = store.workouts.filter((w) => !store.synced[w.id]);
        if (fresh.length) { await store.adapter.saveWorkouts(store.workouts, fresh, store.dev); for (const w of fresh) store.synced[w.id] = 1; sent = spoke = true; }
        const card = makeCard(store.profile, store.S, Date.now(), myDuels(), live()), sig = JSON.stringify({ ...card, at: 0 });
        if (sig !== lastCard) { await store.adapter.saveCard(card); spoke = true; if (store.adapter.server !== 'function') lastCard = sig; }
      } while (again);
      if (spoke || was !== 'offline' || !store.adapter.refresh) { store.status = 'synced'; store.error = ''; } else store.status = 'offline'; if (sent) await persist();
    } catch (e) { fail(e); } finally { syncing = null; spoke = false; }
    // Kwam er net op het laatste moment nog iets bij? Dan meteen nog een ronde, anders blijft die training liggen.
    if (again && store.status === 'synced') { again = false; return sync(); }
    emit('status'); return store.status === 'synced';
  })();
}
addEventListener('online', () => sync()); addEventListener('offline', () => { if (store.adapter) { store.status = 'offline'; emit('status'); } });
export const pending = () => store.workouts.filter((w) => !store.synced[w.id]).length;

// ---- Sociaal ----
export const card = (uid) => store.cards.find((c) => c.id === uid) || null;
export const blocked = (uid) => !!store.profile?.ext?.blocked?.[uid];
const ext = (patch) => saveProfile({ ext: { ...store.profile.ext, ...patch } });
const drop = (o, k) => { const n = { ...o }; delete n[k]; return n; };
// Verwijderen verbergt ook het verzoek dat van de andere kant blijft staan; opnieuw toevoegen maakt dat ongedaan.
export async function setFriend(uid, on) { const h = store.profile.ext?.hidden || {}; await act('friend', uid, on); ext({ hidden: on ? drop(h, uid) : { ...h, [uid]: 1 } }); }
export async function setBlock(uid, on, name = '') {
  const b = store.profile.ext?.blocked || {}; ext({ blocked: on ? { ...b, [uid]: name || '?' } : drop(b, uid) });
  store.cards = (store.all || store.cards).filter((x) => !blocked(x.id)); emit('cards');
  if (on) await act('friend', uid, false).catch(() => {}); await store.adapter?.block?.(uid, on);
}
export const friendState = (uid) => { if (blocked(uid)) return 'none'; const out = store.social.edges.some((e) => e.from === store.uid && e.to === uid), inn = store.social.edges.some((e) => e.from === uid && e.to === store.uid); return out && inn ? 'friend' : out ? 'sent' : inn ? 'asks' : 'none'; };
export const friends = () => store.cards.filter((c) => c.id !== store.uid && friendState(c.id) === 'friend');
export const requests = () => store.cards.filter((c) => c.id !== store.uid && friendState(c.id) === 'asks' && !store.profile?.ext?.hidden?.[c.id] && store.profile?.privacy?.requests !== 'none');
export const feed = () => [...friends(), card(store.uid)].filter((c) => c && !c.priv).flatMap((c) => c.ev).sort((a, b) => b.ts - a.ts).slice(0, 60);
export const act = async (name, ...a) => { if (!store.adapter?.[name]) throw new Error('offline'); return store.adapter[name](...a); };

const myDuels = () => store.social.duels.filter((d) => d.from === store.uid || d.to === store.uid);
function duelView(d) {
  const other = d.from === store.uid ? d.to : d.from, c = card(other), mine = duelScore(d, live(), (w) => !!store.S.verdict[w.id]?.compete);
  let theirs = c?.du?.[d.id]; if (!theirs) { let n = 0; if (c && d.reply === 'yes' && !d.at) for (const [k, v] of Object.entries(c.days)) if (k >= d.start && k <= d.end) n += v; theirs = { n, t: 0 }; }
  const q = duelState(d, mine, theirs, Date.now(), dayKey(Date.now()));
  return { ...d, other, me: mine.n, them: theirs.n, meAt: mine.t, themAt: theirs.t, ...q, done: q.met };
}
// Een meting sturen kan als je bent ingelogd en de server hem kan bewaren. Anders deel je hem als bestand.
export const canSend = () => !!store.adapter?.sendTape && store.adapter.schema >= 55 && store.status !== 'offline';
export const sendTape = (...a) => store.adapter.sendTape(...a);
export const duels = () => store.social.duels.filter((d) => (d.from === store.uid || d.to === store.uid) && !blocked(d.from) && !blocked(d.to)).map(duelView).sort((a, b) => b.ts - a.ts);
function duelsCheck() {
  if (!store.profile || !store.uid) return; const ext = store.profile.ext || {}, wonIds = { ...(ext.wonIds || {}) };
  for (const d of duels()) if (d.won && d.reply === 'yes') wonIds[d.id] = 1;
  const f = Math.max(ext.friends | 0, friends().length), w = Object.keys(wonIds).length;
  if (f !== (ext.friends | 0) || w !== (ext.duelsWon | 0)) saveProfile({ ext: { ...ext, friends: f, duelsWon: w, wonIds } });
}

// ---- Weekstrijd ----
// Elke maandag vanaf nul, tussen jou en je vrienden. De server telt; zonder zo'n server (in Claude) komt de stand uit de kaartjes van je vrienden.
export const CONTEST_FROM = '2026-12-28';
let asking = null;
export function contest(force) {
  if (!store.adapter || store.needsLogin || !store.profile) return Promise.resolve(null); const c = store.contest; if (!force && c && Date.now() - c.at < 20000 && c.from === weekStart(dayKey(Date.now()))) return Promise.resolve(c);
  return asking ||= (async () => { try { const q = store.adapter.contest ? cleanContest(await store.adapter.contest()) : fromCards(), had = JSON.stringify({ ...store.contest, at: 0 }); store.contest = { ...q, at: Date.now() }; const e = store.profile.ext || {}; if (q.won > (e.weekWins | 0) || q.lvWon > (e.levelWins | 0)) ext({ weekWins: Math.max(q.won, e.weekWins | 0), levelWins: Math.max(q.lvWon | 0, e.levelWins | 0) }); if (JSON.stringify({ ...store.contest, at: 0 }) !== had) emit('contest'); return store.contest; } catch { return store.contest || null; } finally { asking = null; } })();
}
const reps = (x) => Math.max(0, Math.min(1e5, Math.floor(+x || 0))), known = (id) => id === store.uid || !!card(id);
// Alleen spelers van wie we een kaartje hebben, en altijd jijzelf, ook als je deze week nog niets deed.
function cleanContest(q) {
  const from = weekStart(dayKey(Date.now())), rows = (l) => (Array.isArray(l) ? l : []).filter((r) => known(r?.id)).map((r) => ({ id: r.id, n: reps(r.n), days: Object.fromEntries(Object.entries(r.days || {}).map(([d, n]) => [d, reps(n)])) })), now = q.from === from ? rows(q.now) : []; if (!now.some((r) => r.id === store.uid)) now.push({ id: store.uid, n: 0, days: {} });
  for (const f of friends()) if (!f.priv && !f.noboard && !now.some((r) => r.id === f.id)) now.push({ id: f.id, n: 0, days: {} }); const tally = (o) => Object.fromEntries(Object.entries(o || {}).filter(([id]) => known(id)).map(([id, n]) => [id, reps(n)]));
  // base: je gewone week volgens de server. Een oudere server kent dat niet; dan is er alleen de gewone strijd.
  return { from, now, last: rows(q.last), winner: known(q.winner) ? q.winner : null, wins: tally(q.wins), won: reps(q.won), base: q.base ? tally(q.base) : null, lvWinner: known(q.lvWinner) ? q.lvWinner : null, lvWins: tally(q.lvWins), lvWon: reps(q.lvWon) };
}
function fromCards() {
  const from = weekStart(dayKey(Date.now())), prev = addDays(from, -7), all = [{ id: store.uid, days: store.S.comp.days }, ...friends().filter((f) => !f.priv && !f.noboard)], week = (a) => all.map((c) => { const days = Object.fromEntries(Object.entries(c.days).filter(([d]) => d >= a && d < addDays(a, 7))); return { id: c.id, n: Object.values(days).reduce((x, y) => x + y, 0), days }; }).sort((x, y) => y.n - x.n), last = prev < CONTEST_FROM ? [] : week(prev).filter((r) => r.n), top = last[0];
  return { from, now: from < CONTEST_FROM ? all.map((c) => ({ id: c.id, n: 0, days: {} })) : week(from), last, winner: last.length > 1 && top.n >= 20 && last[1].n < top.n ? top.id : null, wins: {}, won: 0 };
}

// Ranglijst voor een periode en groep. Een groot platform laat de server dit doen, zie supabase.js.
export async function board({ period, scope, rank }) {
  if (store.adapter?.board) return store.adapter.board({ period, scope, rank, cc: store.profile.cc });
  const pts = period === 'season' || scope === 'rank', f = { day: 'day', week: 'week', month: 'month', all: 'all' }[period], fr = new Set(friends().map((c) => c.id));
  const own = store.cards.some((c) => c.id === store.uid) ? null : { id: store.uid || 'me', ...localCard() };
  const rows = [...store.cards.map((c) => (c.id === store.uid ? { ...c, ...localCard(), id: c.id } : c)), ...(own ? [own] : [])]
    .filter((c) => !c.priv && !c.noboard && (scope === 'country' ? c.cc === store.profile.cc : scope === 'friends' ? fr.has(c.id) || c.id === (store.uid || 'me') : scope === 'rank' ? c.rk === rank : true))
    .map((c) => ({ ...c, val: pts ? c.rp : c[f] })).sort((a, b) => b.val - a.val || b.xp - a.xp || (a.id < b.id ? -1 : 1));
  let pos = 0; rows.forEach((r, i) => { r.pos = i && rows[i - 1].val === r.val ? pos : (pos = i + 1); });
  return { rows: rows.slice(0, 200), me: rows.find((r) => r.id === (store.uid || 'me')) || null, count: rows.length, above: null };
}
export function localCard() {
  const S = store.S, p = store.profile, pv = p.privacy || {};
  return { name: p.name, av: p.av || {}, cc: p.cc || '', xp: S.xp, lv: S.level, rk: S.rank, rp: S.rp, fr: frameOf(p, S.level), fx: effectOf(p, S), tt: hasTitle(p.look?.title, S) ? p.look.title : '', pn: cleanPins(p.look?.pins, (k) => !!S.ach[k]), ac: !!p.look?.accent, rq: pv.requests || '', sessions: S.sessions, th: themeIdOf(p, S), wr: wearKey(wearOf(p.look?.wear, S.level, S.ach)), sb: S.banner?.rank ?? null, md: S.medals.slice(-24), min: S.best60, wb: S.bestWeek, du: {}, all: S.comp.all, month: S.comp.month, week: S.comp.week, day: S.comp.day, priv: pv.public === false, noboard: pv.board === false, days: S.comp.days, ev: [], ach: Object.keys(S.ach), total: S.total, best: S.bestSet, streak: S.streak, streakBest: S.streakBest, trained: S.activeDays, stats: true };
}

const forget = () => { clearLocal(); lastCard = ''; emit('wiped'); };
// Alles weg: online, op dit toestel en ook de kopieën die de app zelf maakte.
export async function wipe() {
  if (store.adapter?.wipe) await store.adapter.wipe();
  forget(); await dropCopies();
}
// Wereldwijde teller van een evenement: alles wat spelers samen aan gevalideerde push-ups deden.
export async function worldTotal(e) {
  if (store.adapter?.eventTotal) return store.adapter.eventTotal(e.from, e.until); if (!store.adapter) return null;
  let reps = 0, players = 0; for (const c of store.cards) { let n = 0; for (const [d, v] of Object.entries(c.id === store.uid ? store.S.comp.days : c.days)) if (d >= e.from && d <= e.until) n += v; if (n) { reps += n; players++; } }
  return { reps, players };
}
