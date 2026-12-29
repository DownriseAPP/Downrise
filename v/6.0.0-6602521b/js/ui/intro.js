// De intro. DOWN valt met echte zwaartekracht op zijn rug, drukt hem naar de vloer, en terwijl hij zich opdrukt laat het gewicht los.
// DOWN zakt naar zijn plek, RISE klimt ernaartoe, en op hetzelfde moment klikken ze samen tot één woordmerk onder de groene lijn.
// Daarna glijden figuur en lijn door naar het dashboard, waar ze je voortgang van vandaag worden.
//
// introprefs.js beslist of hij speelt en dit bestand regelt de tijd. Er zijn drie tekenaars. Lukt de ene niet, dan neemt de volgende het op hetzelfde moment over:
//   introstage.js (WebGL)  →  introflat.js (canvas)  →  introstill.js (stilstaand logo)  →  de app gaat open.
// Verloop:  aanloop  →  beweging  →  vertrek.
//   aanloop   De vloerlijn schuift open met CSS, dus ook vloeiend als de rest druk is. Ondertussen laadt de app en wordt het toneel klaargezet.
//   beweging  Begint pas als dat zware werk klaar is. Alles volgt uit de tijd (introState), niet uit het aantal beelden.
//   vertrek   Glijdt naar het dashboard, of vervaagt. Tot het laatste moment vangt de intro alle tikken zelf op.
import { L } from '../i18n.js';
import { haptic, isNative, splashOff } from './native.js';
import { sharedStage, closeStage, backOf, FLOOR, ROW, DOWN_W, BIG } from './introstage.js';
import { flatStage } from './introflat.js';
import { stillStage } from './introstill.js';
import { planIntro, savePrefs, markSeen, markDrawing } from './introprefs.js';
import { CAP } from './wordmark.js';
export { cameraAsk } from './introprefs.js';
const G = 981; // cm per seconde kwadraat
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), part = (t, a, b) => clamp((t - a) / (b - a)), lerp = (a, b, k) => a + (b - a) * k;
const out = (x, n = 3) => 1 - (1 - x) ** n, inOut = (x) => x * x * x * (x * (6 * x - 15) + 10), spring = (t, f, d) => (t <= 0 ? 0 : Math.exp(-d * t) * Math.sin(f * t)), bump = (x) => Math.sin(Math.PI * x) ** 2;
// Van a naar b in D seconden, met de snelheid va die hij al had, en rustig tot stilstand.
const settle = (a, va, b, D, k) => { const x = clamp(k / D), y = x * x * (3 - 2 * x); return a + (b - a) * y + va * D * x * (1 - x) ** 2; };
// De momenten, in seconden. HIT en LOCK zijn de twee klappen: daar trilt je telefoon mee.
const DROP = 118, HIT = 0.78, FALL = HIT - Math.sqrt((2 * DROP) / G), LOW = 1.2, PRESS = 1.32, TOP = 1.86, FREE = 1.6, LOCK = 2.17, END = 2.95;
export const T = { START: 0.12, HIT, LOW, PRESS, TOP, FREE, LOCK, END, SHORT: 1.3, FLY: 0.52 };
const LINE = 0.36, APP = 1.6, STAGE = 2.5, HOLD = 9; // aanloop: minimaal; hoe lang we met bewegen wachten op de app en op het toneel; hoe lang het logo hooguit blijft staan
const LIMIT = { aanloop: 8, beweging: 9, wachten: 14 }; // zoveel echte seconden in beeld mag een deel hooguit duren. Ruim twee keer zo lang als normaal, dus een gewone intro komt hier nooit bij

