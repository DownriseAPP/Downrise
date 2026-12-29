// Persoonlijke doelen die je zelf stelt, met een einddatum. Ze geven bewust geen XP: anders kun je jezelf makkelijke doelen geven en zo XP verzamelen.
// Een doel van 30, 60 of 90 dagen begint bij wat je nu kunt (base) en loopt in een rechte lijn naar je einddoel. Zo zie je elke dag of je op schema ligt.
import { addDays, dayNum, weekStart } from './rules.js';
// Zoveel kan je langste set in vier weken groeien, afhankelijk van wat je al kunt: [tot, deel]. Een beginner groeit sneller dan iemand die al honderd haalt.
export const GROW = [[8, 0.5], [15, 0.3], [25, 0.2], [40, 0.13], [65, 0.09], [100, 0.06], [Infinity, 0.04]];
export const TARGETS = {
  total: { icon: 'mountain', name: ['Push-ups in totaal', 'Push-ups in total'], unit: ['push-ups', 'push-ups'], min: 50, max: 100000, step: 50 },
  set: { icon: 'zap', name: ['Zoveel op rij', 'That many in a row'], unit: ['op rij', 'in a row'], min: 5, max: 250, step: 1 },
  days: { icon: 'calendar-check', name: ['Trainingsdagen', 'Training days'], unit: ['trainingsdagen', 'training days'], min: 2, max: 365, step: 1 },
  week: { icon: 'calendar-range', name: ['Een sterke week', 'One strong week'], unit: ['in één week', 'in one week'], min: 20, max: 7000, step: 5, long: true },
  score: { icon: 'ruler', name: ['Betere techniek', 'Better technique'], unit: ['techniekscore', 'technique score'], min: 50, max: 99, step: 1, long: true },
};
export const LENGTHS = [7, 14, 30, 60, 90], LONG = 30, OF = 5; // OF: je techniekcijfer is het gemiddelde van je laatste vijf trainingsdagen
export const lenOf = (t) => dayNum(t.until) - dayNum(t.from) + 1, isLong = (t) => t.base != null && lenOf(t) >= LONG;
export const cleanTarget = (t) => ({ id: String(t.id).slice(0, 40), kind: TARGETS[t.kind] ? t.kind : 'total', n: Math.max(1, Math.min(1e5, t.n | 0)), from: t.from, until: t.until, ...(Number.isFinite(t.base) && { base: Math.max(0, Math.min(1e5, Math.round(t.base))) }) });

const mean = (l) => (l.length ? l.reduce((a, b) => a + b, 0) / l.length : 0), on = (S, a, b) => { const l = []; for (let d = a; d <= b; d = addDays(d, 1)) { const q = S.byDay[d]; if (q?.reps) l.push([d, q]); } return l; };
const form = (l) => { const n = l.reduce((a, [, q]) => a + q.sn, 0); return n ? l.reduce((a, [, q]) => a + q.scoreSum, 0) / n : 0; };
// De stand per dag: [dag, waarde]. Alleen dagen waarop er iets veranderde.
export function trace(t, S, end = t.until < S.today ? t.until : S.today) {
  const out = [], base = t.base || 0, wk = {}; let v = ['total', 'days'].includes(t.kind) ? 0 : base; const all = on(S, t.from, end);
  all.forEach(([d, q], i) => { if (t.kind === 'total') v += q.reps; else if (t.kind === 'days') v++; else if (t.kind === 'set') v = Math.max(v, q.best); else if (t.kind === 'week') { const k = weekStart(d); wk[k] = (wk[k] || 0) + q.reps; v = Math.max(v, wk[k]); } else if (i + 1 >= OF) v = form(all.slice(i + 1 - OF, i + 1)); out.push([d, v]); }); return out;
}
// Waar je op deze dag zou moeten zitten als het gelijkmatig ging.
export const wanted = (t, day) => { const b = ['total', 'days'].includes(t.kind) ? 0 : t.base || 0, k = Math.max(0, Math.min(1, (dayNum(day) - dayNum(t.from) + 1) / lenOf(t))); return b + (t.n - b) * k; };
// Stand van een doel, uit dezelfde dagcijfers als al het andere. done = dag waarop het is gehaald. p = hoe ver je bent, van je begin tot je einddoel.
export function targetState(t, S) {
  const l = trace(t, S), hit = l.find(([, v], i) => v >= t.n && (t.kind !== 'score' || i + 1 >= OF)), done = hit?.[0] || null, sum = ['total', 'days'].includes(t.kind), cur = done ? t.n : l.length ? l.at(-1)[1] : sum || t.base == null ? 0 : t.base, b = sum ? 0 : t.base || 0;
  const left = Math.max(0, dayNum(t.until) - dayNum(S.today) + 1), len = lenOf(t), past = Math.max(1, Math.min(len, dayNum(S.today) - dayNum(t.from) + 1)), real = t.kind === 'set' && t.base == null, must = b + ((t.n - b) * (past - 1)) / len, gap = cur - must, step = (t.n - b) / len;
  // Een record groeit in sprongen en niet elke dag een beetje. Daarom mag je bij op rij, week en techniek ongeveer tien dagen achterlopen voordat we er iets van zeggen.
  const slack = sum ? 0 : step * 10; return { ...t, cur: Math.min(cur, t.n), done, left, failed: !done && t.until < S.today, need: sum ? Math.ceil((t.n - cur) / Math.max(1, left)) : 0, p: Math.max(0, Math.min(1, (cur - b) / Math.max(1, t.n - b))), onTrack: real || gap >= -slack, ahead: !real && gap > Math.max(slack, step * 4), trained: l.length };
}

