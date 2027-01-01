// Nagebootste persoon in 3D, bekeken door een echte (perspectief)camera. Levert dezelfde 33 punten als het AI-model.
// Voor de demo, het testlab en de automatische tests; nooit voor echte resultaten.
import { bodyPose, kneelPose, TOP, FLOOR } from './body.js';

const ease = (x) => 0.5 - 0.5 * Math.cos(Math.PI * Math.max(0, Math.min(1, x)));

// parts: lijst van {n, dur, depth, lock, bend, wobble, slide, bounce} of {hold}, {gone}, {stand}
export function makeScript(parts) {
  const seq = []; let t = 0, end = 1;
  for (const p of parts) {
    if (p.hold) { end = 1; seq.push({ a: t, b: (t += p.hold), hold: 1, bend: p.bend || 0, kind: p.kind }); continue; }
    if (p.gone) { seq.push({ a: t, b: (t += p.gone), gone: 1 }); continue; }
    if (p.stand) { seq.push({ a: t, b: (t += p.stand), stand: 1 }); continue; }
    for (let i = 0; i < (p.n || 1); i++) seq.push({ a: t, b: (t += p.dur || 1800), depth: p.depth ?? 0.98, lock: p.lock ?? 1, from: end, bend: p.bend || 0, wobble: p.wobble || 0, slide: p.slide || 0, down: p.down || 0.45, bounce: p.bounce || 0, kind: p.kind }), end = p.lock ?? 1;
  }
  return { seq, total: t };
}
export function sampleScript(script, t) {
  const s = script.seq.find((q) => t >= q.a && t < q.b) || script.seq.at(-1);
  if (s.gone) return null; if (s.stand) return { stand: true }; if (s.hold) return { p: 1, bend: s.bend, kind: s.kind };
  const x = (t - s.a) / (s.b - s.a), low = 1 - s.depth, d = s.down, hold = d + 0.07;
  let p = x < d ? s.from + (low - s.from) * ease(x / d) : x < hold ? low : low + (s.lock - low) * ease((x - hold) / (1 - hold));
  if (s.bounce && x > hold) p += s.bounce * Math.sin((x - hold) * 40) * 0.5;
  return { p, kind: s.kind, bend: s.bend + s.wobble * Math.sin(t / 130), slide: s.slide * x, roll: s.wobble * 0.05 * Math.sin(t / 170) };
}

