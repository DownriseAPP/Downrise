// Reservekopieën: een bestand dat je zelf bewaart, en kopieën die de app elke dag op je telefoon maakt.
// Vorm van het bestand (JSON, UTF-8): format 'downrise-backup', v (versie van de vorm), profile, workouts, body en check.
// check is een controlegetal over profile, workouts en body. Klopt het niet, dan is het bestand beschadigd of met de hand veranderd.
import { BRAND } from '../brand.js';
import { kv, spare } from './idb.js';
import { store, emit, live, key, record, union, persist, recompute, setBody } from './store.js';
import { mergeProfile } from '../engine/merge.js';
import { cleanWorkouts, cleanProfile } from '../engine/clean.js';
import { dayKey } from '../engine/rules.js';

export const MAX_SIZE = 6e7;
const FORMAT = 'downrise-backup', VERSION = 1;
const TABLE = new Uint32Array(256).map((_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c; });
function crc(s) { let c = ~0; for (let i = 0; i < s.length; i++) { const n = s.charCodeAt(i); c = TABLE[(c ^ n) & 255] ^ (c >>> 8); c = TABLE[(c ^ (n >> 8)) & 255] ^ (c >>> 8); } return (~c >>> 0).toString(16).padStart(8, '0'); }
const seal = (d) => crc(JSON.stringify([d.profile, d.workouts, d.body]));

// Alles wat je voortgang is. XP, levels, badges en statistieken staan er niet los in: die rekent de app uit je trainingen, dus ze kloppen na terugzetten vanzelf.
function pack(profile, workouts, body, damaged, S) {
  const d = JSON.parse(JSON.stringify({ profile: profile || null, workouts: workouts || [], body: body || null }));
  return JSON.stringify({ app: BRAND.name, format: FORMAT, v: VERSION, version: BRAND.version, exported: new Date().toISOString(), ...(S && { summary: { level: S.level, xp: S.xp, total: S.total, personalRecord: S.bestSet, longestStreak: S.streakBest } }), check: seal(d), ...d, ...(damaged?.length && { damaged }) });
}
export const backupText = () => pack(store.profile, live(), store.body, store.aside, store.S);
// Voor als de app niet verder kan: precies wat er bewaard is, zonder iets uit te rekenen.
export async function rawBackup() { const d = (await kv.get(key())) || record(), p = await kv.get(key() + ':p'); return pack(p || d.profile, d.workouts, await kv.get('lichaam'), await kv.get('apart')); }

class BackupError extends Error { constructor(code) { super(code); this.name = 'BackupError'; this.code = code; } }
// Leest een bestand en zegt wat erin zit, zonder iets te veranderen.
// Fouten: json (geen of half bestand), format (iets anders), new (gemaakt met een nieuwere app), empty (niets bruikbaars).
export function readBackup(text) {
  let d; try { d = JSON.parse(text); } catch { throw new BackupError('json'); }
  if (!d || typeof d !== 'object' || !Array.isArray(d.workouts)) throw new BackupError('format');
  if (d.format && (d.format !== FORMAT || !(d.v >= 1))) throw new BackupError('format'); if (d.v > VERSION) throw new BackupError('new');
  // Bestanden van vóór 5.0 hebben geen controlegetal. Die vertrouwen we als ze een profiel van deze app bevatten.
  const sealed = d.format === FORMAT, ok = sealed ? d.check === seal(d) : true, q = cleanWorkouts(d.workouts), ws = q.ok.filter((w) => w.start < Date.now() + 864e5).sort((a, b) => a.start - b.start), profile = cleanProfile(d.profile);
  if (!ws.length && !profile) throw new BackupError('empty');
  return { sealed, ok, full: ok && !!profile, at: Date.parse(d.exported) || 0, version: String(d.version || ''), name: profile?.name || '', count: ws.length, reps: ws.reduce((a, w) => a + w.reps, 0), best: ws.reduce((a, w) => Math.max(a, w.best || 0), 0), from: ws[0]?.day || '', to: ws.at(-1)?.day || '', bad: d.workouts.length - ws.length, profile, workouts: ws, body: d.body };
}
// Zet een gelezen kopie terug. how: 'merge' voegt samen met wat er al staat, 'replace' zet precies de stand van de kopie terug.
// Eerst maken we een kopie van nu, dus ook dit is terug te draaien. Lukt het bewaren niet, dan blijft alles zoals het was.
export async function restore(b, how = 'merge') {
  if (store.profile) await copyNow('voor');
  const old = { profile: store.profile, workouts: store.workouts, synced: store.synced, body: store.body }, have = new Set(store.workouts.map((w) => w.id));
  // Een aangepast bestand, of een app met een ranglijst: dan tellen trainingen mee in je geschiedenis en records, maar geven ze geen XP of rankpunten. Anders kon je met een bestand vals spelen.
  const plain = !b.full || !!store.adapter, ws = b.workouts.map((w) => (plain && !have.has(w.id) ? { ...w, imp: 1, dev: store.dev } : { ...w, dev: w.dev || store.dev }));
  const added = ws.filter((w) => !have.has(w.id)).length;
  if (how === 'replace' && b.full && !store.adapter) { store.profile = b.profile; store.workouts = ws; }
  else { store.profile = b.full && store.profile ? mergeProfile(store.profile, b.profile) : store.profile || b.profile; store.workouts = union(store.workouts, ws); }
  // Een lege telefoon had al doelen voor een beginner vastgelegd. Die kloppen niet meer zodra je geschiedenis terug is.
  if (!have.size && store.profile) store.profile = { ...store.profile, kept: b.profile?.kept || {} };
  if (!store.adapter) store.synced = {}; recompute(); const saved = await persist();
  if (!saved && kv.state === 'ok') { Object.assign(store, old); recompute(); emit('boot'); throw new BackupError('save'); }
  if (b.full && b.body?.log?.length && (how === 'replace' || !store.body.log.length)) await setBody(b.body);
  store.ready = true; emit('boot'); return { added, plain };
}