// ---- De beweging ----
const press = (x) => { const e = inOut(clamp(x)); return lerp(e, out(clamp(x), 2.2), clamp(x) * 0.55); }; // stroef begin, dan doorzetten
const poseAt = (t) => (t < HIT ? 1 : t < LOW ? 1 - 0.96 * out(part(t, HIT, LOW), 2.7) : t < PRESS ? 0.04 : lerp(0.04, 1, press(part(t, PRESS, TOP))));
const bendAt = (t) => 0.30 * spring(t - HIT, 17, 9) + 0.10 * bump(part(t, PRESS, PRESS + 0.36)) - 0.15 * bump(part(t, TOP - 0.18, TOP + 0.34));
const SLOT = { x: -10 + DOWN_W / 2, y: ROW + CAP / 2 }, free = backOf(poseAt(FREE), bendAt(FREE)), prev = backOf(poseAt(FREE - 0.002), bendAt(FREE - 0.002)), speed = (k) => (free[k] - prev[k]) / 0.002, V = { x: speed('x'), y: speed('y'), a: speed('a') }, g2 = (2 * (SLOT.y - free.y - V.y * (LOCK - FREE))) / (LOCK - FREE) ** 2;
function downAt(t) {
  if (t < HIT) { const b = backOf(1, 0), dt = Math.max(0, t - FALL); return { x: b.x, y: b.y - DROP + (G * dt * dt) / 2, a: b.a * inOut(part(t, FALL + 0.12, HIT)), s: BIG, o: out(part(t, FALL, FALL + 0.2), 2) }; }
  if (t < FREE) { const b = backOf(poseAt(t), bendAt(t)); return { ...b, s: BIG, o: 1 }; }
  const k = t - FREE, D = LOCK - FREE; if (t < LOCK) return { x: settle(free.x, V.x, SLOT.x, D, k), y: free.y + V.y * k + (g2 * k * k) / 2, a: settle(free.a, V.a, 0, D - 0.05, k), s: lerp(BIG, 1, inOut(part(t, FREE + 0.04, LOCK - 0.04))), o: 1 };
  return { x: SLOT.x, y: SLOT.y + 1.5 * spring(t - LOCK, 40, 15), a: 0, s: 1, o: 1 };
}
// Alles wat er op moment t te zien is. Los van de klok, zodat 60 en 120 beelden per seconde precies dezelfde beweging geven. Begint met de open vloerlijn.
export function introState(t, { short = false } = {}) {
  const from = short ? T.SHORT : T.START, d = downAt(t), q = downAt(t - 1 / 90), wake = short ? inOut(part(t, from, from + 0.24)) : 1, load = t > HIT && t < FREE ? 1 - inOut(part(t, FREE - 0.12, FREE)) : 0, grow = inOut(part(t, PRESS - 0.08, TOP - 0.14)), hit = t > HIT ? Math.exp(-(t - HIT) * 9) : 0, lock = t > LOCK ? Math.exp(-(t - LOCK) * 5) : 0, tense = part(t, LOW - 0.12, PRESS);
  const climb = [0, 1, 2, 3].map((i) => { const a = LOCK - 0.5 + i * 0.05, x = part(t, a, a + 0.35); return (CAP + 5) * (1 - out(x, 3.2)) - 1.1 * bump(part(t, a + 0.2, a + 0.46)) + (t > LOCK ? 1.1 * spring(t - LOCK - 0.012 * i, 40, 16) : 0); }), arm = inOut(part(t, PRESS - 0.05, TOP));
  return {
    p: poseAt(t), bend: bendAt(t), fig: wake, sweep: short ? 200 : lerp(-30, 200, out(part(t, 0.12, 0.8), 1.7)), dark: short ? 1 : inOut(part(t, 0.4, HIT + 0.1)), arm, key: 1 - 0.36 * load * part(t, HIT, HIT + 0.1),
    line: [-10, 166, FLOOR, 3], lineO: 1, white: (short ? 1 - inOut(part(t, from, from + 0.3)) : 1 - inOut(part(t, 0.3, 0.72)) + 0.8 * hit), fill: [lerp(116, -10, grow), lerp(116, 166, grow)], shine: (short ? 0 : 0.5 * hit) + 0.9 * lock, glint: t > LOCK ? 78 : 120, warm: lerp(116, 78, grow),
    green: clamp(0.5 * tense + 0.5 * grow) * (1 + 0.35 * lock) * wake, glow: 0.42 * part(t, LOCK - 0.2, LOCK + 0.1) + 0.4 * lock, mirror: 0.20 * (1 - 0.65 * part(t, LOCK - 0.4, LOCK)) * wake, spot: short ? wake : out(part(t, 0.12, 0.9), 2),
    down: { ...d, o: d.o * wake, vx: (d.x - q.x) * 0.5, vy: (d.y - q.y) * 0.5 }, rise: climb, word: t > LOCK - 0.52 ? 1 : 0, sheen: lerp(-40, 215, inOut(part(t, LOCK + 0.1, LOCK + 0.72))), sheenK: t > LOCK + 0.1 && t < LOCK + 0.72 ? 1 : 0,
    bg: 1, shake: [0.5 * spring(t - HIT, 70, 16), 2.4 * spring(t - HIT, 52, 13) + 0.9 * spring(t - LOCK, 52, 16)], zoom: lerp(0.965, 1, out(part(t, from, LOCK), 2)),
  };
}
// Compositie: het logo in het optische midden, met lucht eromheen, van smalle telefoon tot liggende tablet.
function introLayout(w, h) { const S = Math.min((w * 0.8) / 176, (h * 0.5) / 118, 3.05); return { S, x: w / 2 - 78 * S, y: h * 0.485 - 47 * S }; }

