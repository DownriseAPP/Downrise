// Duels tussen vrienden. De stand komt altijd uit gevalideerde trainingen, in de app én op de server met dezelfde code.
const H = 36e5;
export const DUEL = {
  versus: { icon: 'swords', name: ['Meeste push-ups', 'Most push-ups'], text: ['Wie doet er de meeste binnen de gekozen dagen?', 'Who does the most within the chosen days?'] },
  day: { icon: 'clock', hours: 24, name: ['24 uur', '24 hours'], text: ['Wie doet er de meeste in 24 uur? De klok start zodra je vriend aanneemt.', 'Who does the most in 24 hours? The clock starts when your friend accepts.'] },
  race: { icon: 'flag', hours: 168, name: ['Race', 'Race'], text: ['Wie haalt als eerste het aantal?', 'Who reaches the number first?'] },
  minute: { icon: 'zap', hours: 24, span: 600, name: ['60 seconden', '60 seconds'], text: ['Allebei precies één poging van 60 seconden, binnen 24 uur. Je ziet de score van de ander pas na je eigen beurt.', 'One attempt of 60 seconds each, within 24 hours. You see the other score only after your own turn.'] },
  sprint: { icon: 'timer', hours: 72, span: 3000, name: ['5 minuten', '5 minutes'], text: ['Wie doet er de meeste binnen 5 minuten? Je beste poging in 3 dagen telt.', 'Who does the most within 5 minutes? Your best attempt in 3 days counts.'] },
  live: { icon: 'radio', hours: 1, name: ['Live duel', 'Live duel'], text: ['Tegelijk push-ups doen. Je ziet elkaars stand terwijl je bezig bent.', 'Do push-ups at the same time. You see each other’s score while you go.'] },
  coop: { icon: 'handshake', name: ['Samen', 'Together'], text: ['Haal met z’n tweeën één doel.', 'Reach one goal together.'] },
};
export const LIVE_SECS = [30, 60, 120], LIVE_OPEN = 10 * 6e4; // hoe lang een live duel kan duren, en hoe lang een uitnodiging geldt
// Duels waarbij ieder precies één poging heeft. Geeft de lengte in tienden van seconden.
const oneTry = (d) => (d.mode === 'minute' ? DUEL.minute.span : d.mode === 'live' ? (d.n || 60) * 10 : 0);
export const timed = (mode) => !!DUEL[mode]?.hours;

// Meeste geldige herhalingen binnen een venster (in tienden van seconden).
export function windowBest(r, span) {
  const t = (r || []).filter((x) => x[3]).map((x) => x[0]); let a = 0, best = 0;
  for (let b = 0; b < t.length; b++) { while (t[b] - t[a] > span) a++; best = Math.max(best, b - a + 1); }
  return best;
}
// {n: aantal, t: tijdstip waarop de race gehaald is}
export function duelScore(d, workouts, competes) {
  const out = { n: 0, t: 0 }; if (d.reply !== 'yes') return out;
  const from = d.at || 0, till = from + (DUEL[d.mode]?.hours || 0) * H;
  // Eén poging telt: de eerste training die voor dit duel is gestart, en daarvan alleen de afgesproken tijd.
  if (oneTry(d)) { const w = workouts.filter((x) => x.cfg?.duel === d.id && x.start >= from - 5000 && x.start <= till && competes(x)).sort((a, b) => a.start - b.start)[0]; if (w) { out.n = (w.r || []).filter((x) => x[3] && x[0] <= oneTry(d)).length; out.t = w.end; } return out; }
  for (const w of workouts) {
    if (!competes(w)) continue;
    if (!timed(d.mode)) { if (w.day >= d.start && w.day <= d.end) out.n += w.reps | 0; continue; }
    if (!from || w.end < from || w.start > till) continue;
    // Alleen herhalingen binnen de duelperiode tellen, ook als de training eerder begon.
    const r = (w.r || []).filter((x) => { const t = w.start + x[0] * 100; return x[3] && t >= from && t <= till; });
    if (d.mode === 'sprint') { out.n = Math.max(out.n, windowBest(r, DUEL.sprint.span)); continue; }
    for (const x of r) { out.n++; if (d.mode === 'race' && out.n === d.n) out.t = w.start + x[0] * 100; }
  }
  return out;
}
export function duelState(d, me, them, now, today) {
  const end = timed(d.mode) ? (d.at || 0) + DUEL[d.mode].hours * H : 0, late = timed(d.mode) ? (d.at ? now > end : now > (d.ts || 0) + (d.mode === 'live' ? LIVE_OPEN : 7 * 24 * H)) : today > d.end;
  const met = d.mode === 'coop' ? me.n + them.n >= d.n : d.mode === 'race' ? !!(me.t || them.t) : oneTry(d) ? !!(me.t && them.t) : false;
  const state = d.reply === 'no' ? 'declined' : d.reply !== 'yes' ? (late ? 'expired' : 'open') : late || ((d.mode === 'race' || oneTry(d)) && met) ? 'over' : 'on';
  let won = false, draw = false;
  if (d.mode === 'coop') won = met && d.reply === 'yes';
  else if (state === 'over') { if (d.mode === 'race' && met) won = !!me.t && (!them.t || me.t < them.t); else { won = me.n > them.n; draw = me.n === them.n; } }
  return { state, won, draw, met, until: end };
}
