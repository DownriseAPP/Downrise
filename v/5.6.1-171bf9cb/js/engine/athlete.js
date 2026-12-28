// Hoe ver ben je op dit moment? Rekent uit je laatste vier weken één beeld van je training. Daar volgen je niveau en de zwaarte van je uitdagingen uit.
// Alleen dagen vóór de gevraagde dag tellen mee. Zo ligt een doel vast zodra de dag, week of maand begint.
import { dayNum, numDay } from './rules.js';

export const LEVELS = [['Beginner', 'Beginner'], ['Gemiddeld', 'Intermediate'], ['Gevorderd', 'Advanced'], ['Expert', 'Expert'], ['Elite', 'Elite']];
const lim = (n, a, b) => Math.max(a, Math.min(b, n)), sum = (l) => l.reduce((a, b) => a + b, 0);
const median = (l) => { const s = l.slice().sort((a, b) => a - b), m = s.length >> 1; return s.length ? (s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2) : 0; };
// Waarde op een trap: tussen twee treden loopt hij gelijkmatig op, van 0 tot 4.
const steps = (v, at) => { let a = 0; for (let i = 0; i < at.length; i++) { if (v < at[i]) return i + (v - a) / (at[i] - a); a = at[i]; } return at.length; };
const STEP = { week: [120, 300, 700, 1300], set: [12, 28, 45, 65], session: [25, 60, 110, 200], freq: [2, 3, 4.5, 6], score: [62, 74, 82, 88] };
const FROM = [1, 2.05, 2.95, 3.65];                                             // vanaf zoveel punten begint niveau 1, 2, 3 en 4

// byDay: dagcijfers uit de rekenkern. x: {best: record op rij, days: trainingsdagen ooit, goal: dagdoel, was: vorige niveau}
export function athleteAt(byDay, day, x = {}) {
  const z = dayNum(day), vol = [], best = []; let first = 28, trainings = 0, score = 0, sn = 0, clean = 0;
  for (let i = 1; i <= 28; i++) {
    const k = byDay[numDay(z - i)]?.k, n = k?.reps || 0; vol.push(n); if (!n) continue;
    first = i; best.push(k.best); trainings += k.wo.length; for (const w of k.wo) { sn += w[0]; score += w[0] * w[1]; } clean += k.clean;
  }
  const on = vol.filter((n) => n > 0), known = on.length >= 4;
  // Eén monsterdag mag niet bepalen wat je normaal doet: alles boven 2,5 keer je middelste trainingsdag telt niet mee.
  const top = Math.max(20, median(on) * 2.5), v = vol.map((n) => Math.min(n, top)), a14 = v.slice(0, 14).filter((n) => n > 0), span = x.days > on.length ? 28 : Math.max(7, on.length ? first : 7);
  const per = (len) => (sum(v.slice(0, len)) / Math.min(len, span)) * 7, w14 = per(14), w28 = per(28), week = 0.6 * w14 + 0.4 * w28, often = (len) => (vol.slice(0, len).filter((n) => n > 0).length / Math.min(len, span)) * 7;
  const real = a14.length >= 3 ? sum(a14) / a14.length : on.length ? sum(v) / on.length : 0;
  // Nog te weinig trainingen om iets te zeggen: dan je eigen dagdoel of wat je op een dag in losse sets kunt, begrensd door wat je op rij haalt.
  const ever = x.best || 0, guess = lim(Math.max(x.goal || 20, ever * 2.5), 10, Math.max(20, ever * 4 || 30)), typ = known ? real : Math.max(real, guess), freq = known ? 0.6 * often(14) + 0.4 * often(28) : 4;
  const tops = best.sort((p, q) => q - p), set = tops.length >= 3 ? tops[1] : tops.length ? Math.max(tops[0], ever * 0.8) : ever ? ever * 0.75 : 8;
  const wk = known ? week : Math.max(week, typ * freq), ses = trainings ? Math.min(sum(v) / trainings, top) : typ, avg = sn ? score / sn : 0;
  const p = { week: steps(wk, STEP.week), set: steps(set, STEP.set), session: steps(ses, STEP.session), freq: steps(freq, STEP.freq), score: avg ? steps(avg, STEP.score) : 1 };
  const pts = p.week * 0.4 + p.set * 0.2 + p.session * 0.2 + p.freq * 0.1 + p.score * 0.1;
  let level = FROM.filter((f) => pts >= f).length;
  if (x.was != null && level !== x.was) { const edge = level > x.was ? FROM[x.was] : FROM[x.was - 1]; if (Math.abs(pts - edge) < 0.1) level = x.was; } // niet elke dag heen en weer op een grens
  level = Math.min(level, Math.floor(p.week) + 1, on.length < 4 ? 1 : on.length < 8 ? 2 : 4);                                                      // op een paar trainingen ben je nog geen Expert
  const past = v.slice(14).filter((n) => n > 0), calm = known && past.length >= 4 ? sum(past) / past.length : Infinity;                                 // wat je twee tot vier weken terug op een trainingsdag deed
  // Wie snel groeit krijgt zijn doel op basis van wat hij al langer volhoudt. Zo loopt het nooit harder op dan een lichaam aankan.
  const hold = Math.min(1, calm / Math.max(1, typ)), old = sum(past), trend = known && old > 0 && span >= 21 ? sum(v.slice(0, 14)) / 2 / (old / (span - 14) * 7 || 1) : 1, w7 = sum(vol.slice(0, 7)), load = known && w28 > 0 && span >= 14 ? w7 / w28 : 1;
  // Zwaar gehad: gisteren veel meer dan normaal, of een week die ver boven je gemiddelde ligt.
  const tired = known && ((vol[0] > typ * 1.6 && vol[0] > 40) || (load > 1.5 && w7 > 100));
  // Zes dagen op rij getraind: het hersteladvies zegt dan rust. Je kunt gewoon door, maar de app vraagt die dag geen record.
  let row = 0; while (row < 28 && vol[row] > 0) row++;
  return { level, points: pts, parts: p, known, row, typ, week: wk, freq, set, best: ever, session: ses, score: avg, clean: known && sum(on) ? lim(clean / sum(on), 0, 1) : 0.6, trend, load, tired, hold, days: x.days || 0, w14, w28 };
}
