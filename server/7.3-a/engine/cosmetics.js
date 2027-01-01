// Titels en andere dingen om je profiel eigen te maken. Alles is te verdienen, niets is te koop, en niets geeft XP of rankpunten.
// Titels volgen uit cijfers die ook op je openbare kaartje staan. Een ander kan ze dus narekenen en niemand kan er een verzinnen.
import { TIERS, tierOf } from './rules.js';
// [id, zeldzaamheid, voorwaarde, naam, uitleg, achievement die hem vrijspeelt]. x: {lv, streak, total, best, rk, md, ach}
const season = (x, rank) => (x.md || []).some((m) => m.rank >= rank && m.month >= '2027-01'); // zie prizes.js: seizoenen met de zwaardere ranks
const T = [
  ['ten', 'uncommon', (x) => x.lv >= 10, ['Op Stoom', 'Up to Speed'], ['Bereik level 10', 'Reach level 10']],
  ['steady', 'rare', (x) => x.lv >= 20, ['Stille Kracht', 'Quiet Strength'], ['Bereik level 20', 'Reach level 20']],
  ['iron', 'rare', (x) => x.lv >= 25, ['IJzeren Wil', 'Iron Will'], ['Bereik level 25', 'Reach level 25']],
  ['grind', 'rare', (x) => x.lv >= 30, ['Volhouder', 'Grinder'], ['Bereik level 30', 'Reach level 30']],
  ['floor', 'epic', (x) => x.lv >= 45, ['Vloerkoning', 'King of the Floor'], ['Bereik level 45', 'Reach level 45']],
  ['half', 'epic', (x) => x.lv >= 50, ['Halve Eeuw', 'Half Century'], ['Bereik level 50', 'Reach level 50']],
  ['engine', 'epic', (x) => x.lv >= 65, ['Motorblok', 'Engine'], ['Bereik level 65', 'Reach level 65']],
  ['living', 'legendary', (x) => x.lv >= 75, ['Levende Legende', 'Living Legend'], ['Bereik level 75', 'Reach level 75']],
  ['myth', 'legendary', (x) => x.lv >= 85, ['Mythe', 'Myth'], ['Bereik level 85', 'Reach level 85']],
  ['edge', 'legendary', (x) => x.lv >= 95, ['Laatste Etappe', 'Final Stretch'], ['Bereik level 95', 'Reach level 95']],
  ['gravity', 'mythic', (x) => x.lv >= 100, ['Baas over de Zwaartekracht', 'Gravity Boss'], ['Bereik level 100', 'Reach level 100']],
  ['beyond', 'mythic', (x) => x.lv >= 110, ['Voorbij de Top', 'Beyond the Summit'], ['Bereik level 110', 'Reach level 110']],
  ['class', 'mythic', (x) => x.lv >= 125, ['Buiten Categorie', 'Off the Charts'], ['Bereik level 125', 'Reach level 125']],
  ['forever', 'mythic', (x) => x.lv >= 150, ['Voor Altijd', 'Forever'], ['Bereik level 150', 'Reach level 150']],
  ['month', 'epic', (x) => x.streak >= 30, ['Onverzettelijk', 'Relentless'], ['Houd 30 dagen je streak vast', 'Keep a 30 day streak']],
  ['hundred', 'legendary', (x) => x.streak >= 100, ['Honderd Dagen Vuur', 'Hundred Days of Fire'], ['Houd 100 dagen je streak vast', 'Keep a 100 day streak']],
  ['tenk', 'epic', (x) => x.total >= 10000, ['Tienduizender', 'Ten Thousander'], ['Doe 10.000 push-ups', 'Do 10,000 push-ups']],
  ['fifty', 'epic', (x) => x.best >= 50, ['Vijftig op Rij', 'Fifty Straight'], ['Doe 50 push-ups in één set', 'Do 50 push-ups in one set']],
  ['medal', 'rare', (x) => (x.md || []).some((m) => m.rank >= 3), ['Seizoenswinnaar', 'Season Star'], ['Sluit een seizoen af op Gold of hoger', 'Finish a season at Gold or higher']],
  ['sdia', 'epic', (x) => season(x, 5), ['Diamanten Seizoen', 'Diamond Season'], ['Sluit een seizoen af op Diamond of hoger', 'Finish a season at Diamond or higher']],
  ['smas', 'epic', (x) => season(x, 6), ['Meesterseizoen', 'Master Season'], ['Sluit een seizoen af op Master of hoger', 'Finish a season at Master or higher']],
  ['sgm', 'legendary', (x) => season(x, 7), ['Grootmeester', 'Grandmaster'], ['Sluit een seizoen af op Grandmaster of hoger', 'Finish a season at Grandmaster or higher']],
  ['scha', 'legendary', (x) => season(x, 8), ['Uitdager van de Top', 'Top Challenger'], ['Sluit een seizoen af op Challenger of hoger', 'Finish a season at Challenger or higher']],
  ['simm', 'mythic', (x) => season(x, 9), ['Onsterfelijk', 'Immortal'], ['Sluit een seizoen af op Immortal', 'Finish a season at Immortal']],
  ['duel', 'epic', (x) => x.ach.includes('du10'), ['Duellist', 'Duelist'], ['Win 10 duels', 'Win 10 duels'], 'du10'],
  ['form', 'epic', (x) => x.ach.includes('form95'), ['Vormvast', 'Textbook Form'], ['Haal een gemiddelde score van 95 in een training van 20 of meer', 'Average a score of 95 in a workout of 20 or more'], 'form95'],
  ['regular', 'rare', (x) => x.ach.includes('w30'), ['Vaste Waarde', 'Mainstay'], ['Voltooi 30 trainingen', 'Complete 30 workouts'], 'w30'],
  ['thousand', 'mythic', (x) => x.ach.includes('w1k'), ['Duizend Trainingen', 'Thousand Strong'], ['Voltooi 1.000 trainingen', 'Complete 1,000 workouts'], 'w1k'],
  ['hours', 'legendary', (x) => x.ach.includes('hour100'), ['Honderd Uur', 'Hundred Hours'], ['Train honderd uur in totaal', 'Train a hundred hours in total'], 'hour100'],
  ['quarter', 'mythic', (x) => x.total >= 250000, ['Kwart Miljoen', 'Quarter Million'], ['Doe 250.000 push-ups', 'Do 250,000 push-ups'], 'rep250k'],
  ['base28', 'epic', (x) => x.ach.includes('sp28'), ['Fundament', 'Foundation'], ['Voltooi de uitdaging Four Week Foundation', 'Complete the Four Week Foundation challenge'], 'sp28'],
  ['break', 'epic', (x) => x.ach.includes('spUp'), ['Doorbraak', 'Breakthrough'], ['Voltooi de uitdaging Breakthrough', 'Complete the Breakthrough challenge'], 'spUp'],
  ['coached', 'legendary', (x) => x.ach.includes('plan50'), ['Man met een Plan', 'On a Mission'], ['Voltooi 50 trainingen uit je plan', 'Complete 50 workouts from your plan'], 'plan50'],
  ['warrior', 'epic', (x) => x.ach.includes('spWar'), ['Krijger van 30 Dagen', 'Thirty Day Warrior'], ['Voltooi de uitdaging 30 Day Warrior', 'Complete the 30 Day Warrior challenge'], 'spWar'],
  ['breaker', 'epic', (x) => x.ach.includes('spRec'), ['Recordbreker', 'Record Breaker'], ['Voltooi de uitdaging Personal Record Breaker', 'Complete the Personal Record Breaker challenge'], 'spRec'],
  ['master', 'legendary', (x) => x.ach.includes('spMas'), ['Meester van de Vorm', 'Master of Form'], ['Voltooi de uitdaging Perfect Form Master', 'Complete the Perfect Form Master challenge'], 'spMas'],
  ['discipline', 'mythic', (x) => x.ach.includes('sp100'), ['Honderd Dagen Discipline', 'Hundred Days of Discipline'], ['Voltooi de uitdaging 100 Day Discipline', 'Complete the 100 Day Discipline challenge'], 'sp100'],
  ['risen', 'legendary', (x) => x.ach.includes('sp90'), ['Herrezen', 'Risen'], ['Voltooi de uitdaging 90 Day Rise', 'Complete the 90 Day Rise challenge'], 'sp90'],
  ['ultimate', 'mythic', (x) => x.ach.includes('spUlt'), ['De Ultieme', 'The Ultimate'], ['Voltooi de Ultimate Push-up Challenge', 'Complete the Ultimate Push-up Challenge'], 'spUlt'],
  ...[['onemore', 'common', ['Nog Eentje', 'One More'], ['gewone', 'common']], ['warm', 'common', ['Altijd Warm', 'Always Warm'], ['gewone', 'common']], ['quiet', 'rare', ['Stille Storm', 'Silent Storm'], ['zeldzame', 'rare']], ['nightcrew', 'epic', ['Nachtploeg', 'Night Crew'], ['epische', 'epic']], ['unbreak', 'legendary', ['Onbreekbaar', 'Unbreakable'], ['legendarische', 'legendary']], ['sunking', 'mythic', ['Zonnekoning', 'Sun King'], ['mythische', 'mythic']]].map(([id, r, name, t]) => [id, r, (x) => !!x.box?.['title:' + id], name, [`Uit een ${t[0]} kist`, `From a ${t[1]} chest`], 'kist']),
  ['secret', 'legendary', (x) => x.ach.filter((a) => a.startsWith('x_')).length >= 5, ['Speurneus', 'Secret Keeper'], ['Vind 5 verborgen achievements', 'Find 5 hidden achievements']],
];
export const TITLES = T.map(([id, rarity, ok, name, how, by = '']) => ({ id, rarity, ok, name, how, by }));
const facts = (S) => ({ lv: S.level, streak: S.streakBest, total: S.total, best: S.bestSet, rk: S.rankBest, md: S.medals, ach: Object.keys(S.ach), box: S.box });
export const hasTitle = (id, S) => !!TITLES.find((t) => t.id === id)?.ok(facts(S));
// Je gekozen titel, of anders de titel die bij je level hoort.
export const titleName = (id, level) => TITLES.find((t) => t.id === id)?.name || [TIERS[tierOf(level)].name, TIERS[tierOf(level)].name];
export const cardTitle = (id, c) => { const t = TITLES.find((q) => q.id === id); return t?.ok({ lv: c.lv, streak: c.streakBest, total: c.total, best: c.best, rk: c.rk, md: c.md, ach: c.ach, box: c.box }) ? id : ''; };
// Tot vijf favoriete badges boven aan je profiel. Tot 5.2 waren het er drie.
export const PINS = 5;
export const cleanPins = (l, has) => (Array.isArray(l) ? [...new Set(l)].filter((k) => typeof k === 'string' && has(k)).slice(0, PINS) : []);
// Kort, leesbaar spelersnummer uit je account, om iemand zeker te vinden.
export function playerCode(id) {
  if (!id || id === 'me') return ''; const u = /^[0-9a-f]{8}-[0-9a-f]{4}-/i.test(id) ? id.slice(0, 8) : (() => { let h = 2166136261; for (const c of String(id)) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return (h >>> 0).toString(16).padStart(8, '0'); })(); return `${u.slice(0, 4)}-${u.slice(4, 8)}`.toUpperCase();
}
export const codeOf = (q) => { const m = String(q).trim().toLowerCase().match(/^#?([0-9a-f]{4})-?([0-9a-f]{4})$/); return m ? m[1] + m[2] : ''; };
