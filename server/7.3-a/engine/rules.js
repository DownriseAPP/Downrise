// Vaste spelregels: datums, XP, levels en ranks. Puur rekenwerk, ook bruikbaar op de server.
import { BRAND } from '../brand.js';
const pad = (n) => String(n).padStart(2, '0');
export const dayKey = (ms) => { const d = new Date(ms); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
const DN = new Map(), ND = new Map();                                     // datums komen duizenden keren terug, dus onthouden
export const dayNum = (k) => { let n = DN.get(k); if (n === undefined) { const [y, m, d] = k.split('-').map(Number); DN.set(k, n = Math.round(Date.UTC(y, m - 1, d) / 864e5)); } return n; };
export const numDay = (n) => { let k = ND.get(n); if (k === undefined) ND.set(n, k = new Date(n * 864e5).toISOString().slice(0, 10)); return k; };
export const addDays = (k, n) => numDay(dayNum(k) + n);
export const weekday = (k) => (dayNum(k) + 4) % 7;                         // 0 = zondag
export const weekStart = (k) => addDays(k, -((weekday(k) + 6) % 7));       // maandag
export const monthKey = (k) => k.slice(0, 7);
export const hash = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h >>> 0; };

// ---- XP ----
// Uitgangspunt: een geldige push-up is hooguit 1 XP. Bonussen zijn klein, eenmalig en begrensd per dag, week en maand.
export const V2_AT = Date.UTC(2026, 11, 25, 13);                          // trainingen van vóór dit moment tellen volgens de oude regels, zie migrate.js
export const XP = { rep: 1, session: 10, dailyGoal: 15, weeklyGoal: 40, monthlyGoal: 100, record: 15, streakDayMax: 10 };
export const V21_AT = Date.UTC(2026, 11, 25, 23);                          // vanaf hier gaat badge-XP via de pot; wat eerder is behaald blijft meteen meetellen
export const V40_AT = Date.UTC(2026, 11, 26);                              // vanaf hier bestaan de achievements van 4.0; wat je eerder deed blijft rekenen zoals het rekende
export const V50_AT = Date.UTC(2026, 11, 26, 14);                          // hetzelfde voor de achievements van 5.0
export const V50_WEEK = '2026-12-28';                                      // vanaf deze maandag mengt het trainingsplan ook uithouding erin; weken ervoor blijven zoals ze waren
export const V51_AT = Date.UTC(2026, 11, 26, 17);                          // vanaf dit moment gelden de uitdagingen op eigen niveau en de badges van 5.1
export const V51_DAY = '2026-12-26', V51_WEEK = '2026-12-28', V51_MONTH = '2027-01'; // week- en maandmissies die al liepen houden hun doel; de nieuwe beginnen op maandag en op 1 januari
// Sinds 5.3: meer soorten uitdagingen, badges die niet meer allemaal bij je eerste training komen, en kisten. Alles begint op maandag 28 december 2026.
export const V53_DAY = '2026-12-28', V53_AT = Date.UTC(2026, 11, 27, 23);  // dat is maandag 00:00 in Nederland; wat je eerder haalde blijft precies zoals het was
export const V30_DAY = '2026-12-26';                                       // vanaf deze dag zijn er meer soorten missies; eerdere dagen blijven precies zoals ze waren
// Badge-XP komt eerst in je pot en komt vrij terwijl je traint: hooguit 1 XP per 2 XP uit push-ups. Zo vlieg je niet door de eerste levels op badges alleen, en er gaat niets verloren.
export const POT_RATE = 0.5;
export const RARITY = { common: 15, uncommon: 25, rare: 40, epic: 150, legendary: 600, mythic: 2500 };
// Regelmaat wint van één monstersessie: na 200 push-ups op een dag telt een push-up half, na 400 een kwart, na 600 niet meer.
const REP_STEPS = [[200, 1], [400, 0.5], [600, 0.25]];
export const repFactor = (nth) => { for (const [to, f] of REP_STEPS) if (nth <= to) return f; return 0; };
export const SESSION_MIN = 10;                                             // zoveel geldige push-ups zijn nodig voor de trainingsbonus
// Bonussen groeien mee met je push-ups en hebben een plafond. Bonussen farmen zonder te trainen levert dus vrijwel niets op.
// [basis, deel van de XP uit push-ups in die periode, plafond]
export const CAP = { day: [15, 1, 50], week: [30, 0.5, 120], month: [50, 0.35, 350] };
// Sinds 5.1 zijn uitdagingen zwaarder en is het plafond daarom hoger. De regel blijft: bonussen groeien mee met wat je echt doet.
const CAP51 = { day: [15, 1, 85], week: [30, 0.5, 260], month: [50, 0.35, 900] };
const CAP_FROM = { day: '2026-12-27', week: V51_WEEK, month: V51_MONTH + '-01' };
export const capOf = (span, repXp, day = '') => { const [a, b, top] = (day >= CAP_FROM[span] ? CAP51 : CAP)[span]; return Math.min(top, Math.floor(a + repXp * b)); };
// Een speciale uitdaging levert hooguit de helft op van de XP die je er met push-ups voor verdiende. Een tweede keer dezelfde: 40%.
export const SPECIAL_SHARE = 0.5, SPECIAL_AGAIN = 0.4;