// ---- Wanneer hij speelt ----
let run = null, ready = null, auto = null; // run: de intro die nu speelt. ready: het eerste echte scherm staat klaar
export const introPlaying = () => !!run;
export const introDone = () => run?.done || Promise.resolve();
export const introSkip = () => { if (!run) return false; run.skip(); return true; };
// De app geeft de keuzes van de gebruiker door, want bij het openen zijn de instellingen nog niet geladen.
export const introSetting = (on, vibrate = true) => savePrefs({ off: !on, still: !vibrate });
// target: geeft het doel op het scherm terug ({el, p, light}), zodat de intro daar precies kan landen. light laat de figuur daar oplichten.
export function introReady(target) { ready = target || (() => null); }
// Per keer openen hooguit één intro, hoe vaak dit ook wordt aangeroepen. Alleen 'Intro bekijken' (force) speelt hem opnieuw.
export const intro = ({ force = false } = {}) => (force ? begin(true) : auto ||= begin(false));
function begin(force) {
  if (run) return run.done; const plan = planIntro({ force }); if (plan.flat) closeStage(true); // hier liep de app eerder op vast: zonder WebGL, ook op het dashboard
  if (!plan.play) return Promise.resolve();
  try { run = play({ ...plan, force, calm: matchMedia('(prefers-reduced-motion:reduce)').matches }); return run.done; } catch (e) { console.warn('DOWNRISE intro', e?.message || e); run = null; document.querySelectorAll('.intro').forEach((n) => n.remove()); return Promise.resolve(); } // zonder intro gaat de app gewoon open
}

