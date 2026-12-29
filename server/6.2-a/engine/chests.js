// Kisten. Je verdient ze met uitdagingen, en erin zit altijd iets dat je nergens anders krijgt. Nooit dubbel, niet te koop, en ze geven geen XP of rankpunten.
// Welke kisten je hebt volgt uit je trainingen, net als badges. Wat eruit kwam staat in je profiel onder 'box': { kist: 'soort:ding' }.
import { CHEST } from './outfit.js';
import { V54_AT } from './rules.js';
export const TIER = ['common', 'rare', 'epic', 'legendary', 'mythic'];
export const CHEST_NAME = [['Gewone kist', 'Common chest'], ['Zeldzame kist', 'Rare chest'], ['Epische kist', 'Epic chest'], ['Legendarische kist', 'Legendary chest'], ['Mythische kist', 'Mythic chest']];
export const CHEST_HOW = [['Zeven daguitdagingen in één week', 'Seven daily challenges in one week'], ['Alle drie je weekuitdagingen in één week, of alle drie je seizoensdoelen', 'All three weekly challenges in one week, or all three season goals'], ['Alle drie je maanduitdagingen, of een zware uitdaging van 14 of 30 dagen', 'All three monthly challenges, or a hard challenge of 14 or 30 days'], ['Een speciale uitdaging, Winter Warrior of de Summer Challenge', 'A special challenge, Winter Warrior or the Summer Challenge'], ['100 Day Discipline, de Ultimate Push-up Challenge, of een seizoen op Grandmaster of hoger', '100 Day Discipline, the Ultimate Push-up Challenge, or a season at Grandmaster or higher']];
export const COMMON_AT = 7, MYTHIC_RANK = 9;                             // zoveel daguitdagingen in een week, en alleen Immortal: sinds 6.1 zijn de ranks eronder beter haalbaar
// De kans per soort, te beginnen bij de soort van de kist zelf. Sinds 5.4 kan een kist je verrassen met iets beters, nooit met iets minder. Dezelfde getallen staan in de app.
export const ODDS = [[85, 13, 2], [88, 11, 1], [92, 8], [95, 5], [100]];

// Welke kist hoort bij een voltooide uitdaging? -1: geen.
export function tierFor(e, ts = Date.now()) {
  if (e.group === 'special') return ['ult', 'c100'].includes(e.key) && ts >= V54_AT ? 4 : e.d >= 2 ? 3 : 2; if (['winter', 'summer'].includes(e.key)) return 3; if (e.key === 'champ') return 2;
  if (e.group === 'two' || (e.group === 'long' && e.len >= 14)) return e.d >= 2 ? 2 : 1; return e.group === 'long' ? 1 : -1;
}
const pool = (t, have) => CHEST.filter((x) => x.rarity === TIER[t] && !have[keyOf(x)]), keyOf = (x) => `${x.slot}:${x.id}`;
// Wat er nog in een kist kan zitten: iets van zijn eigen soort, en is dat op, dan iets van een andere soort. Een gewone kist geeft alleen gewone dingen als vangnet; zijn die op, dan krijg je geen gewone kisten meer.
export function inside(t, have) { for (const k of t ? [t, t - 1, t + 1, t - 2, t + 2, t - 3, t + 3, t - 4] : [0]) if (k >= 0 && k < TIER.length) { const l = pool(k, have); if (l.length) return l; } return []; }
// Eén trekking. rnd geeft twee getallen van 0 tot 1: het eerste kiest de soort, het tweede het ding. Is de getrokken soort al op, dan geldt de soort van de kist zelf.
export function draw(c, have, r1, r2) {
  const base = inside(c.tier, have); if (!base.length) return null; let l = base, n = r1 * 100;
  if (c.ts >= V54_AT) for (const [i, p] of ODDS[c.tier].entries()) { if (n < p) { const q = pool(c.tier + i, have); if (q.length) l = q; break; } n -= p; }
  return l[Math.min(l.length - 1, Math.floor(r2 * l.length))];
}
// Legt de keuzes uit je profiel naast je kisten. Een ding zonder kist, een dubbel ding of een te zeldzaam ding telt niet.
export function opened(chests, box = {}) {
  const have = {}, by = new Map(CHEST.map((x) => [keyOf(x), x])), rank = (x) => TIER.indexOf(x.rarity);
  for (const c of chests) {
    const x = by.get(box?.[c.ref]), top = c.ts >= V54_AT ? c.tier + ODDS[c.tier].length - 1 : -1, l = inside(c.tier, have);
    c.item = x && !have[keyOf(x)] && l.length && (rank(x) <= top || l.some((y) => rank(y) >= rank(x))) ? keyOf(x) : null; if (c.item) have[c.item] = c.ts;
  }
  for (const c of chests) c.none = !c.item && !inside(c.tier, have).length; // niets meer om te geven: dan staat hij ook niet te wachten
  return have;
}
export const itemOf = (key) => CHEST.find((x) => keyOf(x) === key) || null;
