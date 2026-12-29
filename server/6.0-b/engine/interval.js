// Intervaltraining zoals op een loopband: blokken met een eigen snelheid volgen elkaar vanzelf op.
// Snelheid is in push-ups per minuut. Je stelt je snelste tempo in; de zones zijn daar een deel van.
export const ZONES = [
  { name: ['Rust', 'Rest'], f: 0, h: 0.1, color: '#5d6963' }, { name: ['Rustig', 'Easy'], f: 0.6, h: 0.38, color: '#7cc4ff' }, { name: ['Stevig', 'Steady'], f: 0.8, h: 0.58, color: '#39ff6a' }, { name: ['Snel', 'Fast'], f: 1, h: 0.78, color: '#ffc53d' }, { name: ['Max', 'Max'], f: 1.2, h: 1, color: '#ff6a78' },
];
export const SPEED = { min: 6, max: 50 };
const OWN = { work: 20, rest: 20, rounds: 8 };
const times = (n, l) => Array.from({ length: n }, () => l).flat();
export const PROGRAMS = {
  hills: { icon: 'mountain', name: ['Heuvels', 'Hills'], text: ['Steeds sneller naar de top, en weer terug', 'Faster and faster to the top, then back down'], blocks: [[1, 30], [0, 15], [2, 30], [0, 20], [3, 25], [0, 25], [4, 20], [0, 30], [3, 25], [0, 25], [2, 30], [0, 20], [1, 30]] },
  switch: { icon: 'wind', name: ['Wisseltempo', 'Tempo switch'], text: ['Rustig beginnen, versnellen, uitrusten', 'Start easy, speed up, rest'], blocks: times(6, [[1, 15], [3, 12], [0, 25]]) },
  sprint: { icon: 'zap', name: ['Sprints', 'Sprints'], text: ['Kort en snel, met veel rust', 'Short and fast, with plenty of rest'], blocks: times(8, [[4, 12], [0, 30]]) },
  pyramid: { icon: 'trending-up', name: ['Piramide', 'Pyramid'], text: ['De blokken worden langer en dan weer korter', 'Blocks get longer, then shorter again'], blocks: [[3, 10], [0, 10], [3, 20], [0, 20], [2, 30], [0, 30], [2, 40], [0, 40], [2, 30], [0, 30], [3, 20], [0, 20], [3, 10]] },
  tabata: { icon: 'timer', name: ['Tabata', 'Tabata'], text: ['20 seconden aan, 10 seconden rust, acht keer', '20 seconds on, 10 seconds rest, eight times'], blocks: times(8, [[2, 20], [0, 10]]) },
  own: { icon: 'sliders-horizontal', name: ['Eigen interval', 'Custom interval'], text: ['Kies zelf je tijden en rondes', 'Pick your own times and rounds'] },
};
const clamp = (x, a, b) => Math.max(a, Math.min(b, Math.round(+x || 0)));
export const cleanOwn = (o) => ({ work: clamp(o?.work ?? OWN.work, 5, 120), rest: clamp(o?.rest ?? OWN.rest, 0, 180), rounds: clamp(o?.rounds ?? OWN.rounds, 2, 20) });
// Rust op het eind heeft geen zin: daar is de training klaar.
export function blocksOf(id, own) {
  const o = cleanOwn(own), l = id === 'own' ? times(o.rounds, o.rest ? [[3, o.work], [0, o.rest]] : [[3, o.work], [1, o.work]]) : (PROGRAMS[id] || PROGRAMS.hills).blocks; return l.at(-1)[0] ? l : l.slice(0, -1);
}
export const paceOf = (zone, speed) => (zone ? Math.max(4, Math.round(speed * ZONES[zone].f)) : 0);
export const speedFor = (max) => clamp((max || 10) * 0.75, 8, 36);
export function plan(blocks, speed) { let secs = 0, reps = 0; for (const [z, s] of blocks) { secs += s; reps += (paceOf(z, speed) * s) / 60; } return { secs, reps: Math.round(reps) }; }
// Hoe goed volgde je het tempo? Extra snel in het ene blok maakt een gemist blok niet goed.
export function held(iv) { let want = 0, got = 0; for (const [z, , t, n] of iv || []) if (z) { want += t; got += Math.min(n, t); } return want >= 1 ? Math.min(1, got / want) : null; }
// Volgende keer: iets sneller als je alles bijhield, rustiger als het te hard ging.
export function nextSpeed(list, id, max) {
  const w = (list || []).filter((x) => x.mode === 'interval' && x.cfg?.prog === id && x.done && x.cfg.iv).sort((a, b) => a.start - b.start).at(-1); if (!w) return speedFor(max);
  const h = held(w.cfg.iv); return clamp(w.cfg.ppm + (h == null ? 0 : h >= 0.95 ? 1 : h < 0.7 ? -2 : 0), SPEED.min, SPEED.max);
}
