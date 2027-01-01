// Randen om je profielfoto: welke er zijn, wanneer je ze hebt en welke anderen te zien krijgen.
import { TIERS, tierOf } from './rules.js';
import { MILES, bestSeason } from './prizes.js';
// Levelranden: één per titel, vrijgespeeld op het level waar die titel begint.
export const FRAMES = [['Geen rand', 'No frame'], ['Sporttape', 'Sports tape'], ['Springtouw', 'Jump rope'], ['Atletiekbaan', 'Running track'], ['Stekelschild', 'Spiked shield'], ['Hartslag', 'Heartbeat'], ['Lauwerkrans', 'Laurel wreath'], ['Meesterband', 'Master belt'], ['Vleugels', 'Wings'], ['Kroon', 'Crown'], ['Titanenhelm', 'Titan helmet'], ['Legende', 'Legend']];
// Zeldzaamheid van de levelranden, van laag naar hoog.
const FRAME_RARITY = ['common', 'common', 'uncommon', 'uncommon', 'rare', 'rare', 'epic', 'epic', 'legendary', 'legendary', 'mythic', 'mythic'];
// Randen die met je meegroeien. at: de grenzen waarop hij een trap mooier wordt.
export const SPECIALS = {
  season: { rarity: 'common', name: ['Seizoenen', 'Seasons'], at: [0], of: () => 0, how: ['Voor iedereen. Wisselt vanzelf mee met winter, lente, zomer en herfst.', 'For everyone. Changes by itself with winter, spring, summer and autumn.'] },
  mile: { rarity: 'epic', name: ['Mijlpaal', 'Milestone'], at: MILES, of: (x) => x.level, how: ['Vanaf level 10. Op 25, 50, 75, 100, 125 en 150 komt er een schijf bij en wordt hij van beter metaal.', 'From level 10. At 25, 50, 75, 100, 125 and 150 you gain a plate and a better metal.'] },
  champ: { rarity: 'legendary', name: ['Seizoenskampioen', 'Season Champion'], at: [3, 4, 5, 6, 7, 8, 9], of: (x) => bestSeason(x.box), how: ['Voor wie een seizoen afsluit op Gold of hoger. Toont voor altijd je beste seizoen.', 'For finishing a season at Gold or higher. Shows your best season forever.'] },
  fifty: { rarity: 'epic', name: ['Halve Eeuw', 'Half Century'], at: [50], of: (x) => x.level, how: ['Bijzondere beloning voor level 50.', 'Special reward for level 50.'] },
  streak: { rarity: 'rare', name: ['Streakvuur', 'Streak fire'], at: [7, 30, 100], of: (x) => x.streak, how: ['Vanaf 7 dagen streak. Op 30 en 100 dagen worden de vlammen heter.', 'From a 7 day streak. The flames get hotter at 30 and 100 days.'] },
  rank: { rarity: 'uncommon', name: ['Rankrand', 'Rank frame'], at: [1, 2, 3, 4, 5, 6, 7, 8, 9], of: (x) => x.rank, how: ['Vanaf Bronze. Toont altijd je rank van dit moment.', 'From Bronze. Always shows your current rank.'] },
  total: { rarity: 'uncommon', name: ['Halter', 'Barbell'], at: [1000, 5000, 10000, 50000], of: (x) => x.total, how: ['Vanaf 1.000 push-ups. Op 5.000, 10.000 en 50.000 komt er een schijf bij.', 'From 1,000 push-ups. You gain a plate at 5,000, 10,000 and 50,000.'] },
  pure: { won: 1, rarity: 'epic', ach: 'spForm', name: ['Waterpas', 'Spirit Level'], at: [1], of: (x) => (x.ach?.spForm ? 1 : 0), how: ['Alleen voor wie de uitdaging Pure Form heeft gehaald.', 'Only for those who completed the Pure Form challenge.'] },
  days: { won: 1, rarity: 'mythic', ach: 'sp100', name: ['Honderd Dagen', 'Hundred Days'], at: [1], of: (x) => (x.ach?.sp100 ? 1 : 0), how: ['Alleen voor wie de uitdaging 100 Day Discipline heeft gehaald.', 'Only for those who completed the 100 Day Discipline challenge.'] },
  forge: { won: 1, rarity: 'legendary', ach: 'spVol', name: ['Gloeiend IJzer', 'Red-Hot Iron'], at: [1], of: (x) => (x.ach?.spVol ? 1 : 0), how: ['Alleen voor wie de uitdaging Elite Volume heeft gehaald.', 'Only for those who completed the Elite Volume challenge.'] },
  ult: { won: 1, rarity: 'mythic', ach: 'spUlt', name: ['Stormkroon', 'Storm Crown'], at: [1], of: (x) => (x.ach?.spUlt ? 1 : 0), how: ['Alleen voor wie de Ultimate Push-up Challenge heeft gehaald.', 'Only for those who completed the Ultimate Push-up Challenge.'] },
};
// Randen uit een kist: je hebt ze als ze uit een van jouw kisten kwamen.
for (const [id, name, tier] of [['chalk', ['Krijtlijn', 'Chalk line'], ['gewone', 'common']], ['neon', ['Neon', 'Neon'], ['zeldzame', 'rare']], ['crystal', ['IJskristal', 'Ice crystal'], ['epische', 'epic']], ['dragon', ['Drakenring', 'Dragon ring'], ['legendarische', 'legendary']], ['sun', ['Zonnevuur', 'Sunfire'], ['mythische', 'mythic']]]) SPECIALS[id] = { won: 1, box: tier[1], rarity: tier[1], name, at: [1], of: (x) => (x.box?.['frame:' + id] ? 1 : 0), how: [`Alleen uit een ${tier[0]} kist.`, `Only from a ${tier[1]} chest.`] };
export const levelFrame = (look, level) => Math.min(tierOf(level), Number.isInteger(look?.frame) ? look.frame : tierOf(level));
// 'streak:2:41' is soort, trap en getal. Leeg als je hem (nog) niet hebt; dan geldt je levelrand.
export function fxOf(id, x) { const s = Object.hasOwn(SPECIALS, String(id)) && SPECIALS[id]; if (!s) return ''; const n = Math.max(0, Math.floor(s.of(x) || 0)), k = s.at.filter((a) => n >= a).length; return k ? `${id}:${k}:${n}` : ''; }
export function readFx(t) { const [id, k, n] = String(t || '').split(':'); return Object.hasOwn(SPECIALS, id) ? { id, k: Math.max(1, Math.min(SPECIALS[id].at.length, +k || 1)), n: +n || 0 } : null; }
export const fromLevel = (i) => TIERS[i].from;
export const frameRarity = (f) => (Number.isInteger(f) ? FRAME_RARITY[f] : SPECIALS[f]?.rarity) || 'common';