// Totale XP per level. Loopt per level altijd op; dit is de enige plek waar de drempels staan, en ze volgen precies de afgesproken tabel (level 100 = 1.200.000).
export const LEVEL_XP = [0, 100, 250, 450, 700, 990, 1330, 1690, 2080, 2500, 2940, 3410, 3900, 4430, 5000, 5610, 6270, 6970, 7720, 8500, 9320, 10170, 11070, 12010, 13000, 14050, 15170, 16370, 17640, 19000, 20440, 21960, 23570, 25250, 27000, 28830, 30730, 32720, 34810, 37000, 39310, 41750, 44340, 47090, 50000, 53080, 56330, 59730, 63290, 67000, 70850, 74860, 79030, 83410, 88000, 92840, 97950, 103340, 109020, 115000, 121300, 127920, 134900, 142250, 150000, 158170, 166750, 175760, 185180, 195000, 205210, 215810, 226800, 238190, 250000, 262600, 276300, 291200, 307400, 325000, 343300, 362400, 382400, 403300, 425000, 448000, 473000, 500000, 529000, 560000, 593800, 629600, 667600, 707700, 750000, 797000, 859000, 941000, 1050000, 1200000];
// Na level 100 gaat het door tot 150, met ongeveer 20.000 XP per level (6.2). Voor wie elke dag honderden push-ups doet is dat zo'n twee maanden per level.
// Tot en met 6.1 waren dit stappen van 155.000 tot 400.000. Dan kostte level 150 ruim honderd jaar; niemand was er in de buurt, dus er is niemand iets kwijtgeraakt.
export const MAX_LEVEL = 150; for (let step = 20000; LEVEL_XP.length < MAX_LEVEL; step += 250) LEVEL_XP.push(LEVEL_XP.at(-1) + step);
export const xpForLevel = (l) => LEVEL_XP[Math.max(1, Math.min(MAX_LEVEL, l)) - 1];
export function levelOf(xp) { let a = 1, b = MAX_LEVEL; while (a < b) { const m = (a + b + 1) >> 1; if (xp >= LEVEL_XP[m - 1]) a = m; else b = m - 1; } return a; }

export const TIERS = [
  { from: 1, name: 'Beginner', color: '#8c9691', sides: 3 },
  { from: 6, name: 'Rookie', color: '#b98a5e', sides: 4 },
  { from: 11, name: 'Apprentice', color: '#5fb6c9', sides: 5 },
  { from: 21, name: 'Athlete', color: '#4c8dff', sides: 6 },
  { from: 31, name: 'Warrior', color: '#ff7a45', sides: 6 },
  { from: 41, name: 'Elite', color: '#ff4d6d', sides: 7 },
  { from: 51, name: 'Champion', color: '#ffc53d', sides: 8 },
  { from: 61, name: 'Master', color: '#36cfa0', sides: 8 },
  { from: 71, name: 'Legend', color: '#c56bff', sides: 9 },
  { from: 81, name: 'Grandmaster', color: '#ff5edb', sides: 10 },
  { from: 91, name: 'Titan', color: '#eaf2ee', sides: 12 },
  { from: 100, name: BRAND.name + ' Legend', color: '#39ff6a', sides: 16 },
];
export const tierOf = (l) => TIERS.reduce((a, t, i) => (l >= t.from ? i : a), 0);

