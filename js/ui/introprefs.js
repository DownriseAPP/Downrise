// Wat de intro onthoudt, en of hij bij deze keer openen speelt. Alles over versies staat hier en nergens anders.
//
// Nieuwe intro uitbrengen? Verhoog INTRO_VERSION met 1. Iedereen ziet dan één keer de volledige intro en daarna weer de korte.
// Kleine reparaties die niemand hoeft te zien: laat het nummer staan.
//
// Opgeslagen als JSON onder 'repup-intro':
//   seen   laatste versie die helemaal is gezien of overgeslagen
//   off    uitgezet in de instellingen
//   still  trillen staat uit
//   busy   WebGL is bezig; staat dit er nog bij het openen, dan is de app daar de vorige keer op vastgelopen
//   bad    hoe vaak dat achter elkaar gebeurde; vanaf 2 keer tekenen we zonder WebGL
//   app    de versie van de app waarin dat was; na een update krijgt WebGL nog één kans
import { BRAND } from '../brand.js';
export const INTRO_VERSION = 3;
const KEY = 'repup-intro', CAMERA = 'repup-camera', int = (x) => (Number.isInteger(x) && x > 0 ? x : 0);

// Oude en kapotte waarden leveren altijd een bruikbaar antwoord op. 'off' is de schrijfwijze van versie 2.0.
export function parsePrefs(raw) {
  if (raw === 'off') return { seen: 0, off: true, still: false, busy: false, bad: 0, app: '' }; let o = null; try { o = JSON.parse(raw); } catch { /* onleesbaar: opnieuw beginnen */ }
  if (!o || typeof o !== 'object') o = {}; return { seen: int(o.seen), off: !!o.off, still: !!o.still, busy: !!o.busy, bad: int(o.bad), app: typeof o.app === 'string' ? o.app : '' };
}
function readPrefs() { try { return parsePrefs(localStorage.getItem(KEY)); } catch { return parsePrefs(null); } }
// Geeft terug of het echt bewaard is. Een volle of geblokkeerde opslag mag de app nooit tegenhouden.
export function savePrefs(change) { try { const s = JSON.stringify({ ...readPrefs(), ...change }); localStorage.setItem(KEY, s); return localStorage.getItem(KEY) === s; } catch { return false; } }

// De beslissing zelf, zonder bijwerkingen. play: speelt hij? flat: ook het dashboard blijft dan van WebGL af.
export function decide(p, { force = false, camera = false, works = true } = {}) {
  const flat = p.busy || p.bad >= 2; if (force) return { play: true, full: true, flat, still: p.still };
  return { play: !p.off && !camera, full: works && p.seen < INTRO_VERSION, flat, still: p.still }; // zonder opslag de korte versie, anders zie je elke keer de lange
}
export function planIntro({ force = false } = {}) {
  let p = readPrefs(); if (p.bad && p.app !== BRAND.version) p = { ...p, bad: Math.min(p.bad, 1) }; const plan = decide(p, { force, camera: !force && cameraReload(), works: savePrefs({}) });
  savePrefs({ busy: false, bad: p.busy ? p.bad + 1 : p.bad, app: BRAND.version }); return plan;
}
export const markSeen = () => savePrefs({ seen: INTRO_VERSION });
export const markDrawing = (on, fine = false) => savePrefs(fine ? { busy: on, bad: 0 } : { busy: on });
// Hetzelfde teken voor de figuur op het dashboard, als er geen intro was die WebGL al uitprobeerde. Geeft de functie terug die het weer weghaalt.
export function watchDrawing() { let on = true; const off = (fine = false) => { if (!on) return; on = false; document.removeEventListener('visibilitychange', away); markDrawing(false, fine); }, away = () => { if (document.hidden) off(); }; markDrawing(true); document.addEventListener('visibilitychange', away); return off; }

// Vraagt Android om de camera, dan kan de pagina herladen midden in het starten van een training. Dan hoort er geen intro tussen.
// De vlag staat alleen zolang die vraag open is en geldt één keer, hooguit drie minuten.
export const cameraAsk = (on) => { try { if (on) localStorage.setItem(CAMERA, String(Date.now())); else localStorage.removeItem(CAMERA); } catch { /* */ } };
function cameraReload() { try { const t = Number(localStorage.getItem(CAMERA)) || 0; if (t) localStorage.removeItem(CAMERA); return Math.abs(Date.now() - t) < 18e4; } catch { return false; } }
