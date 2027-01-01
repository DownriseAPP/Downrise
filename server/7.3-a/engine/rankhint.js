// Hoeveel push-ups je ongeveer per trainingsdag doet om een rank te halen, met een goede techniek (85) en je dagdoel gehaald. Voor de ranks vanaf 1 januari 2027.
// Uitgerekend door vier maanden trainen te simuleren met de echte rekenkern; tests/v61.mjs rekent het na. Het is een richtlijn, geen belofte: wie meer uitdagingen doet, komt er met minder.
export const PER_DAY = { 5: [0, 5, 10, 15, 100, 150, 200, 250, 325, 400], 6: [0, 5, 8, 10, 50, 100, 125, 150, 225, 300] };
// Hoeveel punten je op je laatste trainingsdagen gemiddeld haalde, en hoeveel trainingsdagen het dan nog duurt.
export function rpPace(S, need) {
  const l = Object.entries(S.byDay).filter(([, d]) => d.comp > 0).slice(-10).map(([, d]) => d.rp || 0); if (l.length < 3) return null;
  const per = l.reduce((a, v) => a + v, 0) / l.length; return per >= 1 ? { per: Math.round(per), days: Math.max(1, Math.ceil(need / per)) } : null;
}
// XP per week, van maandag tot en met zondag. De laatste is deze week.
export function xpWeeks(S, n, weekStart, addDays) {
  const w0 = weekStart(S.today), out = Array.from({ length: n }, (_, i) => ({ from: addDays(w0, -7 * (n - 1 - i)), xp: 0 })), at = Object.fromEntries(out.map((w) => [w.from, w]));
  for (const [d, q] of Object.entries(S.byDay)) { const w = at[weekStart(d)]; if (w) w.xp += q.xp || 0; } return out;
}
