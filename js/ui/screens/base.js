// Gedeelde bouwstenen en de toestand van de schermen.
import { L, T, num, pu, esc, loc, dateOf } from '../../i18n.js';
import { icon } from '../icons.js';
import { store, set, live } from '../../data/store.js';
import { TIERS, RANKS, xpForLevel, rankName, division, RP, MAX_LEVEL } from '../../engine/rules.js';
import { frameOf, effectOf, themeIdOf } from '../../engine/card.js';
import { buildPlan } from '../../engine/plan.js';
import { ACHIEVEMENTS } from '../../engine/achievements.js';
import { online } from '../../online/link.js';
import { RARES } from '../badges.js';
import { pbar } from '../parts.js';
import { DIFF, diffOf } from '../../engine/challenges.js';
import { TITLES, titleName, hasTitle, cleanPins, PINS } from '../../engine/cosmetics.js';
import { wearOf, wearKey } from '../../engine/outfit.js';

export const ui = { ch: 'now', hard: null, rung: 0, scope: 'world', period: 'week', rank: null, board: null, pos: null, stat: '30', unit: '', metric: 'reps', ghost: true, off: 0, cmp: 'week', ach: 'all', rar: 'all', cat: 'all', kind: 'all', many: 0, cal: null, summary: null, notes: [], tpl: null, planAll: false, col: 'all', trial: null, day: null, fresh: '', lab: { move: 'good', view: 'side', light: 'good', build: 'mid', cam: 'still' }, labAll: null, cam: null, world: {} };
export const today = () => store.S.today;
export const me = () => ({ ...store.profile, fr: frameOf(store.profile, store.S.level), fx: effectOf(store.profile, store.S) });
export const bar = (t, extra = '') => `<div class="bar"><button class="ib" data-a="back" aria-label="${L('Terug', 'Back')}">${icon('chevron-left', 26)}</button><h1 class="cut">${esc(t)}</h1>${extra}</div>`;
export const li = (ic, t, d, right = '', act = '', cls = '') => `<${act ? 'button' : 'div'} class="li ${act ? 'tap' : ''} ${cls}" ${act ? `data-a="${act}"` : ''}><span class="ico">${icon(ic)}</span><span class="gr"><h3>${t}</h3>${d ? `<span class="mute sm">${d}</span>` : ''}</span>${right}</${act ? 'button' : 'div'}>`;
export const go = `<span class="mute">${icon('chevron-right', 20)}</span>`;
export const days = (n) => `${num(n)} ${n === 1 ? L('dag', 'day') : L('dagen', 'days')}`;
export const head = (t, act = '', label = L('Alles', 'All')) => `<div class="row sp"><h2>${t}</h2>${act ? `<button class="g sm b lnk" data-a="${act}">${label}</button>` : ''}</div>`;
export const planView = () => (store.profile.plan ? buildPlan(store.profile.plan, store.S) : null);
let lands = null, landsIn = '';
export const country = (cc) => { try { if (landsIn !== loc()) { lands = new Intl.DisplayNames([loc()], { type: 'region' }); landsIn = loc(); } return lands.of(cc); } catch { return cc; } };
const lvl = (S) => ({ a: xpForLevel(S.level), b: xpForLevel(S.level + 1) });
export const xpLine = (S) => { const { b } = lvl(S); return S.level >= MAX_LEVEL ? L('Hoogste level bereikt', 'Top level reached') : L(`Nog ${num(b - S.xp)} XP tot level ${S.level + 1}`, `${num(b - S.xp)} XP to level ${S.level + 1}`); };
export const xpPct = (S) => { const { a, b } = lvl(S); return S.level >= MAX_LEVEL ? 1 : (S.xp - a) / (b - a); };
export const titleOf = (level, id = '') => T(titleName(id, level));
export const myTitle = () => { const id = store.profile.look?.title; return hasTitle(id, store.S) ? id : ''; };
// Wat je avatar aanheeft en waar hij staat.
export const myWear = (S = store.S) => wearOf(store.profile.look?.wear, S.level, S.ach, S.box), myWr = () => wearKey(myWear()), myBack = () => themeIdOf(store.profile, store.S);
const myPins = () => cleanPins(store.profile.look?.pins, (k) => !!store.S.ach[k]);
// Zelf niets gekozen? Dan je vijf zeldzaamste badges.
export const bestAch = (S = store.S) => achList().filter((a) => S.ach[a.id]).sort((a, b) => RARES.indexOf(b.rarity) - RARES.indexOf(a.rarity) || b.n - a.n || S.ach[b.id] - S.ach[a.id]);
export const shownPins = () => { const l = myPins(); return l.length ? l : bestAch().slice(0, PINS).map((a) => a.id); };
export const titleColor = (id) => ({ uncommon: 'var(--uncommon)', rare: 'var(--rare)', epic: 'var(--epic)', legendary: 'var(--amber)', mythic: 'var(--mythic)' }[TITLES.find((t) => t.id === id)?.rarity] || '');
// Vijf streepjes en een woord: hoe zwaar een uitdaging is. Van Makkelijk tot Extreem, elk met een eigen kleur.
export const weight = (c, word = true) => { const d = diffOf(c); return `<span class="wgt d${d}"><span class="wb" aria-hidden="true">${[0, 1, 2, 3, 4].map((i) => `<i class="${i <= d ? 'on' : ''}"></i>`).join('')}</span>${word ? `<b>${T(DIFF[d])}</b>` : ''}</span>`; };
export const myRank = (S = store.S) => { const q = division(S.rp, S.rank, S.today); return { ...q, name: rankName(S.rank, S.rp, S.today), div: q.d }; };
export const dayDiff = (d) => Math.round((dateOf(d) - dateOf(today())) / 864e5);
// Eén missie: hoe zwaar, wat je moet doen, hoe ver je bent. Tikken geeft de uitleg; bij een dagmissie kun je hier meteen beginnen.
export const challenge = (c, act) => `<div class="li chl ${c.done ? 'fin' : ''}"><button class="gr row" data-a="chinfo:${c.id}"><span class="ico ${c.done ? 'done' : 'd' + diffOf(c)}">${icon(c.done ? 'check' : c.icon)}</span><span class="gr col"><span class="row sp">${weight(c)}<span class="xs nw ${c.done ? 'g b' : 'mute'}">+${c.xp} XP</span></span><h3>${esc(T(c.title))}</h3>${c.done ? `<span class="xs g b">${L('Voltooid', 'Done')}</span>` : `${pbar(c.cur / c.n)}<span class="xs mute">${num(c.cur)} ${L('van', 'of')} ${num(c.n)}</span>`}</span></button>${act && !c.done ? `<button class="btn s go" data-a="doch:${c.id}">${L('Start', 'Start')}</button>` : ''}</div>`;
export const emptyBox = (ic, h, p, btn = '') => `<div class="empty"><span class="mute">${icon(ic, 40)}</span><h3>${h}</h3>${p ? `<p class="mute sm">${p}</p>` : ''}${btn}</div>`;
export const seasonEnd = () => { const d = dateOf(today()), e = new Date(d); e.setMonth(e.getMonth() + 1, 1); return Math.round((e - d) / 864e5); };
export { store, set, live, pu, RP, RANKS, TIERS };
// Zonder server zijn er geen andere spelers. Badges en titels waar je iemand voor nodig hebt, laten we dan weg in plaats van ze onhaalbaar te tonen.
const SOCIAL = new Set(['friends', 'duelsWon', 'weekWins', 'levelWins']);
export const achList = () => (online() ? ACHIEVEMENTS : ACHIEVEMENTS.filter((a) => !SOCIAL.has(a.metric) || store.S.ach[a.id]));
export const reachable = (a) => online() || !SOCIAL.has(a.metric);