// ---- Het voorstel van de coach voor een langer doel. Uitgangspunt is wat je de laatste weken echt deed, nooit een vast getal. ----
export function propose(S, kind, len) {
  const T = S.today, A = S.fit || {}, back = on(S, addDays(T, -27), T), few = back.length < 3, months = len / 30, often = few ? 3 : Math.max(1, A.freq || 0), k = often >= 3 ? 1 : often >= 2 ? 0.75 : 0.5, r5 = (x) => Math.max(5, Math.round(x / 5) * 5);
  if (kind === 'set') {
    const top = back.map(([, q]) => q.best).sort((a, b) => b - a).slice(0, 3), base = Math.max(1, Math.round(few ? Math.max(S.bestSet || 0, ...top, 3) : mean(top))); let m = base; for (let left = months; left > 0; left -= 1) m *= 1 + GROW.find(([to]) => m < to)[1] * k * Math.min(1, left);
    const n = Math.max(5, base + Math.max(1, Math.round(m - base))); return { n, base, why: [`Je langste sets zitten rond de ${base}. Met ongeveer ${Math.round(often)} trainingen per week is ${n} in ${len} dagen haalbaar.`, `Your longest sets are around ${base}. With about ${Math.round(often)} workouts a week, ${n} in ${len} days is within reach.`] };
  }
  if (kind === 'week') {
    const w = []; for (let i = 0; i < 4; i++) { const a = addDays(weekStart(T), -7 * i); w.push(on(S, a, addDays(a, 6)).reduce((s, [, q]) => s + q.reps, 0)); } const base = Math.round(Math.max(...w, A.week || 0, 20)), g = 0.15 * months * (base >= 1300 ? 0.4 : base >= 700 ? 0.6 : 1) * k, n = Math.max(r5(base * (1 + g)), r5(base) + 5);
    return { n, base, why: [`Je beste week van de laatste vier was ${base}. Dit is ongeveer ${Math.round((n / base - 1) * 100)}% erbij, rustig genoeg om vol te houden.`, `Your best week of the last four was ${base}. This adds about ${Math.round((n / base - 1) * 100)}%, gentle enough to keep up.`] };
  }
  if (kind === 'score') {
    const l = back.slice(-OF), base = Math.round(form(l) || 70), n = Math.min(97, base + Math.max(1, Math.round((base >= 90 ? 2 : base >= 80 ? 4 : 6) * (0.6 + 0.4 * months)))); return { n, base, why: [`Je laatste trainingen scoorden gemiddeld ${base}. Je doel is een gemiddelde van ${n} over vijf trainingsdagen.`, `Your latest workouts scored ${base} on average. Your goal is an average of ${n} over five training days.`] };
  }
  if (kind === 'days') { const per = Math.max(2, Math.min(5, Math.round(often + (few ? 0 : 0.6)))), n = Math.max(2, Math.round((per * len) / 7)); return { n, base: 0, why: [`Dat is ${per} keer per week, met genoeg rust ertussen.${few ? '' : ` Nu train je ongeveer ${Math.round(often)} keer.`}`, `That's ${per} times a week, with enough rest in between.${few ? '' : ` Right now you train about ${Math.round(often)} times.`}`] }; }
  const week = few ? (S.now?.goals?.daily || 20) * 4 : Math.max(20, A.week || 0), n = Math.max(50, Math.round((week * (len / 7) * 1.1) / 50) * 50); return { n, base: 0, why: [`Je doet nu ongeveer ${Math.round(week)} push-ups per week. Dit is een tiende meer dan als je zo doorgaat.`, `You do about ${Math.round(week)} push-ups a week now. This is a tenth more than if you carry on like this.`] };
}
// Is wat je zelf kiest veel zwaarder dan het voorstel? Dan zeggen we dat, maar jij beslist.
export const tooMuch = (q, n) => (q.base && n - q.base > (q.n - q.base) * 2 ? 'hard' : n <= q.base ? 'easy' : '');
