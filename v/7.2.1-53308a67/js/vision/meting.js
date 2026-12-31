// Een meting: wat de camera bij een training zag, als getallen. Daarmee is na te gaan waarom een push-up wel of niet telde.
// Er zit geen beeld in, alleen de punten op je lichaam. Hij blijft op je telefoon, en gaat pas weg als jij hem stuurt.
import { BRAND } from '../brand.js';
export const PTS = [0, 7, 8, 11, 12, 13, 14, 15, 16, 19, 20, 23, 24, 25, 26, 27, 28, 31, 32];
const PHASE = ['search', 'ready', 'down', 'bottom', 'up'];
// Waarom er op een moment niets te tellen viel. De plek in deze rij gaat mee in je training, dus nieuwe komen achteraan.
export const WHY = ['', 'away', 'close', 'far', 'dark', 'pose', 'tilt', 'back', 'arms', 'knees', 'still']; const W = PTS.length * 6, BLOCK = 256, NONE = -32768;
const FINE = 16000, n = (v, k) => Math.max(-32000, Math.min(32000, Math.round((+v || 0) * k)));

// De teller krijgt tijdens een training precies de punten zoals ze bewaard worden: op een zestienduizendste van het beeld. Zo telt naspelen altijd hetzelfde als de app zelf.
const fine = (v) => n(v, FINE) / FINE; export const fine100 = (v) => n(v, 100) / 100;
export function snap(lm, world) {
  if (!lm || !world) return [lm, world]; const l = Array(33).fill([0, 0, 0, 0]), w = Array(33).fill([0, 0, 0]);
  for (const j of PTS) { const p = lm[j], q = world[j]; l[j] = Array.isArray(p) ? [fine(p[0]), fine(p[1]), 0, fine(p[3] ?? 1)] : [fine(p.x), fine(p.y), 0, fine(p.visibility ?? 1)]; w[j] = Array.isArray(q) ? [fine(q[0]), fine(q[1]), fine(q[2])] : [fine(q.x), fine(q.y), fine(q.z)]; } return [l, w];
}

// Loopt mee tijdens de training. Per beeld ongeveer een kwart kilobyte, en nooit meer dan ruim vijf minuten aan beelden. Ligt er even niemand, dan volstaan twee beelden per seconde.
export class Tape {
  constructor(max = 9000) { this.max = max; this.n = 0; this.t = []; this.s = []; this.a = []; this.b = []; this.g = []; this.idle = -1e9; }
  // ground: het oordeel over je steun, met het nummer van het beeld erbij. Het is er maar bij een paar beelden per push-up.
  add(t, lm, world, o, aspect = 1, ground = null) {
    const none = !lm || !world, quiet = none || (o.phase === 'search' && !o.pose?.seen); if (this.n >= this.max || (quiet && t - this.idle < 500)) return; this.idle = quiet ? t : -1e9;
    if (this.a.at(-1)?.[1] !== aspect) this.a.push([this.n, aspect]); // de camera kan halverwege een ander beeld geven
    if (ground != null) this.g.push(this.n, Math.round(ground * 100)); const i = this.n % BLOCK, b = i ? this.b.at(-1) : (this.b.push(new Int16Array(BLOCK * W)), this.b.at(-1)); let k = i * W; this.n++; this.t.push(Math.round(t)); this.s.push(o.valid | 0, PHASE.indexOf(o.phase), Math.max(0, WHY.indexOf(o.why || '')));
    if (none) { b[k] = NONE; return; }
    for (const j of PTS) { const p = lm[j], q = world[j], a = Array.isArray(p); b[k++] = n(a ? p[0] : p.x, FINE); b[k++] = n(a ? p[1] : p.y, FINE); b[k++] = n(a ? p[3] ?? 1 : p.visibility ?? 1, FINE); const c = Array.isArray(q); b[k++] = n(c ? q[0] : q.x, FINE); b[k++] = n(c ? q[1] : q.y, FINE); b[k++] = n(c ? q[2] : q.z, FINE); }
  }
  // Zo gaat hij de opslag in: drie rijen getallen, zonder omweg.
  pack() { const p = new Int16Array(this.n * W); this.b.forEach((b, i) => p.set(b.subarray(0, Math.min(BLOCK * W, p.length - i * BLOCK * W)), i * BLOCK * W)); return { n: this.n, t: Int32Array.from(this.t), s: Int16Array.from(this.s), a: this.a, g: Int16Array.from(this.g), p }; }
}

// ---- Om te versturen: het verschil met het beeld ervoor, bytes gesorteerd en ingepakt. Dat is ongeveer een vijfde van de grootte. ----
const pipe = async (bytes, how) => new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(how)).arrayBuffer());
const to64 = (u) => { let s = ''; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode(...u.subarray(i, i + 0x8000)); return btoa(s); }, from64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
const step = (a, w, back) => { const o = new Int16Array(a.length); for (let i = 0; i < a.length; i++) o[i] = back ? a[i] + (i >= w ? o[i - w] : 0) : a[i] - (i >= w ? a[i - w] : 0); return o; }; // loopt bewust over in 16 bits; terugrekenen geeft precies hetzelfde
export async function seal(pack, info = {}) {
  const d = step(pack.p, W), u = new Uint8Array(d.length * 2); for (let c = 0, k = 0; c < W; c++) for (let i = c; i < d.length; i += W, k++) { u[k] = d[i] & 255; u[k + d.length] = (d[i] >> 8) & 255; }
  const zip = typeof CompressionStream === 'function'; return JSON.stringify({ app: BRAND.version, soort: 'meting', v: 2, ...info, n: pack.n, punten: PTS, fase: PHASE, reden: WHY, t: [...step32(pack.t)], s: [...pack.s], maat: pack.a || [], ...(pack.g?.length && { steun: [...pack.g] }), zip, p: to64(zip ? await pipe(u, new CompressionStream('gzip')) : u) });
}
const step32 = (t) => t.map((x, i) => x - (i ? t[i - 1] : 0));
// En weer terug: per beeld [tijd, lm, world, breedte gedeeld door hoogte] zoals de teller ze kreeg. Alleen voor het nakijken, de app zelf gebruikt dit niet.
export async function unseal(text) {
  const m = typeof text === 'string' ? JSON.parse(text) : text, raw = from64(m.p), u = m.zip ? await pipe(raw, new DecompressionStream('gzip')) : raw, len = m.n * W, d = new Int16Array(len); for (let c = 0, k = 0; c < W; c++) for (let i = c; i < len; i += W, k++) d[i] = u[k] | (u[k + len] << 8);
  const p = step(d, W, true), out = [], size = (f) => m.maat?.findLast?.(([i]) => i <= f)?.[1] ?? m.aspect ?? 1; const g = {}; for (let i = 0; i < (m.steun?.length || 0); i += 2) g[m.steun[i]] = m.steun[i + 1] / 100;
  let t = 0; for (let f = 0; f < m.n; f++) { t += m.t[f]; const k0 = f * W; if (p[k0] === NONE) { out.push([t, null, null, size(f), null]); continue; } const lm = Array(33).fill([0, 0, 0, 0]), w = Array(33).fill([0, 0, 0]); PTS.forEach((j, i) => { const k = k0 + i * 6; lm[j] = [p[k] / FINE, p[k + 1] / FINE, 0, p[k + 2] / FINE]; w[j] = [p[k + 3] / FINE, p[k + 4] / FINE, p[k + 5] / FINE]; }); out.push([t, lm, w, size(f), g[f] ?? null]); }
  return { ...m, frames: out, stand: m.s };
}
