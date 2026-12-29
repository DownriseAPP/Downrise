// Bevroren regels van versie 1. Alleen nog nodig om oude trainingen om te rekenen; niet meer aanpassen.
// Controleert iedere training op onmogelijke of verdachte patronen.
// void = telt nergens voor mee; compete = telt mee voor ranks en leaderboards.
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
};
const VOID = new Set(['dup', 'pace', 'mismatch', 'huge', 'future']);

export function assess(w, { prevEnd = 0, dayTotal = 0, now = Date.now(), again = false } = {}) {
  const f = [], ok = (w.r || []).filter((x) => x[3]), n = w.reps | 0, ms = w.end - w.start;
  if (!(ms > 0) || n < 0 || ok.length !== n || n * 450 > ms + 1500) f.push('mismatch');
  if (w.start > now + 3e5) f.push('future');
  if (w.start < prevEnd - 2000 || again) f.push('dup');
  if (n >= 5) {
    const d = ok.map((x) => x[1] * 10).sort((a, b) => a - b), med = d[d.length >> 1];
    if (med < 560 || (n > 30 && med < 680)) f.push('pace');
    if (n >= 20) { const m = d.reduce((a, b) => a + b, 0) / d.length, sd = Math.sqrt(d.reduce((a, b) => a + (b - m) ** 2, 0) / d.length); if (sd / m < 0.012) f.push('robot'); }
    let last = -1; if (ok.some((x) => { const bad = x[0] < last; last = x[0]; return bad; })) f.push('mismatch');
  }
  if ((w.best | 0) > 250 || n > 1200 || dayTotal + n > 2500) f.push('huge');
  if (w.seen != null && w.seen < 0.6) f.push('unseen');
  if (w.lvl === 'soft') f.push('easy');
  if (w.src === 'video') f.push('video');
  const flags = [...new Set(f)], isVoid = flags.some((x) => VOID.has(x));
  return { flags, void: isVoid, compete: !isVoid && flags.length === 0 };
}
