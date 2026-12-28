// Korte kalibratie: twee tellen stil in de hoge plank, dan twee rustige, diepe push-ups.
// We onthouden hoe 'gestrekt', 'diep' en 'recht' er voor dit lichaam en deze camerahoek uitzien. Er wordt geen beeld bewaard, alleen getallen.
import { readPose, isPlank, euro } from './counter.js';

export class Calibrator {
  constructor() { this.step = 'find'; this.a = euro(); this.r = euro(2.2, 4); this.hold = []; this.reps = []; this.views = {}; this.min = null; this.progress = 0; }
  // Geeft {step, progress, msg} terug; step: find → hold → reps → done.
  // wait: de camera staat nog niet goed (afstand, licht of ruimte). Dan beginnen we niet met meten.
  update(lm, world, t, aspect = 1, wait = false) {
    const p = readPose(lm, world, aspect), ok = p.seen && isPlank(p, this.step === 'reps');
    if (!ok) { if (this.step === 'hold' && t - (this.ok ?? t) > 700) { this.step = 'find'; this.hold = []; } this.msg = !p.seen ? (p.why === 'close' ? 'back' : p.why === 'far' ? 'closer' : 'lost') : p.fix || 'position'; return this.state(p); }
    this.knees = (this.knees || 0) * 0.9 + (p.kneel ? 0.1 : 0); if (this.knees > 0.5) { if (this.step !== 'find') { this.step = 'find'; this.hold = []; this.reps = []; this.min = null; this.progress = 0; } this.msg = 'knees'; return this.state(p); } // op je knieën meten geeft verkeerde maten
    this.ok = t; this.views[p.view] = (this.views[p.view] || 0) + 1; const a = this.a(p.elbow, t), r = this.r(p.reach, t);
    if (this.step === 'find') { if (!wait && a >= 132 && r > 0.82) { this.step = 'hold'; this.t0 = t; this.hold = []; } this.msg = 'position'; }
    else if (this.step === 'hold') {
      const l = this.hold; l.push([a, r, p.line]); this.msg = 'hold';
      if (Math.abs(a - l[0][0]) > 9 || a < 130) { this.hold = []; this.t0 = t; } // bewogen: opnieuw
      this.progress = Math.min(1, (t - this.t0) / 1800) * 0.4;
      if (t - this.t0 >= 1800 && l.length >= 8) { const med = (k) => { const s = l.map((x) => x[k]).filter((x) => x != null).sort((x, y) => x - y); return s.length > l.length / 2 ? s[s.length >> 1] : null; }; this.up = med(0); this.reach = med(1); this.line = med(2); this.step = 'reps'; this.min = null; }
    } else if (this.step === 'reps') {
      this.msg = this.min ? 'up' : 'down';
      if (a < this.up - 35) { if (!this.min) this.min = { a, r }; this.min.a = Math.min(this.min.a, a); this.min.r = Math.min(this.min.r, r); }
      if (this.min && a > this.up - 10) { if (this.min.r / this.reach < 0.8) { this.reps.push(this.min); this.progress = 0.4 + this.reps.length * 0.3; } else this.shallow = true; this.min = null; }
      if (this.reps.length >= 2) { this.step = 'done'; this.progress = 1; const view = Object.keys(this.views).sort((x, y) => this.views[y] - this.views[x])[0]; this.result = { view, up: Math.round(this.up * 10) / 10, down: Math.round((this.reps[0].a + this.reps[1].a) * 5) / 10, travel: Math.round((this.reps[0].r + this.reps[1].r) / 2 / this.reach * 100) / 100, line: this.line == null ? null : Math.round(this.line * 10) / 10, at: Date.now() }; }
    }
    return this.state(p);
  }
  state(p) { return { step: this.step, progress: this.progress, msg: this.msg, reps: this.reps.length, shallow: !!this.shallow, pose: p, result: this.result || null }; }
}
