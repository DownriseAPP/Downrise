// Seizoensdoelen: drie per maand, sinds het seizoen van januari 2027. Elk gehaald doel is een ster op je medaille van dat seizoen. Alle drie: een kist.
// Geen XP en geen rankpunten, zodat ranks alleen over je trainingen gaan. Het derde doel past bij wat jij normaal doet en ligt vast vanaf je eerste dag van de maand.
export const SEASON_GOALS = {
  days: { icon: 'calendar-check', name: ['Train op 12 dagen', 'Train on 12 days'], sub: ['Drie keer per week is genoeg', 'Three times a week is enough'] },
  form: { icon: 'ruler', name: ['8 dagen met score 80', '8 days with a score of 80'], sub: ['Gemiddeld over de dag, met minstens 10 push-ups', 'Average for the day, with at least 10 push-ups'] },
  more: { icon: 'dumbbell', name: ['Jouw aantal push-ups', 'Your number of push-ups'], sub: ['Iets meer dan je normaal in een maand doet', 'A little more than you normally do in a month'] },
};
export const SEASON_FROM = '2027-01';
export const CHEST_TIER = 1;
export const FORM = 80;
const tens = (n) => Math.round(n / 10) * 10;
export const seasonStart = (fit) => ({ days: [0, 12], form: [0, 8], more: [0, fit?.known ? Math.max(150, Math.min(6000, tens(fit.week * 4.35 * 1.05))) : 300] });
// Na elke training die meetelt. Geeft de doelen die nu net gehaald zijn.
export function seasonStep(g, { days, form, reps }) { const was = starsOf(g); g.days[0] = days; if (form) g.form[0]++; g.more[0] += reps; return Object.keys(g).filter((k) => g[k][0] >= g[k][1] && !was.includes(k)); }
export const starsOf = (g) => (g ? Object.keys(g).filter((k) => g[k][0] >= g[k][1]) : []);