function rng(seed) { let s = seed || 7; return () => ((s = (s * 16807) % 2147483647) / 2147483647) - 0.5; }
// Hoe ver de telefoon achterover leunt, maakt voor de 3D-punten van het echte model bijna niets uit: die gaan uit van de lijn naar je lichaam. Alleen het beeld zelf schuift. Zo is het gemeten, zo doen we het na.
// Van voren ziet het echte model je lichaam zo'n 14 graden steiler dan je ligt (gemeten met een 3D-persoon en een telefoon op de grond). Hangt de camera hoger, dan niet. Dat doen we na, anders test je iets wat in het echt niet voorkomt.
const STEEPER = 14, clamp01 = (x) => Math.max(0, Math.min(1, x));
const DEF = { yaw: 0, height: 0.45, dist: 2.6, aspect: 0.75, noise: 0.004, arm: 1, legs: 1, width: 1, flare: 0.6, shake: 0, light: 1, glitch: 0 };
// opt: yaw 0 = van opzij, 90 = recht van voren; height en dist van de camera in meters; arm/legs/width: lichaamsverhoudingen;
// lean: de telefoon staat tegen iets aan en leunt zoveel graden naar achteren (min: voorover). Zonder lean kijkt de camera recht naar je lichaam.
// light 1 = goed, 0,3 = schemer; shake = trillende camera; glitch = kans per beeld op een foute herkenning.
export class Sim {
  constructor(opt = {}) { this.o = { ...DEF, ...opt }; this.r = rng(this.o.seed || 7); }
  frame(state, t = 0) {
    const o = this.o, r = this.r; if (!state) return { lm: null, world: null };
    const P = state.stand ? this.standing() : this.body(state), hip = [(P[23][0] + P[24][0]) / 2, (P[23][1] + P[24][1]) / 2, 0];
    // Camera kijkt naar het midden van het lichaam.
    const at = state.stand ? [0.7, 0.9, 0] : [0.78, 0.3, 0], y = (o.yaw * Math.PI) / 180, eye = [at[0] + Math.sin(y) * o.dist, o.height, -Math.cos(y) * o.dist];
    const n = (v) => { const l = Math.hypot(...v); return v.map((x) => x / l); }, X = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
    const g = n([at[0] - eye[0], o.lean == null ? at[1] - eye[1] : 0, at[2] - eye[2]]), k = ((o.lean || 0) * Math.PI) / 180, f = [g[0] * Math.cos(k), g[1] * Math.cos(k) + Math.sin(k), g[2] * Math.cos(k)], right = n(X([0, 1, 0], f)), up = X(f, right), F = n([at[0] - eye[0], at[1] - eye[1], at[2] - eye[2]]), UP = X(F, right), foc = o.zoom || (o.yaw > 60 ? 0.95 : 0.62) * (o.aspect > 1 ? 1.35 : 1.0);
    const sx = o.shake * 0.02 * (Math.sin(t / 90) + Math.sin(t / 47)), sy = o.shake * 0.02 * Math.cos(t / 71), noise = o.noise * (1 + (1 - o.light) * 4), G = () => (r() + r() + r()) * 0.8;
    const st = ((STEEPER * Math.PI) / 180) * clamp01((Math.sin(y) - 0.8) / 0.2) * clamp01((0.8 - o.height) / 0.4) * (state.stand ? 0 : 1), cs = Math.cos(st), sn = Math.sin(st), lm = [], world = [], bad = o.glitch && r() + 0.5 < o.glitch;
    for (let i = 0; i < 33; i++) {
      let p = P[i] || P[0]; if (bad && i >= 11 && i <= 16) p = [p[0] + r() * 0.9, p[1] + r() * 0.9, p[2]];
      const d = [p[0] - eye[0], p[1] - eye[1], p[2] - eye[2]], z = Math.max(0.3, dot(d, f)), u = 0.5 * o.aspect + (foc * dot(d, right)) / z + sx, v = 0.5 - (foc * dot(d, up)) / z + sy, q = [p[0] - hip[0], p[1] - hip[1], p[2] - hip[2]];
      // De arm en het been aan de andere kant zijn van opzij half verborgen.
      const far = i > 10 && Math.abs(p[2]) > 0.02 && p[2] * Math.cos(y) > 0 && Math.abs(Math.cos(y)) > 0.55, back = Math.abs(Math.cos(y)) < 0.35 && i > 24, vis = (far ? 0.55 : back ? 0.35 : 0.97) * (0.55 + 0.45 * o.light);
      lm.push([u / o.aspect + G() * noise, v + G() * noise, z, Math.max(0, Math.min(1, vis + r() * 0.05))]);
      const wy = -dot(q, UP), wz = dot(q, F); world.push([dot(q, right) + G() * noise * 2, wy * cs + wz * sn + G() * noise * 2, wz * cs - wy * sn + G() * noise * 2.5]);
    }
    return { lm, world };
  }
  body({ p, bend = 0, slide = 0, roll = 0, kind = '' }) {
    const o = this.o, b = kind ? kneelPose(p, kind) : bodyPose(p, bend), w = 0.19 * o.width, P = {}, set = (l, q, z) => { P[l] = [q[0], q[1], -z]; P[l + 1] = [q[0], q[1], z]; };
    const hand = [b.wrist[0] + slide * 0.5, b.wrist[1]], hw = w * 1.15, U = 0.3 * o.arm, F = 0.27 * o.arm, lift = (o.arm - 1) * 0.55; // langere armen: het lichaam komt hoger
    const S = [b.shoulder[0], b.shoulder[1] + lift * (kind ? (b.shoulder[1] > 0.3 ? (b.shoulder[1] - 0.3) / (TOP - FLOOR) : 0) : Math.max(0, Math.min(1, p)))];
    for (const [side, i] of [[-1, 11], [1, 12]]) {
      const s = [S[0], S[1] + side * roll, side * w], h = [hand[0], hand[1], side * hw], v = [h[0] - s[0], h[1] - s[1], h[2] - s[2]], D = Math.min(U + F - 0.0005, Math.hypot(...v)), e = v.map((x) => x / Math.hypot(...v));
      const a = (U * U - F * F + D * D) / (2 * D), k = Math.sqrt(Math.max(0, U * U - a * a)); // elleboog wijst schuin naar achteren en buiten
      let q = [-(1 - o.flare), 0.15, side * o.flare]; const c = q[0] * e[0] + q[1] * e[1] + q[2] * e[2]; q = q.map((x, j) => x - e[j] * c); const l = Math.hypot(...q);
      P[i] = s; P[i + 2] = [s[0] + e[0] * a + (q[0] / l) * k, s[1] + e[1] * a + (q[1] / l) * k, s[2] + e[2] * a + (q[2] / l) * k]; P[i + 4] = h; P[i + 6] = P[i + 8] = [h[0] + 0.07, 0.012, h[2]]; P[i + 10] = [h[0] + 0.04, 0.012, h[2] - side * 0.04];
    }
    const L = (q) => [(q[0] - b.hip[0]) * o.legs + b.hip[0], q[1]];
    set(23, b.hip, 0.12 * o.width); set(25, L(b.knee), 0.11); set(27, L(b.ankle), 0.1); set(29, L(b.ankle), 0.1); set(31, L(b.toe), 0.1);
    for (let i = 0; i < 11; i++) P[i] = [b.head[0] + (i > 6 ? -0.02 : 0.05), b.head[1] + lift, i === 0 ? 0 : (i % 2 ? -1 : 1) * 0.06];
    return P;
  }
  standing() {
    const J = { 11: [0.7, 1.43, 0.19], 13: [0.72, 1.14, 0.24], 15: [0.75, 0.88, 0.25], 17: [0.75, 0.8, 0.25], 19: [0.75, 0.8, 0.25], 21: [0.75, 0.82, 0.22], 23: [0.7, 0.93, 0.12], 25: [0.72, 0.5, 0.12], 27: [0.7, 0.08, 0.12], 29: [0.68, 0.05, 0.12], 31: [0.8, 0.02, 0.12] }, P = {};
    for (const [i, [x, y, z]] of Object.entries(J)) { P[+i] = [x, y, -z]; P[+i + 1] = [x, y, z]; } for (let i = 0; i < 11; i++) P[i] = [0.76, 1.62, 0]; return P;
  }
}
let plain = null;
export const simLandmarks = (state, { noise = 0.004, aspect = 0.75 } = {}, t = 0) => { if (!plain || plain.o.noise !== noise || plain.o.aspect !== aspect) plain = new Sim({ noise, aspect }); return plain.frame(state, t); };

