// Dezelfde belichte figuur als in de intro, maar dan stil op het dashboard, het welkomstscherm en in de vieringen.
// Hij leent het toneel van de intro (sharedStage). Er wordt alleen getekend als de houding verandert, dus stilstaan kost niets.
// In het lichte thema, of zonder WebGL, blijft de getekende figuur (art.js) staan.
import { sharedStage, closeStage } from './introstage.js';
import { watchDrawing } from './introprefs.js';
import { drawOf } from '../engine/outfit.js';
export const litBase = { bend: 0, fig: 1, sweep: 220, dark: 1, arm: 1, key: 1, line: [0, 0, 0, 0], lineO: 0, white: 0, fill: [0, 0], shine: 0, glint: 0, warm: 78, green: 0.5, glow: 0, mirror: 0, spot: 0, down: { x: 0, y: 0, a: 0, s: 1, o: 0, vx: 0, vy: 0 }, rise: [0, 0, 0, 0], word: 0, sheen: 0, sheenK: 0, bg: 0 };
let ask = null, broken = false, watch = null; // ask: de figuur die nog licht krijgt zodra het toneel klaar is. watch: WebGL is hier nog niet uitgeprobeerd
export function releaseLit() { ask = null; watch?.(); watch = null; closeStage(); }
function later(svg, p) { const busy = ask; let n = 0; ask = { svg, p }; if (!busy) requestAnimationFrame(function go() { const a = ++n > 900 ? null : ask, st = a && a.svg.isConnected ? sharedStage() : null; if (!st || st.owner) return void (ask = null); if (!st.ready()) return void requestAnimationFrame(go); ask = null; litFigure(a.svg, a.p); }); }
// data-wr op het vak zegt wat hij aanheeft. Een vak met 'wide' heeft meer lucht eromheen voor de gloed, en staat altijd op een donkere achtergrond.
// time: seconden, voor een gloed die beweegt.
export function litFigure(svg, p, time = 0) {
  const box = svg.parentElement; if (broken || !box?.classList.contains('figw')) return false; const wide = box.classList.contains('wide'), [PX, PT, PB] = wide ? [0.16, 0.36, 0.08] : [0.07, 0.07, 0.07]; if (!wide && document.documentElement.dataset.mode === 'light') return false;
  const st = sharedStage(); if (!st || st.owner) return false; // is de intro bezig, dan vraagt die zelf om licht zodra hij landt
  if (!st.proven) watch ||= watchDrawing(); // geen intro geweest: ook hier onthouden we of WebGL de app laat vastlopen
  try {
    if (!st.ready()) { if (!st.failed()) later(svg, p); return false; } const cv = st.cv; let c = box.querySelector('canvas'); if (!c) { c = document.createElement('canvas'); box.append(c); }
    const w = svg.getBoundingClientRect().width; if (w < 40) return false; const S = (w * Math.min(devicePixelRatio || 1, 2.5)) / 176, W = Math.round(176 * S * (1 + 2 * PX)), H = Math.round(84 * S * (1 + PT + PB)); if (c.width !== W || c.height !== H) { c.width = W; c.height = H; } if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
    st.draw({ ...litBase, p, S, time, wear: box.dataset.wr ? drawOf(box.dataset.wr) : null, org: [(10 + 176 * PX) * S, (2 + 84 * PT) * S] }); const x = c.getContext('2d'); x.clearRect(0, 0, W, H); x.drawImage(cv, 0, 0); box.classList.add('lit'); if (!st.proven) { st.proven = true; setTimeout(() => { watch?.(true); watch = null; }, 1000); } return true;
  } catch { broken = true; return false; }
}
