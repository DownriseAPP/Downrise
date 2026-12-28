// Kleine sleutel/waarde-opslag in IndexedDB. Twee losse databases: 'kv' voor alles, en 'spare' alleen voor de reservekopieën.
// Uitgangspunt: iemands trainingen mogen nooit stil verdwijnen. Daarom onderscheiden we vier dingen die op elkaar lijken:
//   ok     de opslag werkt
//   traag  de opslag bestaat, maar antwoordt nog niet: blijven wachten en het zeggen, nooit doen alsof er niets staat
//   geen   dit venster heeft geen opslag (sommige browsers en ingesloten pagina's): dan werkt de app uit het geheugen
//   leeg   de gebruiker koos zelf voor 'verder zonder bewaren': deze keer schrijven we niets, zodat er ook niets wordt overschreven
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
function make(name) {
  const mem = new Map(); let link = null, state = 'nieuw';
  const connect = () => new Promise((ok, no) => {
    const r = indexedDB.open(name, 1);
    r.onupgradeneeded = () => r.result.createObjectStore('kv');
    r.onsuccess = () => {
      const db = r.result, drop = () => { if (link === mine) link = null; }, mine = link; // valt de verbinding weg, dan opent de volgende vraag een nieuwe
      db.onclose = drop; db.onversionchange = () => { drop(); db.close(); }; if (state !== 'leeg') state = 'ok'; ok(db);
    };
    r.onerror = () => no(r.error || new Error('opslag'));
  });
  // Bij een fout proberen we het een paar keer opnieuw. Pas daarna werkt de app uit het geheugen. Werkte het eerder wel, dan probeert de volgende vraag het weer.
  const open = () => link ||= (async () => {
    for (let k = 1; ; k++) try { return await connect(); } catch (e) { if (k < (state === 'ok' ? 6 : 3)) { await wait(250); continue; } console.warn('DOWNRISE opslag', e?.name || e); if (state === 'ok') link = null; else state = 'geen'; return null; }
  })();
  const once = (db, mode, f) => new Promise((ok, no) => { const t = db.transaction('kv', mode), q = f(t.objectStore('kv')); t.oncomplete = () => ok(q?.result); t.onerror = t.onabort = () => no(t.error || new Error('opslag')); });
  // Geeft {ok, v}. Is de verbinding net gesloten, dan één keer opnieuw met een verse.
  async function run(mode, f) {
    if (state === 'leeg') return { ok: false }; for (let k = 0; k < 2; k++) { const db = await open(); if (!db) return { ok: false }; try { return { ok: true, v: await once(db, mode, f) }; } catch (e) { if (k || e?.name === 'QuotaExceededError') { console.warn('DOWNRISE opslag', e?.name || e); return { ok: false }; } link = null; } } return { ok: false };
  }
  return {
    get state() { return state; },
    // Is de opslag er binnen ms? Anders 'traag'. Bij het openen van de app gaan we pas verder als dit antwoord er is.
    async check(ms) { const s = await Promise.race([open().then(() => state), wait(ms).then(() => 'traag')]); return s; },
    without() { state = 'leeg'; },
    // Lezen met antwoord op de vraag of het lezen zelf gelukt is.
    async read(k) { const r = await run('readonly', (s) => s.get(k)); return { ok: r.ok || state !== 'ok', v: r.ok && r.v !== undefined ? r.v : mem.get(k) }; },
    async get(k) { return (await this.read(k)).v; },
    async set(k, v) { return this.put({ [k]: v }); },
    // Meerdere sleutels in één keer: of alles wordt bewaard, of niets. undefined verwijdert. Geeft terug of het echt bewaard is.
    async put(o) { for (const k in o) if (o[k] === undefined) mem.delete(k); else mem.set(k, o[k]); return (await run('readwrite', (s) => { let q; for (const k in o) q = o[k] === undefined ? s.delete(k) : s.put(o[k], k); return q; })).ok; },
    async del(...ks) { return this.put(Object.fromEntries(ks.map((k) => [k, undefined]))); },
  };
}
export const kv = make('repup'), spare = make('repup-kopie');
