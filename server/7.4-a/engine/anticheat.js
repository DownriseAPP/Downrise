import { paidBest } from './row.js';
// Controleert iedere training op onmogelijke of verdachte patronen.
// void = telt nergens voor mee; hold = verdacht: wel in je geschiedenis, maar geen XP of rankpunten tot hij is goedgekeurd;
// compete = telt mee voor ranks, duels en leaderboards; xp = deel van de XP.
export const FLAG_TEXT = {
  dup: ['Al eerder geteld of overlapt met een andere training', 'Already counted or overlaps another workout'],
  pace: ['Onrealistisch snel tempo', 'Unrealistic pace'],
  mismatch: ['Aantal klopt niet met de bewegingsgegevens', "Count doesn't match the motion data"],
  huge: ['Onrealistisch aantal', 'Unrealistic count'],
  future: ['Datum ligt in de toekomst', 'Date is in the future'],
  unseen: ['Je was te vaak uit beeld', 'You were out of view too often'],
  robot: ['Herhalingen zijn onnatuurlijk gelijk', 'Reps are unnaturally identical'],
  easy: ['Getraind in de soepele stand', 'Trained in the easy setting'],
  video: ['Geteld uit een videobestand', 'Counted from a video file'],
  imported: ['Overgezet uit een bestand', 'Imported from a file'],
  late: ['Te oud om nog te controleren', 'Too old to verify'],
  clock: ['De klok van je telefoon was verzet', 'Your phone clock had been changed'],
  copy: ['Precies hetzelfde ritme als eerder', 'Exactly the same rhythm as before'],
  leap: ['Veel meer dan je ooit eerder deed', 'Far more than you ever did before'],
  rejected: ['Afgekeurd na controle', 'Rejected after review'],
};
const VOID = new Set(['dup', 'pace', 'mismatch', 'huge', 'future', 'rejected']), NO_XP = new Set(['imported']);
export const HOLD = new Set(['robot', 'copy', 'leap', 'late']);

// Twee trainingen met tot op de honderdste seconde hetzelfde ritme bestaan niet. Vanaf 8 herhalingen is dat een kopie.
// Het ritme van een training verandert nooit, dus dat berekenen we één keer per training.
const beats = new WeakMap(), rhythm = (w) => { let k = beats.get(w); if (k === undefined) { k = ''; for (const x of w.r || []) if (x[3]) k += (k && ',') + x[1]; beats.set(w, k); } return k; };
// Een kopie met overal een paar honderdsten verschil is ook een kopie. Vanaf 12 herhalingen, en alleen als ze allemaal binnen NEAR honderdsten liggen: toevallig gebeurt dat niet.
const steps = new WeakMap(), stepsOf = (w) => { let d = steps.get(w); if (!d) steps.set(w, d = rhythm(w).split(',').map(Number)); return d; };
const NEAR = 3, near = (a, b) => { for (let i = 0; i < a.length; i++) if (Math.abs(a[i] - b[i]) > NEAR) return false; return true; };

// Een filmpje dat steeds opnieuw speelt, of op een andere dag nog een keer. Dan komen dezelfde push-ups in dezelfde volgorde terug: even lang, met dezelfde rust ertussen en even diep.
// Door de camera zit er altijd wat verschil in, dus we vergelijken met hoe verschillend jouw push-ups onderling zijn. 1 = push-up na push-up net zo verschillend als anders, 0 = precies gelijk.
// Alle drie moeten onder same liggen, over minstens pairs push-ups. In 56 echte trainingen, onderling vergeleken (5.700 keer), kwam het nooit onder 0,82, en van 32.000 verzonnen eerlijke trainingen werd er geen een verdacht. Nagespeelde filmpjes lagen tussen 0,05 en 0,5; ruim de helft valt op.
const LOOP = { pairs: 14, same: 0.45, shift: 2, back: 30, floor: [2.5, 0.6, 1], rest: 60 };
const rows = new WeakMap(), rowsOf = (w) => { let d = rows.get(w); if (!d) { const ok = (w.r || []).filter((x) => x[3]); rows.set(w, d = [ok.map((x) => x[1]), ok.map((x, i) => (i ? Math.min(LOOP.rest, x[0] - ok[i - 1][0] - x[1] / 10) : 0)), ok.map((x) => x[2])]); } return d; };
function alike(A, B, k) {
  const from = Math.max(1, 1 - k), to = Math.min(A[0].length, B[0].length - k); if (to - from < LOOP.pairs) return false; let tells = 0;
  for (let q = 0; q < 3; q++) { const a = A[q], b = B[q]; let same = 0, near = 0, m = 0; for (let i = from; i < to; i++) { same += Math.abs(a[i] - b[i + k]); if (i + k + 1 < b.length) { near += Math.abs(a[i] - b[i + k + 1]); m++; } if (i + k - 1 >= 1) { near += Math.abs(a[i] - b[i + k - 1]); m++; } } near /= m; if (!(same / (to - from) <= LOOP.same * Math.max(LOOP.floor[q], near))) return false; if (near > 2 * LOOP.floor[q]) tells++; } return tells > 2; // wie ergens heel gelijkmatig in is, bewijst daar niets mee
}
const looped = new WeakMap(), loops = (w) => { let v = looped.get(w); if (v === undefined) { const d = rowsOf(w); v = false; for (let k = 3; !v && k < d[0].length - LOOP.pairs; k++) v = alike(d, d, k); looped.set(w, v); } return v; };
const pairs = new WeakMap(), again = (w, x) => { let p = pairs.get(w); if (!p) pairs.set(w, p = new WeakMap()); let v = p.get(x); if (v === undefined) { v = false; const a = rowsOf(w), b = rowsOf(x); for (let k = -LOOP.shift; !v && k <= LOOP.shift; k++) v = alike(a, b, k); p.set(x, v); } return v; };
export function copied(list) {
  const seen = new Set(), out = new Set(), by = new Map(), long = [];
  for (const w of list) if ((w.reps | 0) >= 8) {
    const k = rhythm(w); if (seen.has(k)) { out.add(w.id); continue; } seen.add(k); if (w.reps < 12) continue;
    const d = stepsOf(w), l = by.get(d.length) || []; if (l.some((x) => near(x, d))) out.add(w.id); else { l.push(d); by.set(d.length, l); }
    if (out.has(w.id)) continue; if (w.app && (loops(w) || long.slice(-LOOP.back).some((x) => again(w, x)))) out.add(w.id); else long.push(w); // alleen trainingen vanaf 7.3 (die hun versie bewaren): wat er al stond, houdt zijn XP
  } return out;
}

