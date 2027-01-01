// Het Testlab: een nagebootst lichaam doet een beweging onder omstandigheden die jij kiest, en de echte teller beoordeelt hem.
// Dezelfde code als de teller tijdens je training. Het zegt iets over de regels van de teller, niet over echte mensen of jouw camera.
import { RepCounter } from './counter.js';
import { Sim, MOVES, makeScript, sampleScript } from './sim.js';

export const VIEWS = { side: {}, diag: { yaw: 40, height: 0.5 }, front: { yaw: 88, height: 0.3, dist: 2.2 }, floor: { yaw: 90, height: 0.08, dist: 1.5, lean: 18, zoom: 0.78 } }; // floor: telefoon voor je op de grond, een beetje achterover
export const LIGHTS = { good: {}, dim: { light: 0.35 } };
export const BUILDS = { mid: {}, long: { arm: 1.18, legs: 1.1 }, short: { arm: 0.86, width: 1.2 } };
export const CAMS = { still: {}, shake: { shake: 1 }, slow: { fps: 11 } };
const DIST = { near: { dist: 1.9 }, mid: {}, far: { dist: 3.4 } };
export const labSim = (l = {}) => ({ ...VIEWS[l.view], ...LIGHTS[l.light], ...BUILDS[l.build], ...CAMS[l.cam] });
export const labParts = (m) => [{ hold: 1300 }, ...m.parts, { hold: 900 }];

// Eén situatie, zonder scherm. want is wat de teller hoort te zeggen; bij houding hoort er ook een aanwijzing te komen.
export function runCase(move, opt, seed = 7) {
  const m = MOVES[move], s = makeScript(labParts(m)), sim = new Sim({ ...opt, seed }), c = new RepCounter(), cues = new Set(), dt = 1000 / (opt.fps || 30); let r = seed;
  for (let t = 0; t < s.total; t += dt) { r = (r * 16807) % 2147483647; const gone = m.drop && r / 2147483647 < m.drop, f = gone ? { lm: null, world: null } : sim.frame(sampleScript(s, t), t); cues.add(c.update(f.lm, f.world, t, sim.o.aspect).cue); }
  const want = [].concat(m.want); return { move, got: c.valid, want, ok: want.includes(c.valid) && (!m.cue || opt.yaw > 50 || cues.has(m.cue)), count: want.includes(c.valid) };
}
// Alles na elkaar: elke beweging, vanuit elke hoek, bij elk licht, elke lichaamsbouw en elke afstand.
export function* allCases() {
  for (const move of Object.keys(MOVES)) for (const view of Object.keys(VIEWS)) {
    if ((MOVES[move].side && (view === 'front' || view === 'floor')) || (MOVES[move].hips && view === 'floor')) continue; // van voren beslist het grondmodel of je op je knieën zit, en dat kijkt naar een echt beeld. Een nagebootst lichaam heeft dat niet, dus daar valt hier niets over te zeggen
    for (const light of Object.keys(LIGHTS)) for (const build of Object.keys(BUILDS)) for (const far of Object.keys(DIST)) yield { move, view, light, build, far, opt: { ...labSim({ view, light, build }), ...(far !== 'mid' && { dist: (VIEWS[view].dist || 2.6) * (DIST[far].dist / 2.6) }) } };
  }
}
