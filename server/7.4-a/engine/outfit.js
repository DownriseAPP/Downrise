// Je avatar: wat hij kan dragen, welke achtergronden er zijn en waarmee je ze verdient. Niets is te koop, en niets geeft XP of rankpunten.
// Er wordt alleen bewaard wat je aanhebt. Of je iets hebt volgt altijd uit je level en je badges, dus een ander kan het narekenen.
import { THEMES, REWARDS as LEVEL_REWARDS } from './rules.js';
import { ACH } from './achievements.js';
import { seasonBack } from './prizes.js';
// at: een getal is een level, een tekst is een badge, MYTHIC is om het even welke mythische badge.
export const MYTHIC = '*mythic';
const rgb = (h) => (h ? [1, 3, 5].map((i) => +(parseInt(h.slice(i, i + 2), 16) / 255).toFixed(4)) : null);
const item = (slot) => ([id, rarity, at, name, draw]) => ({ id, slot, rarity, at, name, draw });

// Kleding. c hoofdkleur, d tweede kleur, b broek. s mouwen: 0 geen, 1 kort, 2 lang.
// p patroon: 0 effen met boord, 1 streep opzij, 2 banen, 3 verloop, 4 metaal, 5 lichtgevende naad, 6 schuine band, 7 carbon.
const KITS = [
  ['black', 'common', 1, ['Zwart hemd', 'Black tank'], { c: '#28302c', d: '#39ff6a', b: '#121614', p: 1, s: 0 }],
  ['white', 'common', 1, ['Wit hemd', 'White tank'], { c: '#eef3f0', d: '#b9c6bf', b: '#27302c', p: 0, s: 0 }],
  ['bare', 'common', 1, ['Zonder shirt', 'No shirt'], { c: '', d: '', b: '', p: 0, s: 0 }],
  ['blue', 'common', 4, ['Blauw shirt', 'Blue shirt'], { c: '#2a78e4', d: '#d5e8ff', b: '#14213a', p: 0, s: 1 }],
  ['green', 'uncommon', 7, ['Groen shirt', 'Green shirt'], { c: '#178a3d', d: '#c9ffd9', b: '#10231a', p: 6, s: 1 }],
  ['hoodie', 'rare', 10, ['Grijze hoodie', 'Grey hoodie'], { c: '#5b6863', d: '#39ff6a', b: '#1b201e', p: 1, s: 2 }],
  ['hoops', 'uncommon', 17, ['Rood-wit shirt', 'Red and white shirt'], { c: '#d2303c', d: '#f6efe8', b: '#1b1d20', p: 2, s: 1 }],
  ['sunset', 'rare', 23, ['Zonsondergang', 'Sunset'], { c: '#ff8a2e', d: '#d4246c', b: '#2a1322', p: 3, s: 0 }],
  ['night', 'epic', 34, ['Nachtloper', 'Night runner'], { c: '#1a2b5c', d: '#5fe0ff', b: '#0e1530', p: 1, s: 2 }],
  ['carbon', 'epic', 47, ['Carbon', 'Carbon'], { c: '#4a5358', d: '#ffffff', b: '#15191b', p: 7, s: 1 }],
  ['gold', 'legendary', 75, ['Gouden shirt', 'Gold shirt'], { c: '#e8ad2e', d: '#fff2c4', b: '#2a1f08', p: 4, s: 1 }],
  ['novasuit', 'mythic', 125, ['Novapak', 'Nova suit'], { c: '#e6efff', d: '#4a68c9', b: '#17225c', p: 5, s: 2 }],
  ['titan', 'legendary', 92, ['Titanium pak', 'Titanium suit'], { c: '#c9d3da', d: '#ffffff', b: '#4a555c', p: 4, s: 2 }],
  ['legend', 'mythic', 100, ['Legendepak', 'Legend suit'], { c: '#111815', d: '#39ff6a', b: '#0b0f0d', p: 5, s: 2 }],
  ['month', 'epic', 's30', ['Dertig dagen', 'Thirty days'], { c: '#ff5a1f', d: '#2a0d06', b: '#1a0a06', p: 3, s: 1 }],
  ['warrior', 'epic', 'spWar', ['Krijgershemd', "Warrior's tank"], { c: '#6d1622', d: '#e2b85c', b: '#1c0d0f', p: 6, s: 0 }],
  ['winter', 'legendary', 'evWin', ['Winterpak', 'Winter suit'], { c: '#eaf6ff', d: '#3f9de8', b: '#20466b', p: 6, s: 2 }],
  ['summer', 'legendary', 'evSum', ['Zomerhemd', 'Summer tank'], { c: '#ffd43b', d: '#ff5c7a', b: '#1d5f6b', p: 3, s: 0 }],
  ['storm', 'mythic', 'spUlt', ['Stormpak', 'Storm suit'], { c: '#141a3c', d: '#8fd0ff', b: '#0b0f26', p: 5, s: 2 }],
].map(item('kit'));
// Hoofd. k soort: 1 hoofdband, 2 pet, 3 sportbril, 4 koptelefoon, 5 halo, 6 muts. m 1 is metaal.
const HEADS = [
  ['none', 'common', 1, ['Niets', 'Nothing'], { k: 0 }],
  ['bwhite', 'common', 1, ['Witte hoofdband', 'White headband'], { k: 1, c: '#eef3f0', d: '#c3cec8' }],
  ['bgreen', 'common', 2, ['Groene hoofdband', 'Green headband'], { k: 1, c: '#39ff6a', d: '#17a03f' }],
  ['borange', 'uncommon', 6, ['Oranje hoofdband', 'Orange headband'], { k: 1, c: '#ff7a2e', d: '#ffd9bd' }],
  ['cap', 'uncommon', 13, ['Zwarte pet', 'Black cap'], { k: 2, c: '#2a322e', d: '#39ff6a' }],
  ['capblue', 'uncommon', 19, ['Blauwe pet', 'Blue cap'], { k: 2, c: '#2a78e4', d: '#eaf3ff' }],
  ['shades', 'rare', 25, ['Sportbril', 'Sports glasses'], { k: 3, c: '#39ff6a', d: '#0d120f' }],
  ['phones', 'epic', 43, ['Koptelefoon', 'Headphones'], { k: 4, c: '#39423e', d: '#b57bff' }],
  ['bgold', 'legendary', 67, ['Gouden hoofdband', 'Gold headband'], { k: 1, c: '#eab130', d: '#fff0b8', m: 1 }],
  ['bmaster', 'epic', 'form95', ['Meesterband', 'Master headband'], { k: 1, c: '#1a1f1d', d: '#ffc53d' }],
  ['bred', 'epic', 'spRec', ['Recordband', 'Record headband'], { k: 1, c: '#ff3d55', d: '#ffffff' }],
  ['beanie', 'legendary', 'evWin', ['Wintermuts', 'Winter beanie'], { k: 6, c: '#c62f3b', d: '#f7fbff' }],
  ['sungold', 'legendary', 'evSum', ['Zonnebril', 'Sunglasses'], { k: 3, c: '#ffb22e', d: '#3a2404' }],
  ['halo', 'mythic', MYTHIC, ['Halo', 'Halo'], { k: 5, c: '#ffe08a', d: '#ffffff' }],
].map(item('head'));
// Gloed. k soort: 1 rustig, 2 vlammen, 3 stroom, 4 goudstof, 5 prisma, 6 vorst, 7 rook. c buiten, d dicht bij het lijf.
const AURAS = [
  ['none', 'common', 1, ['Geen gloed', 'No glow'], { k: 0 }],
  ['green', 'uncommon', 5, ['Groene gloed', 'Green glow'], { k: 1, c: '#1fce50', d: '#b6ffc9' }],
  ['blue', 'uncommon', 14, ['Blauwe gloed', 'Blue glow'], { k: 1, c: '#2a8cff', d: '#c9efff' }],
  ['fire', 'rare', 's14', ['Vuur', 'Fire'], { k: 2, c: '#ff4d0d', d: '#ffc877' }],
  ['frost', 'rare', 28, ['Vorst', 'Frost'], { k: 6, c: '#58c4ff', d: '#eaf9ff' }],
  ['volt', 'epic', 38, ['Stroom', 'Current'], { k: 3, c: '#3f8cff', d: '#e4f3ff' }],
  ['gold', 'epic', 50, ['Goudstof', 'Gold dust'], { k: 4, c: '#ffab1a', d: '#fff0b0' }],
  ['smoke', 'epic', 'fort5', ['Paarse rook', 'Purple smoke'], { k: 7, c: '#7a35ff', d: '#ffb3f3' }],
  ['bluefire', 'legendary', 's100', ['Blauw vuur', 'Blue fire'], { k: 2, c: '#1668ff', d: '#d3f4ff' }],
  ['redvolt', 'legendary', 'spVol', ['Rode bliksem', 'Red lightning'], { k: 3, c: '#ff2f4d', d: '#ffe3d6' }],
  ['prism', 'mythic', 'act365', ['Prisma', 'Prism'], { k: 5, c: '#ff5cf0', d: '#ffffff' }],
  ['stormy', 'mythic', 'spUlt', ['Storm', 'Storm'], { k: 3, c: '#ffc23d', d: '#ffffff' }],
  ['eternal', 'mythic', 150, ['Eeuwig licht', 'Eternal light'], { k: 4, c: '#ffffff', d: '#e3c8ff' }],
].map(item('aura'));
export const SLOTS = { kit: KITS, head: HEADS, aura: AURAS }, ITEMS = [...KITS, ...HEADS, ...AURAS];
export const START = { kit: 'black', head: 'none', aura: 'none' };

