// Het laatste vangnet van de intro: het eindbeeld als stilstaande vectortekening, zonder WebGL en zonder canvas.
// Zelfde lichaam, zelfde letters, zelfde maten. Beweegt niet; intro.js laat hem kort staan en vervagen.
import { LETTERS } from './wordmark.js';
import { bones, FLOOR, ROW, FAR, BODY } from './introstage.js';
const n = (x) => x.toFixed(2), disc = (x, y, r) => `M${n(x - r)} ${n(y)}a${n(r)} ${n(r)} 0 1 1 ${n(2 * r)} 0a${n(r)} ${n(r)} 0 1 1 ${n(-2 * r)} 0Z`;
// Twee cirkels met hun raaklijnen: samen een afgeronde kegel.
const cone = ([[x, y], [u, v], r, q]) => { const l = Math.hypot(u - x, v - y); if (l < 0.01) return disc(x, y, r); const a = Math.atan2(v - y, u - x), b = Math.acos(Math.max(-1, Math.min(1, (r - q) / l))), at = (cx, cy, k, g) => `${n(cx + Math.cos(g) * k)} ${n(cy + Math.sin(g) * k)}`; return `${disc(x, y, r)}${disc(u, v, q)}M${at(x, y, r, a - b)}L${at(u, v, q, a - b)}L${at(u, v, q, a + b)}L${at(x, y, r, a + b)}Z`; };
export function stillStage() {
  const cv = document.createElement('div'), l = bones(1, 0), body = (part, color) => `<path fill="${color}" d="${part.map(cone).join('')}"/>`, word = (from, to, color) => `<path fill="${color}" d="${LETTERS.slice(from, to).map((x) => x[3]).join('')}"/>`;
  cv.className = 'still'; cv.innerHTML = `<svg width="100%" height="100%" aria-hidden="true"><g><rect x="-10" y="${FLOOR}" width="176" height="3" rx="1.5" fill="#39ff6a"/>${body(l.slice(0, FAR), '#4c5550')}${body(l.slice(FAR, FAR + BODY), '#eef2ef')}${body(l.slice(FAR + BODY), '#39ff6a')}<g transform="translate(-10 ${ROW})">${word(0, 4, '#f5f8f6')}${word(4, 8, '#39ff6a')}</g></g></svg>`; const g = cv.querySelector('g');
  return { kind: 'still', cv, type() {}, cost: () => 0, lost: () => false, failed: () => false, close() {}, draw(s) { g.setAttribute('transform', `translate(${n(s.org[0])} ${n(s.org[1])}) scale(${s.S.toFixed(4)})`); } };
}
