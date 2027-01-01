// Je techniek per training, uit wat de camera echt zag. Elk getal is terug te voeren op je push-ups; wat niet te zien was, staat er als niet te zien en telt niet mee.
// Rij per push-up: [tijd, duur, kleinste ellebooghoek, geldig, score, onderdelen, zekerheid 0-99, grootste ellebooghoek]. De laatste twee bestaan sinds 5.4.
import { PARTS, partsOf, avgScore } from './compute.js';
const CLEAR = 60, EVEN_FROM = 6;                                   // vanaf deze zekerheid was een push-up goed te zien; onder zes push-ups zegt gelijkmatig niets
const mean = (l) => l.reduce((a, b) => a + b, 0) / l.length, sd = (l) => { const m = mean(l); return Math.sqrt(mean(l.map((x) => (x - m) ** 2))); }, part = (x, best, worst) => Math.max(0, Math.min(1, (worst - x) / (worst - best)));
const sureOf = (r) => (Number.isFinite(r[6]) && r[3] ? r[6] : null);

// Gelijkmatig: hoe weinig diepte en tempo van push-up tot push-up verschillen. Een paar graden ruis hoort bij de camera, dus dat kost niets.
function evenness(ok) {
  if (ok.length < EVEN_FROM) return null; const a = ok.map((r) => r[2]), d = ok.map((r) => r[1]);
  return Math.round(100 * (0.6 * part(sd(a), 5, 20) + 0.4 * part(sd(d) / Math.max(1, mean(d)), 0.12, 0.6)));
}
// Vanaf welke push-up werd het minder? Alleen als het tot het eind minder bleef.
function fade(ok) {
  const n = ok.length; if (n < 8) return null; const half = ok.slice(0, Math.ceil(n / 2)), a = mean(half.map((r) => r[2])), d = mean(half.map((r) => r[1])), tail = (bad) => { let i = n; while (i > 0 && bad(ok.slice(Math.max(0, i - 2), i))) i--; return n - i >= 3 && i >= 4 ? i + 1 : null; };
  const deep = tail((l) => mean(l.map((r) => r[2])) > a + 7), fast = tail((l) => mean(l.map((r) => r[1])) < d * 0.72); return deep ? { kind: 'depth', from: deep } : fast ? { kind: 'fast', from: fast } : null;
}
export function techOf(w) {
  const all = (w.r || []).filter((r) => r[3]), known = all.filter((r) => sureOf(r) != null), clear = known.length ? all.filter((r) => (sureOf(r) ?? 99) >= CLEAR) : all, use = clear.length >= Math.max(3, all.length * 0.3) ? clear : all; // te weinig goed te zien: dan alles, maar dat zeggen we erbij
  const q = use.map(partsOf).filter(Boolean), pick = (i) => q.map((x) => x[i]).filter((x) => i !== 2 || x), parts = {}, low = {};
  PARTS.forEach((k, i) => { const l = pick(i); parts[k] = l.length >= (i === 2 ? Math.max(1, q.length * 0.3) : 1) ? Math.min(100, Math.round(mean(l) * 11.12)) : null; low[k] = l.filter((x) => x <= 5).length; });
  return { n: all.length, score: all.length ? Math.round(avgScore(w)) : null, parts, low, of: use.length, even: evenness(use), fade: fade(all), clear: known.length ? clear.length : null, few: known.length > 0 && use === all && clear.length < all.length,
    angle: use.length ? Math.round(mean(use.map((r) => r[2]))) : null, secs: use.length ? mean(use.map((r) => r[1])) / 100 : null };
}