// Achtergronden: de kleuren van vroeger, nu als tekening. Wie er een had gekozen, houdt hem. De laatste drie verdien je met een badge.
const RARITY = { base: 'common', steel: 'uncommon', moss: 'uncommon', ice: 'rare', clay: 'rare', ember: 'rare', deep: 'epic', violet: 'epic', rose: 'epic', aurora: 'legendary', gold: 'legendary', storm: 'legendary', legend: 'mythic', nova: 'mythic', forge: 'epic', eternal: 'mythic' };
export const BACKS = [...THEMES.map((t) => ({ id: t.id, rarity: RARITY[t.id], at: t.from, name: t.name, c: t.c })),
  { id: 'cyber', rarity: 'rare', at: 'iv10', name: ['Cyber', 'Cyber'], c: ['#0b6b73', '#0a0620'] },
  { id: 'shadow', rarity: 'epic', at: 's60', name: ['Schaduw', 'Shadow'], c: ['#4a3a68', '#07050c'] },
  { id: 'mythic', rarity: 'mythic', at: MYTHIC, name: ['Mythic', 'Mythic'], c: ['#9c1238', '#160007'] }];

// Uit kisten, en nergens anders. at 'kist' betekent: je hebt het als het uit een van jouw kisten kwam (zie chests.js).
const BOXED = {
  kit: [
    ['grey', 'common', ['Grijs shirt', 'Grey shirt'], { c: '#8b9791', d: '#e8eeeb', b: '#232927', p: 0, s: 1 }],
    ['bee', 'common', ['Geel-zwart shirt', 'Yellow and black shirt'], { c: '#f2c12e', d: '#16181a', b: '#16181a', p: 2, s: 1 }],
    ['teal', 'common', ['Turquoise shirt', 'Teal shirt'], { c: '#14807e', d: '#c8fff4', b: '#0d2b2c', p: 1, s: 1 }],
    ['solar', 'mythic', ['Zonnepak', 'Solar suit'], { c: '#1c0b04', d: '#ffb02e', b: '#120603', p: 5, s: 2 }],
    ['camo', 'rare', ['Camouflage', 'Camouflage'], { c: '#5d7043', d: '#232d1a', b: '#1a2014', p: 8, s: 1 }],
    ['retro', 'rare', ['Retro', 'Retro'], { c: '#f1dfb4', d: '#1c7f8f', b: '#133a44', p: 2, s: 1 }],
    ['neon', 'rare', ['Neonroze', 'Neon pink'], { c: '#ff3d9a', d: '#ffffff', b: '#2a0a1c', p: 1, s: 0 }],
    ['blaze', 'epic', ['Vlammenshirt', 'Flame shirt'], { c: '#1b1c20', d: '#ff6a1a', b: '#141416', p: 9, s: 1 }],
    ['redcarbon', 'epic', ['Rood carbon', 'Red carbon'], { c: '#c41e2e', d: '#ffffff', b: '#1a0b0d', p: 7, s: 2 }],
    ['galaxy', 'legendary', ['Sterrenpak', 'Star suit'], { c: '#1a1145', d: '#c48bff', b: '#0c0822', p: 10, s: 2 }],
    ['dragon', 'legendary', ['Drakenpak', 'Dragon suit'], { c: '#8a1118', d: '#ffc53d', b: '#2a0608', p: 9, s: 2 }],
  ],
  head: [
    ['bblack', 'common', ['Zwarte hoofdband', 'Black headband'], { k: 1, c: '#20272b', d: '#8b9791' }],
    ['byellow', 'common', ['Gele hoofdband', 'Yellow headband'], { k: 1, c: '#f2c12e', d: '#7a5c08' }],
    ['capgrey', 'common', ['Grijze pet', 'Grey cap'], { k: 2, c: '#8b9791', d: '#20272b' }],
    ['capred', 'rare', ['Rode pet', 'Red cap'], { k: 2, c: '#d2303c', d: '#ffffff' }],
    ['bblue', 'rare', ['Blauwe hoofdband', 'Blue headband'], { k: 1, c: '#2a8cff', d: '#eaf3ff' }],
    ['ninja', 'epic', ['Ninjamasker', 'Ninja mask'], { k: 8, c: '#2b323c', d: '#ff3d55' }],
    ['viper', 'epic', ['Rode sportbril', 'Red sports glasses'], { k: 3, c: '#ff3b3b', d: '#17090b' }],
    ['crown', 'legendary', ['Kroon', 'Crown'], { k: 7, c: '#f0b429', d: '#ff4d6d', m: 1 }],
  ],
  aura: [
    ['white', 'common', ['Wit licht', 'White light'], { k: 1, c: '#c9d6d0', d: '#ffffff' }],
    ['nova', 'mythic', ['Supernova', 'Supernova'], { k: 2, c: '#ff4d6d', d: '#ffe08a' }],
    ['toxic', 'rare', ['Groene vlammen', 'Green flames'], { k: 2, c: '#1fbf4a', d: '#e2ffd0' }],
    ['pinkvolt', 'epic', ['Roze stroom', 'Pink current'], { k: 3, c: '#ff3fb4', d: '#ffe3f5' }],
    ['crimson', 'epic', ['Rode rook', 'Red smoke'], { k: 7, c: '#ff2a3c', d: '#ffc2a3' }],
    ['sunfire', 'legendary', ['Zonnevuur', 'Sunfire'], { k: 2, c: '#ffa51a', d: '#ffffff' }],
  ],
};
for (const [slot, l] of Object.entries(BOXED)) for (const [id, rarity, name, draw] of l) { const x = { id, slot, rarity, at: 'kist', name, draw }; SLOTS[slot].push(x); ITEMS.push(x); }
BACKS.push(...[['gym', 'rare', ['De gym', 'The gym'], ['#3b4a57', '#0d1216']], ['beach', 'rare', ['Strand', 'Beach'], ['#1fa7c4', '#0a3a4a']], ['dojo', 'epic', ['Dojo', 'Dojo'], ['#c8402f', '#1e0a0e']], ['lava', 'epic', ['Vulkaan', 'Volcano'], ['#d1420e', '#160503']], ['stadium', 'legendary', ['Stadion', 'Stadium'], ['#3a7bd5', '#060d1c']], ['moon', 'legendary', ['Maanlanding', 'Moon landing'], ['#8fa3b8', '#05070c']], ['sun', 'mythic', ['Hart van de zon', 'Heart of the sun'], ['#ffb02e', '#3a0a02']]].map(([id, rarity, name, c]) => ({ id, slot: 'back', rarity, at: 'kist', name, c })));
// Sinds 5.4 zitten er ook randen, titels en binnenkomsten in een kist. Een binnenkomst is wat er gebeurt als iemand je profiel opent; daarna blijft hij heel zacht doorgaan.
const EXTRA = [['frame', 'chalk', 'common', ['Krijtlijn', 'Chalk line']], ['frame', 'neon', 'rare', ['Neon', 'Neon']], ['frame', 'crystal', 'epic', ['IJskristal', 'Ice crystal']], ['frame', 'dragon', 'legendary', ['Drakenring', 'Dragon ring']], ['frame', 'sun', 'mythic', ['Zonnevuur', 'Sunfire']],
  ['title', 'onemore', 'common', ['Nog Eentje', 'One More']], ['title', 'warm', 'common', ['Altijd Warm', 'Always Warm']], ['title', 'quiet', 'rare', ['Stille Storm', 'Silent Storm']], ['title', 'nightcrew', 'epic', ['Nachtploeg', 'Night Crew']], ['title', 'unbreak', 'legendary', ['Onbreekbaar', 'Unbreakable']], ['title', 'sunking', 'mythic', ['Zonnekoning', 'Sun King']],
  ['show', 'sparks', 'rare', ['Vonken', 'Sparks']], ['show', 'snow', 'epic', ['Sneeuwval', 'Snowfall']], ['show', 'bolt', 'legendary', ['Bliksem', 'Lightning']], ['show', 'solar', 'mythic', ['Zonnewind', 'Solar wind']]].map(([slot, id, rarity, name]) => ({ slot, id, rarity, at: 'kist', name }));