// Sinds 5.4 zijn ranks zwaarder, vanaf het seizoen van 1 januari 2027. Voor die tijd stond je met 20 push-ups per dag binnen een maand op Diamond.
// Je levels, badges en medailles veranderen niet, en alle dagen ervoor rekenen precies zoals ze rekenden.
export const V55_AT = Date.UTC(2027, 0, 3, 23); // maandag 4 januari 2027: vanaf dan zijn de badges van 5.5 te verdienen
export const V54_DAY = '2027-01-01', V54_AT = Date.UTC(2026, 11, 31, 23);
export const RANKS = [
  { name: 'Wood', color: '#b8925a' }, { name: 'Bronze', color: '#c0804a' }, { name: 'Silver', color: '#c3ccd1' }, { name: 'Gold', color: '#ffc93c' }, { name: 'Platinum', color: '#5fd6c4' },
  { name: 'Diamond', color: '#6bb8ff' }, { name: 'Master', color: '#b57bff' }, { name: 'Grandmaster', color: '#ff5b6e' }, { name: 'Challenger', color: '#ffe45c' }, { name: 'Immortal', color: '#39ff6a' },
];
const FROM_OLD = [0, 200, 500, 900, 1450, 2100, 2700, 3300, 3850, 4400], FROM_54 = [0, 200, 550, 1100, 1850, 2100, 2320, 2560, 2850, 3200]; // Wood (tot 7.0 heette die Iron) t/m Platinum als in 5.4; daarboven sinds 6.1 haalbaar met rustdagen erbij
export const rankFrom = (i, day = dayKey(Date.now())) => (day >= V54_DAY ? FROM_54 : FROM_OLD)[i];
export const rankOf = (rp, day = dayKey(Date.now())) => (day >= V54_DAY ? FROM_54 : FROM_OLD).reduce((a, n, i) => (rp >= n ? i : a), 0);
// Elke rank heeft drie stappen: I onderaan, III vlak voor promotie. d telt af (3, 2, 1): hoeveel stappen er nog zijn. Immortal staat op zichzelf.
const IMMORTAL_AT = [3200, 3700, 4400]; // 6.1: ook de hoogste rank heeft drie stappen. Alleen de naam en de badge veranderen, niet je punten.
// Vanaf hoeveel punten elke stap van een rank begint.
export function stepsAt(rank, day = dayKey(Date.now())) { const a = rankFrom(rank, day), b = rankFrom(rank + 1, day); return b ? [0, 1, 2].map((i) => Math.ceil(a + ((b - a) * i) / 3)) : day >= V54_DAY ? IMMORTAL_AT : [a]; }
export function division(rp, rank, day = dayKey(Date.now())) {
  const a = rankFrom(rank, day), b = rankFrom(rank + 1, day);
  if (!b) { if (day < V54_DAY) return { d: 0, name: '', pct: 1, next: 0 }; const [, two, three] = IMMORTAL_AT, i = rp >= three ? 2 : rp >= two ? 1 : 0, from = IMMORTAL_AT[i], to = IMMORTAL_AT[i + 1]; return { d: 3 - i, name: ['I', 'II', 'III'][i], pct: to ? (i + Math.max(0, (rp - from) / (to - from))) / 3 : 1, next: to ? to - rp : 0 }; }
  const p = Math.max(0, Math.min(0.999, (rp - a) / (b - a))), d = 3 - Math.floor(p * 3);
  return { d, name: ['', 'III', 'II', 'I'][d], pct: p, next: b - rp };
}
export const rankName = (rank, rp, day) => { const d = rp == null ? '' : division(rp, rank, day).name; return RANKS[rank].name + (d ? ' ' + d : ''); };
// Seizoenspunten per dag. Volume telt bewust maar beperkt mee; regelmaat, techniek en eigen vooruitgang wegen zwaarder.
// idle: aftrek voor een gemiste dag, zwaarder naarmate je hoger staat. placement: de eerste dagen tellen dubbel, zodat nieuwkomers snel op hun plek zitten.
export const RP = { active: 15, goal: 12, form: 15, progress: 8, volumeMax: 45, volumeRate: 2.2, challenge: 6, weekly: 25, monthly: 50, event: 30, idle: [-4, -6, -8, -10, -12, -14, -18, -22, -26, -30], carry: 0.25, shield: 3, placement: 5 };
// Sinds 5.1 hangt het aantal rankpunten voor een uitdaging af van hoe zwaar hij was. Je haalt er minder dan vroeger, en elke gehaalde telt zwaarder. Zo blijft het tempo waarmee je stijgt ongeveer gelijk.
const RP_BY = { day: [8, 11, 17, 23, 30], week: [28, 40, 60, 75, 95], month: [55, 80, 110, 140, 180] };
// Sinds 5.4 telt wat je echt doet zwaarder: meer punten voor push-ups en techniek, minder voor uitdagingen, want die passen zich al aan jouw niveau aan.
const RP54 = { ...RP, active: 8, goal: 8, form: 14, progress: 6, volumeMax: 100, volumeRate: 1.3, volumePow: 0.7, event: 18 }, RP_BY54 = { day: [3, 4, 6, 9, 13], week: [10, 14, 21, 30, 40], month: [20, 30, 42, 58, 75] };
export const rpAt = (day) => (day >= V54_DAY ? RP54 : RP), rpByAt = (day) => (day >= V54_DAY ? RP_BY54 : RP_BY);
// Promotiewedstrijden voor Diamond en hoger: haal binnen 7 dagen genoeg wedstrijddagen. Een wedstrijddag is je dagdoel halen met een gemiddelde score van 75+.
export const PROMO = { from: 5, days: 7, wins: [0, 0, 0, 0, 0, 2, 3, 3, 4, 5], score: 75, loss: 60 };
// Sinds 6.1, vanaf hetzelfde seizoen: minder wedstrijddagen, en punten die je tijdens een promotie verdient liggen klaar (bank) in plaats van dat ze verloren gaan.
const PROMO_61 = { ...PROMO, wins: [0, 0, 0, 0, 0, 1, 2, 2, 3, 3] };
export const promoAt = (day) => (day >= V54_DAY ? PROMO_61 : PROMO);
// Zoveel gemiste dagen per week kosten sinds 6.1 geen rankpunten. Rustdagen die je zelf hebt ingesteld tellen hierin mee en kosten nooit punten.
export const FREE_MISS = 2;
// Een seizoen telt bij minstens 5 geldige trainingsdagen. De beloning is een medaille en (vanaf Gold) een rankbanner voor het seizoen erna.
// Bewust geen XP: XP en rankpunten zijn volledig gescheiden.
export const SEASON_DAYS = 5, BANNER_FROM = 3;