function play({ full, still, force, calm }) {
  const from = full ? T.START : T.SHORT, d = document.createElement('div'); let phase = 'aanloop', t = calm ? END : from, pre = 0, wait = 0, hits = 0, raf = 0, last = 0, pace = 16, beat = 0, dry = 0, spent = 0, over = false, stale = true, gaps = [], tapped = -1e9, veil = isNative() || null, held = false, finish;
  let stage = null, gl = null, L0 = null, quality = 1, fly = null; const done = new Promise((ok) => { finish = ok; });
  d.className = 'intro' + (calm ? ' calm' : ''); d.innerHTML = `<div role="img" aria-label="DOWNRISE"><i class="ln"></i></div>${full && !calm ? `<button class="skip" type="button">${L('Overslaan', 'Skip')}</button>` : ''}`; document.body.append(d); const line = d.querySelector('.ln');

  // ---- Maat ----
  // Geeft false zolang het venster nog geen maat heeft; bij het openen van een Android-app kan dat even duren.
  const measure = () => { const w = d.clientWidth, h = d.clientHeight; if (w < 40 || h < 40) return false; L0 = { ...introLayout(w, h), w, h }; const z = lerp(0.965, 1, calm ? 1 : 0), S = L0.S * z; line.style.cssText = `left:${L0.x + 78 * L0.S * (1 - z) - 10 * S}px;top:${L0.y + 60 * L0.S * (1 - z) + FLOOR * S}px;width:${176 * S}px;height:${3 * S}px`; return true; };
  const fit = () => {
    const { w, h, S } = L0, cap = stage.kind === 'still' ? 1 : Math.min(devicePixelRatio || 1, stage.kind === 'webgl' ? 2.5 : 2, Math.sqrt(3.4e6 / (w * h))), r = cap * quality, cv = stage.cv, W = Math.round(w * r), H = Math.round(h * r); if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
    const s = S * r; L0.r = r; L0.px = { S: s, x: Math.round(L0.x * r - 10 * s) + 10 * s, y: Math.round(L0.y * r + ROW * s) - ROW * s }; stage.type(S * (stage.kind === 'webgl' ? cap : r)); stale = true;
  };

  // ---- Toneel ----
  const drop = () => { if (!stage) return; stage.cv.remove(); if (stage.kind === 'webgl') { stage.owner = ''; if (stage.lost()) closeStage(); else stage.rest(); } else stage.close(); stage = null; };
  const show = (s) => { drop(); stage = s; s.cv.style.visibility = phase === 'aanloop' ? 'hidden' : ''; d.firstElementChild.append(s.cv); fit(); };
  const useFlat = () => { if (gl) { gl.owner = ''; gl = null; markDrawing(false); } quality = 1; show(flatStage(document.createElement('canvas'))); const ms = stage.cost(frameAt(TOP - 0.1)); if (ms > 9) { stage.plain(true); quality = clamp(Math.sqrt(11 / ms), 0.5, 1); fit(); } if (phase !== 'aanloop') paint(); };
  const useStill = () => { if (gl) { gl.owner = ''; gl = null; markDrawing(false); } quality = 1; t = END; show(stillStage()); paint(); };
  // Gaat het tekenen mis, dan één trede lager. Elke trede hooguit één keer, dus dit kan niet blijven ronddraaien.
  const lower = () => { for (const next of !stage || stage.kind === 'webgl' ? [useFlat, useStill] : stage.kind === '2d' ? [useStill] : []) try { return next(); } catch (e) { console.warn('DOWNRISE intro', e?.message || e); } end(); };
  // Eerst op halve maat proefdraaien: klopt het beeld, en hoe scherp kan deze telefoon het vloeiend tekenen?
  const useGl = () => {
    quality = 0.5; show(gl); const good = gl.proof(frameAt(END)), half = good ? gl.cost(frameAt(TOP - 0.1)) : 0, whole = half * 4; if (!good || (half > 24 && !forced('webgl'))) { if (!good) console.warn('DOWNRISE intro', 'WebGL tekent niet goed'); stage.cv.remove(); stage = gl = null; markDrawing(false); closeStage(true); return useFlat(); }
    quality = clamp(Math.sqrt(8.5 / whole), 0.5, 1); if (quality > 0.92) quality = 1; fit();
  };
  const forced = (k) => globalThis.DOWNRISE_INTRO_STAGE === k; // alleen voor de automatische tests

  // ---- Tekenen ----
  // Tijdens het wegglijden schuiven maat, plek, houding en lijn naar die van het dashboard.
  const frameAt = (at) => { const s = introState(at, { short: !full }), q = L0.px; s.solid = phase !== 'vertrek'; s.S = q.S * s.zoom; s.org = [q.x + 78 * q.S * (1 - s.zoom) + s.shake[0] * s.S, q.y + 60 * q.S * (1 - s.zoom) + s.shake[1] * s.S]; return s; };
  const aim = () => { let g = null; try { g = ready?.(); } catch { /* dan vervagen we */ } if (!g?.el?.isConnected) return null; const r = g.el.getBoundingClientRect(); return r.width > 60 && r.bottom > 0 && r.bottom < innerHeight + 40 ? { el: g.el, p: clamp(g.p), r } : null; };
  const paint = () => {
    const s = frameAt(Math.min(t, END)); if (wait > 0.5) { s.glint = -30 + (((wait - 0.5) * 150) % 270); s.shine = 0.75 * Math.min(1, (wait - 0.5) * 3); }
    if (fly) {
      const e = inOut(fly.t), a = 1 - inOut(part(fly.t, 0, 0.46)); s.word *= a; s.down.o *= a; s.down.y += 5 * (1 - a); s.rise = s.rise.map((v) => v + 5 * (1 - a)); s.glow *= a; s.mirror *= a; s.bg = 1 - inOut(part(fly.t, 0.12, 0.8)); s.green *= 1 - fly.t; s.spot *= 1 - fly.t;
      const g = fly.glide ? aim() : null; if (fly.el && fly.el !== g?.el) { fly.el.style.removeProperty('opacity'); fly.el = null; } // het scherm eronder is ververst: volg de nieuwe figuur
      if (g) { const k = g.r.width / 176, b = d.getBoundingClientRect(), r = L0.r, x = g.r.left - b.left + 10 * k, y = g.r.top - b.top + 2 * k; fly.el = g.el; fly.p = g.p; s.org = [lerp(s.org[0], x * r, e), lerp(s.org[1], y * r, e)]; s.S = lerp(s.S, k * r, e); s.p = lerp(s.p, g.p, e); s.line = [-10, 166, lerp(FLOOR, 72.8, e), lerp(3, 6, e)]; s.fill = [-10, lerp(166, -10 + 176 * g.p, e)]; s.fig *= 1 - part(fly.t, 0.74, 1); s.lineO *= 1 - part(fly.t, 0.8, 1); g.el.style.opacity = part(fly.t, 0.66, 0.92); }
      else { const z = 1 + 0.05 * e; s.org = [s.org[0] + 78 * s.S * (1 - z), s.org[1] + 50 * s.S * (1 - z)]; s.S *= z; s.fig *= a; s.lineO *= a; }
    }
    stage.draw(s); stale = false;
  };

  // ---- Verloop ----
  const rest = () => calm || stage?.kind === 'still'; // staat stil: kort laten zien en vervagen
  const go = () => { phase = 'beweging'; spent = 0; stage.cv.style.visibility = ''; paint(); line.remove(); };
  const buzz = () => { if (!still && isNative()) haptic.rep('strong'); };
  // Klaar of overgeslagen. Mag vaker worden aangeroepen; alleen de eerste keer telt.
  const leave = (quick = false) => {
    if (over || phase === 'vertrek') return; if (quick) markSeen(); const early = phase === 'aanloop'; phase = 'vertrek'; fly = { t: 0, ms: quick || rest() ? 260 : T.FLY * 1000, el: null, glide: false, fade: early || rest() }; spent = 0;
    if (!quick && !rest() && aim()) { fly.glide = true; if (gl) { gl.owner = ''; try { ready().light?.(); } catch { /* dan blijft de getekende figuur staan */ } gl.owner = 'intro'; fit(); } } if (!fly.fade) d.classList.add('out');
  };
  const end = () => {
    if (over) return; over = true; cancelAnimationFrame(raf); clearInterval(guard); eye.disconnect(); document.removeEventListener('visibilitychange', turn); document.removeEventListener('keydown', key, true); fly?.el?.style.removeProperty('opacity'); const p = fly?.glide ? fly.p : null; run = null; try { if (gl) { gl.proven ||= stage === gl; markDrawing(false, stage === gl); } drop(); } catch { /* */ } if (gl) gl.owner = ''; gl = null; finish(p == null ? null : { p });
    // Een tweede tik kort na de eerste hoort bij het overslaan, niet bij de knop die eronder tevoorschijn komt.
    // Zolang er nog een vinger op het scherm staat of net een tik was, vangt een onzichtbaar vlak hem op. Hooguit anderhalve seconde.
    const since = performance.now(), away = () => { const now = performance.now(), rest = Math.min(held ? 60 : 350 - (now - tapped), 1500 - (now - since)); if (rest > 0) setTimeout(away, rest); else d.remove(); }; d.replaceChildren(); d.className = 'intro gone'; d.style.opacity = ''; away();
  };
  const step = (dt, gap) => {
    // Vastgelopen? Dan meten we dat aan echte tijd in beeld, niet aan het aantal beelden. Zo kan ook een heel traag toestel er nooit in blijven hangen.
    spent += Math.min(gap, 1000) / 1000; if (phase === 'aanloop' ? spent > LIMIT.aanloop : phase === 'beweging' && spent > (force || ready ? LIMIT.beweging : LIMIT.wachten)) return phase === 'aanloop' ? end() : leave();
    if (stale && !measure()) return; if (stale && stage) fit();
    if (phase === 'aanloop') {
      pre += dt; if (veil && pre < 0.6) return; if (veil !== null) { veil = null; pre = 0; } // eerst moet het zwarte opstartscherm van de telefoon weg zijn, anders mis je het begin
      if (!stage) { if (forced('still')) return useStill(); if (!gl || pre > STAGE || gl.failed()) return useFlat(); if ((gl.side || pre > 0.06) && gl.ready()) useGl(); else if (gl.failed()) useFlat(); return; } // per beeld hooguit één zware stap
      if (stage.lost()) return useFlat(); if (!calm && (pre < LINE || (!force && !ready && pre < APP))) return; return go();
    }
    if (stage.lost()) lower(); if (over) return; // de grafische verbinding viel weg: zelfde moment, andere tekenaar
    if (phase === 'vertrek') { fly.t = Math.min(1, fly.t + (dt * 1000) / fly.ms); if (fly.fade) d.style.opacity = 1 - fly.t; else paint(); if (fly.t >= 1) end(); return; }
    if (rest()) { wait += dt; if (stale) paint(); if (wait > 0.95) { markSeen(); if (force || ready || wait > HOLD) leave(); } return; }
    if (quality > 0.5 && gap) { gaps.push(gap); if (gaps.length === 12) { if (gaps.sort((a, b) => a - b)[6] > 24) { quality = Math.max(0.5, quality * 0.72); stage.plain?.(true); fit(); } gaps = []; } } // te traag: iets minder scherp, meteen vloeiend
    t += dt; if (hits < 1 && t >= HIT - 0.012) { hits = 1; if (full) buzz(); } if (hits < 2 && t >= LOCK - 0.012) { hits = 2; buzz(); markSeen(); }
    if (t >= END - (full ? 0 : 0.42)) { if (!force && !ready) wait += dt; if (force || ready || wait > HOLD) leave(); } paint();
  };
  const tick = (now) => {
    raf = requestAnimationFrame(tick); beat = performance.now(); const gap = last ? now - last : 0; last = now;
    // Eén hapering: de beweging wacht even in plaats van te verspringen. Is het toestel steeds traag, dan houden we de echte tijd aan, anders wordt het slow motion.
    const dt = Math.min(gap, Math.max(42, Math.min(140, pace * 1.5))); if (gap) pace += (Math.min(gap, 200) - pace) * 0.2;
    try { step(dt / 1000, gap); } catch (e) { console.warn('DOWNRISE intro', e?.message || e); if (!over) lower(); }
  };
  // Naar de achtergrond: stilzetten en later precies daar verdergaan. Niet afbreken, want Android meldt dit ook bij het openen zelf.
  const turn = () => { cancelAnimationFrame(raf); raf = 0; if (document.hidden) { markDrawing(false); return; } if (over) return; if (gl) markDrawing(true); last = 0; raf = requestAnimationFrame(tick); };
  const key = (e) => { if (['Escape', 'Enter', ' '].includes(e.key)) { e.preventDefault(); e.stopPropagation(); leave(true); } };
  // Overslaan gebeurt op de hele tik (click), niet op het neerkomen van de vinger. Anders komt het loslaten terecht op de knop die eronder verschijnt.
  d.addEventListener('pointerdown', () => { held = true; }); for (const n of ['pointerup', 'pointercancel']) d.addEventListener(n, () => { held = false; });
  d.addEventListener('click', (e) => { e.stopPropagation(); tapped = performance.now(); leave(true); });
  const eye = new ResizeObserver(() => { stale = true; }); eye.observe(d); document.addEventListener('visibilitychange', turn); document.addEventListener('keydown', key, true);
  // Laatste vangnet: levert het venster geen beelden meer terwijl het wel in beeld is, dan gaat de app gewoon open. Vijf controles achter elkaar zonder nieuw beeld.
  // Is de telefoon even druk, dan komt er na die drukte maar één controle, dus dat breekt een gewone intro niet af.
  const guard = setInterval(() => { dry = document.hidden || beat !== dryAt ? 0 : dry + 1; dryAt = beat; if (dry >= 5) end(); }, 1000); let dryAt = -1;
  // Het teken 'busy' staat al vanaf hier, want ook het klaarzetten kan een telefoon laten vastlopen.
  if (!forced('2d') && !forced('still')) { gl = sharedStage(); if (gl) { gl.owner = 'intro'; markDrawing(true); } } if (veil) splashOff().then(() => { if (veil) veil = false; }); raf = requestAnimationFrame(tick);
  return {
    done, skip: () => leave(true), get kind() { return stage?.kind; }, get phase() { return phase; }, get quality() { return quality; },
    // Voor de tests: zet hem stil op moment x, of op deel f van het vertrek.
    at(x, f = 0) { cancelAnimationFrame(raf); raf = 0; last = 0; clearInterval(guard); measure(); if (stage) fit(); else if (gl?.ready(true)) useGl(); else if (forced('still')) useStill(); else useFlat(); if (phase === 'aanloop') go(); if (f && phase !== 'vertrek') leave(); t = x; if (fly) fly.t = f; fit(); paint(); return stage.kind; },
  };
}
export const introRun = () => run; // voor de automatische tests