// Twee binnenkomsten komen niet uit een kist: die van level 100, en die van een seizoen op Immortal.
export const SHOWS = [...EXTRA.filter((x) => x.slot === 'show'), { slot: 'show', id: 'legend', rarity: 'mythic', at: 100, name: ['Legende', 'Legend'] }, { slot: 'show', id: 'immortal', rarity: 'mythic', at: 'immortal', name: ['Onsterfelijk vuur', 'Immortal fire'] }], showOf = (id, box) => (SHOWS.some((x) => x.id === id) && box && Object.hasOwn(box, 'show:' + id) ? id : '');
export const CHEST = [...ITEMS, ...BACKS, ...EXTRA].filter((x) => x.at === 'kist');

const hasMythic = (ach) => Object.keys(ach || {}).some((k) => ACH[k]?.rarity === 'mythic');
// Heb je dit? level, ach (badges als sleutels) en box (dingen uit kisten als sleutels) komen uit je eigen stand of van het kaartje van een ander.
export const owns = (x, level, ach, box) => (x.at === 'kist' || x.at === 'season' ? !!box && Object.hasOwn(box, `${x.slot}:${x.id}`) : typeof x.at === 'number' ? level >= x.at : x.at === MYTHIC ? hasMythic(ach) : !!ach?.[x.at]);
export const findBack = (id) => BACKS.find((b) => b.id === id) || seasonBack(id);
export const backOf = (id, level, ach, box) => { const b = findBack(id); return b && owns(b, level, ach, box) ? b : BACKS[0]; };
// Je seizoensachtergronden, nieuwste eerst.
export const seasonBacks = (box) => Object.keys(box || {}).filter((k) => k.startsWith('back:s')).map((k) => seasonBack(k.slice(5))).filter(Boolean).sort((a, b) => (a.month < b.month ? 1 : -1));
// Wat hij aanheeft: alleen wat je echt hebt, de rest valt terug op het begin.
export function wearOf(w, level, ach, box) { const o = {}; for (const [slot, list] of Object.entries(SLOTS)) o[slot] = list.find((x) => x.id === w?.[slot] && owns(x, level, ach, box))?.id || START[slot]; return o; }
export const wearKey = (w) => `${w.kit}.${w.head}.${w.aura}`;
export const readWear = (k) => { const [kit, head, aura] = String(k || '').split('.'); return { kit, head, aura }; };
// Wanneer je het kreeg: het moment van dat level of die badge. 0 is vanaf het begin.
export function since(x, S) {
  if (x.at === 'kist' || x.at === 'season') return S.box[`${x.slot}:${x.id}`] || 0;
  if (typeof x.at === 'number') return x.at <= 1 ? 0 : S.levelLog.find((e) => e.level >= x.at)?.ts || 0;
  if (x.at !== MYTHIC) return S.ach[x.at] || 0; const l = Object.entries(S.ach).filter(([k]) => ACH[k]?.rarity === 'mythic').map(([, t]) => t); return l.length ? Math.min(...l) : 0;
}
// De tekenwaarden voor het toneel: kleuren als getallen van 0 tot 1.
const made = new Map();
export function drawOf(key) {
  if (made.has(key)) return made.get(key); const w = readWear(key), f = (slot) => SLOTS[slot].find((x) => x.id === w[slot])?.draw || {}, k = f('kit'), h = f('head'), a = f('aura');
  const r = { kit: k.c ? { c: rgb(k.c), d: rgb(k.d), b: rgb(k.b), p: k.p, s: k.s } : null, head: h.k ? { k: h.k, c: rgb(h.c), d: rgb(h.d), m: h.m || 0 } : null, aura: a.k ? { k: a.k, c: rgb(a.c), d: rgb(a.d) } : null, hex: { kit: k, head: h, aura: a } }; made.set(key, r); return r;
}
// Alle beloningen per level op één rij, ook die van je avatar.
export const REWARDS = [...LEVEL_REWARDS, ...ITEMS.filter((x) => typeof x.at === 'number' && x.at > 1).map((x) => ({ lv: x.at, kind: x.slot, id: x.id, name: x.name }))].sort((a, b) => a.lv - b.lv);
export const REWARD_ICON = { theme: 'image', frame: 'user', freeze: 'snowflake', title: 'award', badge: 'signpost', special: 'medal', kit: 'shirt', head: 'glasses', aura: 'sparkles', show: 'wand-sparkles' };
// Wat een badge nog meer geeft, naast XP.
export const givenBy = (id) => [...ITEMS, ...BACKS].filter((x) => x.at === id || (x.at === MYTHIC && ACH[id]?.rarity === 'mythic'));