// Een sprong die niet bij je past: een set van meer dan 80 die ruim drie keer zo groot is als je record, na minstens 5 trainingen.
// Je kunt het zelf rechtzetten: haal binnen 30 dagen nog eens 70% ervan, en de training wordt vanzelf goedgekeurd.
export const LEAP = { min: 80, times: 3, after: 5, prove: 0.7, days: 30 };
export function leapt(list) {
  const out = new Set(); let best = 0, n = 0; const fine = list.filter((w) => (w.reps | 0) > 0 && w.src !== 'video' && !w.imp);
  for (let i = 0; i < fine.length; i++) {
    const w = fine[i], b = paidBest(w);
    if (n >= LEAP.after && b > LEAP.min && b > best * LEAP.times) {
      const ok = fine.slice(i + 1).some((x) => x.start - w.end < LEAP.days * 864e5 && x.start > w.end + 36e5 && paidBest(x) >= b * LEAP.prove);
      if (!ok) { out.add(w.id); continue; }
    }
    best = Math.max(best, b); n++;
  }
  return out;
}

// Wat de beweging zelf vertelt: aantal geldige herhalingen, de middelste duur, hoe gelijk ze zijn, en of de tijd ergens terugloopt. Hangt alleen van de training af, dus één keer rekenen is genoeg.
const moves = new WeakMap();
function motion(w) {
  let q = moves.get(w); if (q) return q; const ok = (w.r || []).filter((x) => x[3]), d = ok.map((x) => x[1] * 10).sort((a, b) => a - b), m = d.reduce((a, b) => a + b, 0) / d.length, sd = Math.sqrt(d.reduce((a, b) => a + (b - m) ** 2, 0) / d.length); let last = -1;
  q = { good: ok.length, fast: d[d.length >> 1], even: sd / m, back: ok.some((x) => { const bad = x[0] < last; last = x[0]; return bad; }), sum: d.reduce((a, b) => a + b, 0), span: ok.length ? (ok.at(-1)[0] - ok[0][0]) * 100 + ok[0][1] * 10 : 0 }; moves.set(w, q); return q;
}
export function assess(w, { prevEnd = 0, dayTotal = 0, now = Date.now(), again = false, copy = false, leap = false } = {}) {
  const f = [], { good, fast, even, back, sum, span } = motion(w), n = w.reps | 0, ms = w.end - w.start;
  if (!(ms > 0) || n < 0 || good !== n || n * 450 > ms + 1500) f.push('mismatch');
  const sets = w.sets || []; if (sets.length && ((w.best | 0) > Math.max(...sets) || sets.some((x) => !(x >= 0)))) f.push('mismatch'); // je langste set is een van je sets
  if (w.start > now + 3e5) f.push('future');
  if (w.start < prevEnd - 2000 || again) f.push('dup');
  if (n >= 5) {
    if (fast < 560 || (n > 30 && fast < 680)) f.push('pace');
    if (n >= 20 && even < 0.012) f.push('robot');
    if (back || sum > span * 1.15 + 2000) f.push('mismatch'); // samen duren ze langer dan de tijd waarin ze gedaan zijn
  }
  if ((w.best | 0) > 250 || n > 1200 || dayTotal + n > 2500) f.push('huge');
  if (w.seen != null && w.seen < 0.6) f.push('unseen');
  if (w.lvl === 'soft') f.push('easy');
  if (w.src === 'video') f.push('video');
  if (w.imp) f.push('imported'); if (w.clk) f.push('clock');
  if (copy) f.push('copy'); if (leap) f.push('leap');
  for (const x of w.sv || []) if (FLAG_TEXT[x]) f.push(x);                 // oordeel van de server gaat altijd voor
  // 'ok' zet alleen de server, nadat een beheerder de training heeft bekeken. Dat heft een verdenking op, nooit een onmogelijkheid.
  const flags = [...new Set(f)].filter((x) => !(HOLD.has(x) && (w.sv || []).includes('ok'))), isVoid = flags.some((x) => VOID.has(x)), hold = !isVoid && flags.some((x) => HOLD.has(x));
  // xp: deel van de XP dat meetelt. Verdacht of oncontroleerbaar geeft niets, soepele stand en video de helft.
  const xp = isVoid || hold || flags.some((x) => NO_XP.has(x)) ? 0 : flags.length ? 0.5 : 1;
  return { flags, void: isVoid, hold, compete: !isVoid && flags.length === 0, xp };
}