// Bewegingen voor het testlab in de app en de testbank.
export const MOVES = {
  good: { name: ['Nette push-ups', 'Clean push-ups'], parts: [{ n: 5, dur: 1900 }], want: 5 },
  half: { name: ['Niet diep genoeg', 'Not deep enough'], parts: [{ n: 5, dur: 1500, depth: 0.27 }], want: 0 },
  lock: { name: ['Armen niet gestrekt', 'Arms not extended'], parts: [{ n: 6, dur: 1500, lock: 0.72 }, { hold: 400 }], want: [0, 1] },
  fast: { name: ['Snel maar volledig', 'Fast but full'], parts: [{ n: 8, dur: 800 }], want: 8 },
  tooFast: { name: ['Te snel', 'Too fast'], parts: [{ n: 8, dur: 340 }], want: [0, 1] },
  slow: { name: ['Heel langzaam', 'Very slow'], parts: [{ n: 3, dur: 4200 }], want: 3 },
  sag: { name: ['Heupen zakken door', 'Hips sagging'], parts: [{ n: 4, dur: 1800, bend: 2 }], want: 4, cue: 'back_straight', hips: 1 },
  pike: { name: ['Heupen te hoog', 'Hips too high'], parts: [{ n: 4, dur: 1800, bend: -2 }], want: 4, cue: 'hips', hips: 1 },
  wobble: { name: ['Wiebelen', 'Wobbling'], parts: [{ n: 4, dur: 2000, wobble: 1.6 }], want: 4 },
  kneel: { name: ['Op handen en knieën', 'On hands and knees'], parts: [{ hold: 700, kind: 'kneel' }, { n: 5, dur: 1700, kind: 'kneel' }], want: 0, side: 1 },
  heels: { name: ['Zittend voorover buigen', 'Sitting and bowing'], parts: [{ hold: 700, kind: 'heels' }, { n: 5, dur: 1700, kind: 'heels' }], want: 0, side: 1 },
  knees: { name: ['Push-up op je knieën', 'Push-up on your knees'], parts: [{ hold: 700, kind: 'knees' }, { n: 5, dur: 1800, kind: 'knees' }], want: 0, side: 1 }, // side: recht van voren zie je je knieën niet, dus dan valt er niets over te zeggen. hips: staat de telefoon voor je op de grond, dan geldt dat ook voor je heupen
  gone: { name: ['Even uit beeld', 'Briefly out of view'], parts: [{ n: 2, dur: 1700 }, { gone: 2500 }, { hold: 900 }, { n: 2, dur: 1700 }], want: 4 },
  blink: { name: ['Beeld hapert', 'Picture stutters'], parts: [{ n: 5, dur: 1900 }], want: 5, drop: 0.25 },
  plank: { name: ['Alleen planken', 'Just planking'], parts: [{ hold: 7000 }], want: 0 },
  stand: { name: ['Staan', 'Standing'], parts: [{ stand: 5000 }], want: 0 },
};