// Wat je krijgt bij belangrijke levels: een rand om je avatar bij elke nieuwe titel, profielthema's en extra streak-freezes.
export const THEMES = [
  { id: 'base', from: 1, name: ['Donker', 'Dark'], c: ['#1d2321', '#0b0d0c'] },
  { id: 'steel', from: 10, name: ['Staal', 'Steel'], c: ['#4a5b66', '#10161a'] },
  { id: 'moss', from: 15, name: ['Bos', 'Forest'], c: ['#3f6b45', '#0b150d'] },
  { id: 'ice', from: 25, name: ['IJs', 'Ice'], c: ['#1f6f9c', '#071720'] },
  { id: 'clay', from: 35, name: ['Woestijn', 'Desert'], c: ['#8a5a44', '#190e09'] },
  { id: 'ember', from: 40, name: ['Vuur', 'Fire'], c: ['#a33a14', '#1c0904'] },
  { id: 'forge', from: 50, name: ['Smederij', 'Forge'], c: ['#b5481a', '#120704'] },
  { id: 'deep', from: 55, name: ['Diepzee', 'Deep Sea'], c: ['#14508a', '#050c1c'] },
  { id: 'violet', from: 60, name: ['Heelal', 'Galaxy'], c: ['#5b2fa8', '#0f0720'] },
  { id: 'rose', from: 70, name: ['Avondrood', 'Dusk'], c: ['#a83560', '#1d0812'] },
  { id: 'aurora', from: 75, name: ['Noorderlicht', 'Aurora'], c: ['#0f8f86', '#1a0d33'] },
  { id: 'gold', from: 80, name: ['Goud', 'Gold'], c: ['#9a7413', '#1a1303'] },
  { id: 'storm', from: 90, name: ['Onweer', 'Storm'], c: ['#5c6b8f', '#0a0e1a'] },
  { id: 'legend', from: 100, name: ['Legende', 'Legend'], c: ['#14a344', '#03140a'] },
  { id: 'nova', from: 125, name: ['Nova', 'Nova'], c: ['#d6e6ff', '#1c2a55'] },
  { id: 'eternal', from: 150, name: ['Eeuwigheid', 'Eternity'], c: ['#ffffff', '#1a1030'] },
];
export const maxFreeze = (level) => 2 + (level >= 25 ? 1 : 0) + (level >= 50 ? 1 : 0);
const FRAME_REWARD = [['Rand Sporttape', 'Sports tape frame'], ['Rand Springtouw', 'Jump rope frame'], ['Rand Atletiekbaan', 'Running track frame'], ['Rand Stekelschild', 'Spiked shield frame'], ['Rand Hartslag', 'Heartbeat frame'], ['Rand Lauwerkrans', 'Laurel wreath frame'], ['Rand Meesterband', 'Master belt frame'], ['Rand Vleugels', 'Wings frame'], ['Rand Kroon', 'Crown frame'], ['Rand Titanenhelm', 'Titan helmet frame'], ['Rand Legende', 'Legend frame']];
export const REWARDS = [
  ...THEMES.slice(1).map((t) => ({ lv: t.from, kind: 'theme', id: t.id, name: ['Achtergrond ' + t.name[0], t.name[1] + ' background'] })),
  ...TIERS.slice(1).map((t, i) => ({ lv: t.from, kind: 'frame', tier: i + 1, name: FRAME_REWARD[i] })),
  { lv: 10, kind: 'title', id: 'ten', name: ['Titel Op Stoom', 'Up to Speed title'] }, { lv: 125, kind: 'title', id: 'class', name: ['Titel Buiten Categorie', 'Off the Charts title'] }, { lv: 100, kind: 'show', id: 'legend', name: ['Binnenkomst Legende', 'Legend entrance'] },
  ...[10, 25, 50, 75, 100, 125, 150].map((lv, i) => ({ lv, kind: 'special', id: 'mile', k: i + 1, name: i ? [`Rand Mijlpaal, stap ${i + 1}`, `Milestone frame, step ${i + 1}`] : ['Rand Mijlpaal', 'Milestone frame'] })),
  { lv: 5, kind: 'badge', id: 'lv5', name: ['Badge First Climb', 'First Climb badge'] }, { lv: 20, kind: 'title', id: 'steady', name: ['Titel Stille Kracht', 'Quiet Strength title'] }, { lv: 30, kind: 'title', id: 'grind', name: ['Titel Volhouder', 'Grinder title'] }, { lv: 45, kind: 'title', id: 'floor', name: ['Titel Vloerkoning', 'King of the Floor title'] }, { lv: 65, kind: 'title', id: 'engine', name: ['Titel Motorblok', 'Engine title'] }, { lv: 85, kind: 'title', id: 'myth', name: ['Titel Mythe', 'Myth title'] }, { lv: 95, kind: 'title', id: 'edge', name: ['Titel Laatste Etappe', 'Final Stretch title'] }, { lv: 110, kind: 'title', id: 'beyond', name: ['Titel Voorbij de Top', 'Beyond the Summit title'] }, { lv: 150, kind: 'title', id: 'forever', name: ['Titel Voor Altijd', 'Forever title'] }, { lv: 25, kind: 'title', id: 'iron', name: ['Titel IJzeren Wil', 'Iron Will title'] }, { lv: 50, kind: 'special', id: 'fifty', name: ['Rand Halve Eeuw', 'Half Century frame'] }, { lv: 50, kind: 'title', id: 'half', name: ['Titel Halve Eeuw', 'Half Century title'] }, { lv: 75, kind: 'title', id: 'living', name: ['Titel Levende Legende', 'Living Legend title'] }, { lv: 100, kind: 'title', id: 'gravity', name: ['Titel Baas over de Zwaartekracht', 'Gravity Boss title'] },
  { lv: 25, kind: 'freeze', name: ['Derde streak-freeze', 'Third streak freeze'] }, { lv: 50, kind: 'freeze', name: ['Vierde streak-freeze', 'Fourth streak freeze'] },
].sort((a, b) => a.lv - b.lv);

export const STREAK_MILES = [[3, 10], [7, 25], [14, 50], [30, 100], [60, 200], [100, 400], [365, 1500]];
export const REST_MAX = 3; // rustdagen per week; meer zou een streak geven die nooit breekt
const DEFAULT_GOALS = { daily: 20, weekly: 100, monthly: 400, min: 5, rest: [], freeze: true };
export function goalsAt(list, day) { let g = null; for (const c of list || []) if (c.from <= day) g = c; const q = { ...DEFAULT_GOALS, ...(g || (list || [])[0]) }; return q.rest?.length > REST_MAX ? { ...q, rest: q.rest.slice(0, REST_MAX) } : q; }