// ---- Kopieën op dit toestel ----
// In een aparte database, zodat een probleem met de gewone opslag ze niet meeneemt. Van elke dag één, de laatste vijf, en de laatste twee van vlak vóór het terugzetten.
const KEEP = { dag: 5, voor: 2 };
export const copies = async () => { const l = await spare.get('lijst'); return Array.isArray(l) ? l.filter((x) => x && x.at).sort((a, b) => b.at - a.at) : []; };
export const readCopy = async (at) => { const t = await spare.get('k:' + at); if (!t) throw new BackupError('empty'); return readBackup(t); };
async function copyNow(why = 'dag') {
  if (!store.profile || !store.S) return null; const at = Date.now(), S = store.S, l = await copies(), day = dayKey(at);
  const same = why === 'dag' ? l.filter((x) => x.why === 'dag' && dayKey(x.at) === day) : [], next = [{ at, why, n: live().length, reps: S.total, lv: S.level, u: store.profile.u || 0 }, ...l.filter((x) => !same.includes(x))], keep = [], n = {};
  for (const x of next) { n[x.why] = (n[x.why] || 0) + 1; if (n[x.why] <= (KEEP[x.why] || 1)) keep.push(x); }
  const gone = l.filter((x) => !keep.includes(x)); // nieuwe erin en oude eruit in één keer
  const ok = await spare.put({ ['k:' + at]: backupText(), lijst: keep, ...Object.fromEntries(gone.map((x) => ['k:' + x.at, undefined])) }); return ok ? next[0] : null;
}
// Eén keer per dag, en opnieuw na een training. Alleen als er iets veranderd is, zodat het je batterij en opslag niets kost.
export async function dailyCopy() {
  if (!store.profile || !live().length || store.unsaved) return null; const l = (await copies()).find((x) => x.why === 'dag');
  return l && l.n === live().length && l.u === (store.profile.u || 0) && l.reps === store.S.total ? null : copyNow('dag');
}
export const dropCopies = async () => { const l = await copies(); await spare.del('lijst', ...l.map((x) => 'k:' + x.at)); };
// Wanneer zette je voor het laatst een kopie buiten de app, en hoeveel trainingen zijn er sindsdien bij?
export const lastFile = async () => { const x = await kv.get('bestand'); return x?.at ? { ...x, since: live().filter((w) => w.start > x.at).length } : { at: 0, since: live().length }; };
export const fileMade = () => kv.set('bestand', { at: Date.now(), n: live().length });

export function exportCsv() { return 'date,time,mode,pushups,incomplete,sets,best_set,seconds,avg_score,validated\n' + live().map((w) => { const v = store.S.verdict[w.id], g = (w.r || []).filter((r) => r[3]); return [w.day, new Date(w.start).toTimeString().slice(0, 5), w.mode, w.reps, w.partial, (w.sets || []).join('+'), w.best, w.secs, g.length ? Math.round(g.reduce((a, r) => a + r[4], 0) / g.length) : '', v?.compete ? 'yes' : 'no'].join(','); }).join('\n'); }
