// Je avatar op zijn achtergrond: op je profiel, bij een ander, en als voorbeeld in je collectie.
import { figure, moveFigure } from './art.js';
import { scene, dust } from './scenes.js';
import { readWear } from '../engine/outfit.js';
const REST = 0.97, CYCLE = 7.5; // stand in rust, en om de hoeveel seconden hij er eentje doet
export const backdrop = (id, rank = 0) => `<span class="sbg" aria-hidden="true">${scene(id, rank)}${dust(id)}</span>`;
export const athlete = (wr, { fill = 1, label = '', act = '' } = {}) => `<${act ? `button data-a="${act}"` : 'div'} class="stfig">${figure(REST, { id: 'pf', floor: true, wr, wide: true, fill, label })}</${act ? 'button' : 'div'}>`;
const ease = (x) => x * x * (3 - 2 * x), clamp = (x) => Math.max(0, Math.min(1, x));
// first: het scherm komt net open, dan drukt hij zich op. fresh: hij kreeg net iets nieuws aan. still: geen beweging gewenst.
export function liveHero(root, { first = false, fresh = false, still = false } = {}) {
  const svg = root.querySelector('.stfig .figw>svg'), box = svg?.parentElement; if (!svg) return;
  const bar = +(svg.querySelector('[data-floor]')?.getAttribute('width') || 176) / 176, glow = !['', 'none', undefined].includes(readWear(box.dataset.wr).aura); // de vulling van de balk blijft staan
  if (still) return void moveFigure(svg, REST, bar, 1.4);
  let last = 0, seen = true, p0 = -1, late = 0, n = 0; const t0 = performance.now(), start = first ? 0.12 : REST;
  // Eerst omhoog komen, daarna af en toe een push-up. Na een nieuw kledingstuk meteen één.
  const pose = (t) => { if (first && t < 0.95) return start + (REST - start) * (1 - (1 - clamp(t / 0.95)) ** 3); const from = fresh ? 0.15 : first ? 3 : 5, k = t < from ? 9 : (t - from) % CYCLE; return k > 2.1 ? REST : REST * (1 - 0.93 * (k < 0.95 ? ease(k / 0.95) : k < 1.05 ? 1 : 1 - ease((k - 1.05) / 1.05))); };
  const eye = globalThis.IntersectionObserver ? new IntersectionObserver((l) => { seen = l.at(-1).isIntersecting; }) : null; eye?.observe(box); moveFigure(svg, start, bar, 0);
  requestAnimationFrame(function go(now) {
    if (!svg.isConnected) return void eye?.disconnect(); if (late > 24) { eye?.disconnect(); return void moveFigure(svg, REST, bar, 1.4); } requestAnimationFrame(go);
    if (!seen || document.hidden || document.querySelector('.wo,.intro:not(.gone)')) return void (last = 0); const gap = now - last; if (last && gap < 30) return; // hooguit dertig beelden per seconde: vloeiend genoeg en zuinig
    const t = (now - t0) / 1000, p = pose(t), lit = box.classList.contains('lit'); if (p === p0 && !(glow && lit) && lit) return void (last = 0); if (!lit && glow && n > 2 && p === p0) return; // staat hij stil en is er niets dat beweegt, dan tekenen we niets
    if (last && gap > 70) late++; else if (late) late -= 0.25; last = now; p0 = p; n++; moveFigure(svg, p, bar, t); // haalt dit toestel het niet, dan blijft hij gewoon staan
  });
}
