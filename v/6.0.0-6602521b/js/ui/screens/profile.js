// Profiel: je avatar groot in beeld, met wat je hebt bereikt eronder.
import { L, T, num, esc, fmtDay } from '../../i18n.js';
import { icon } from '../icons.js';
import { live } from '../../data/store.js';
import { requests, pending, duels, online } from '../../online/link.js';
import { ACH } from '../../engine/achievements.js';
import { playerCode, TITLES } from '../../engine/cosmetics.js';
import { LEVELS } from '../../engine/athlete.js';
import { stats } from '../../engine/compute.js';
import { CHEST, showOf } from '../../engine/outfit.js';
import { tierBadge, rankEmblem, achBadge, RARE, rareName } from '../art.js';
import { comingUp } from '../rewards.js';
import { backdrop, athlete } from '../hero.js';
import { yearMap, yearCount } from '../year.js';
import { RECORD_NAME, seg, stat, pbar } from '../parts.js';
import { halo, showFx } from '../halo.js';
import { store, ui, me, li, go, head, xpLine, xpPct, titleOf, titleColor, myTitle, shownPins, myRank, myWr, myBack, country, achList, RANKS } from './base.js';
import { owned } from './collection.js';
import { closed, chestLine } from './chests.js';

const pinRow = (l) => (l.length ? `<div class="pins" style="--n:${l.length}">${l.map((k) => `<button data-a="ach:${k}" class="${k === ui.fresh ? 'stamp' : ''}" aria-label="${esc(ACH[k].name)}">${achBadge(ACH[k], true, l.length > 4 ? 64 : 74)}</button>`).join('')}</div>` : '');
// Uitgelicht: je drie beste badges groot, in de kleur van hun zeldzaamheid. Heb je er meer gekozen, dan staan die er klein onder.
export function showcase(l, edit = false) {
  if (!l.length) return ''; const card = (k) => { const a = ACH[k], r = a.rarity; return `<button data-a="ach:${k}" class="r-${r} ${k === ui.fresh ? 'stamp' : ''}" style="--rc:${RARE[r]}">${achBadge(a, true, 82)}<b class="sm">${esc(a.name)}</b><span class="xs b rcol">${rareName(r)}</span></button>`; };
  return `<section class="col">${edit ? head(L('Uitgelicht', 'Featured'), 'col:badges', L('Kiezen', 'Choose')) : `<h2>${L('Uitgelicht', 'Featured')}</h2>`}<div class="show3" style="--n:${Math.min(3, l.length)}">${l.slice(0, 3).map(card).join('')}</div>${l.length > 3 ? pinRow(l.slice(3)) : ''}</section>`;
}
// Avatar met de boog van je rand erachter en je binnenkomst ervoor.
export const stage = (wr, fr, fx, show, o) => `${showFx(show)}<div class="arch">${halo(fr, fx)}${athlete(wr, o)}</div>`;
export const titleLine = (level, id, cc) => `<p class="${id ? `b tl r-${TITLES.find((t) => t.id === id)?.rarity}` : 'mute'}" ${id ? `style="color:${titleColor(id)}"` : ''}><span>${esc(titleOf(level, id))}</span>${cc ? `<span class="mute" style="font-weight:400">, ${esc(country(cc))}</span>` : ''}</p>`;
// Sterren van een seizoen: gehaalde seizoensdoelen, hooguit drie.
export const starRow = (n, size = 15) => (n ? `<span class="strs" role="img" aria-label="${n} ${L(n === 1 ? 'ster' : 'sterren', n === 1 ? 'star' : 'stars')}">${[1, 2, 3].map((i) => `<i class="${i <= n ? 'on' : ''}">${icon('star', size)}</i>`).join('')}</span>` : '');
export const medalRow = (l) => (l.length ? `<section class="col"><h2>${L('Seizoensmedailles', 'Season medals')}</h2><div class="medals">${l.slice().reverse().map((m) => `<span class="col ce t4 c">${rankEmblem(m.rank, 68)}${starRow(m.stars)}<span class="xs mute">${fmtDay(m.month + '-01', { month: 'short', year: '2-digit' })}</span></span>`).join('')}</div></section>` : '');
// Je top 3: je beste prestaties, groot en met de dag erbij. Je kiest zelf welke drie. Alles komt uit je eigen trainingen.
// Per cijfer: [naam, waarde, icoon, wat eronder staat].
const when = (d) => (d ? fmtDay(d, { day: 'numeric', month: 'long' }) : ''), rec = (k) => (S) => when(S.rec[k]?.day), recN = (k) => (S) => (S.rec[k] ? num(S.rec[k].n) : '-');
export const NUMBERS = {
  best: [['op rij', 'in a row'], (S) => num(S.bestSet), 'zap', (S) => when(S.prLog.at(-1)?.day)], day: [['op één dag', 'in one day'], (S) => num(S.bestDay), 'sunrise', rec('day')], bestAvg: [['techniek', 'technique'], (S) => (S.bestAvg ? num(S.bestAvg) : '-'), 'sparkles', (S) => (S.bestAvg ? L('beste training', 'best workout') : L('vanaf 20 push-ups', 'from 20 push-ups'))],
  minute: [['in een minuut', 'in one minute'], recN('minute'), 'timer', rec('minute')], session: [['in één training', 'in one workout'], recN('session'), 'rocket', rec('session')], week: [['in één week', 'in one week'], recN('week'), 'calendar-range', rec('week')],
  total: [['push-ups', 'push-ups'], (S) => num(S.total), 'dumbbell', () => L('in totaal', 'in total')], streakBest: [['dagen op rij', 'days in a row'], (S) => num(S.streakBest), 'flame', () => L('langste streak', 'longest streak')], streak: [['dagen streak', 'day streak'], (S) => num(S.streak), 'flame', () => L('op dit moment', 'right now')],
  sessions: [['trainingen', 'workouts'], (S) => num(S.sessions), 'play', () => L('tot nu toe', 'so far')], days: [['trainingsdagen', 'training days'], (S) => num(S.activeDays), 'calendar-check', () => L('tot nu toe', 'so far')], avg: [['per training', 'per workout'], (S) => (S.sessions ? num(S.total / S.sessions, 1) : '-'), 'repeat-2', () => L('gemiddeld', 'on average')],
  form: [['score', 'score'], (S) => { const f = live()[0]?.day, q = f && stats(S, f, S.today).score; return q ? num(q) : '-'; }, 'ruler', () => L('gemiddeld', 'on average')], badges: [['badges', 'badges'], (S) => num(achList().filter((a) => S.ach[a.id]).length), 'award', () => L('verdiend', 'earned')],
};
const START_NUMBERS = ['best', 'day', 'bestAvg'];
export const myNumbers = () => { const l = (Array.isArray(store.profile.look?.stats) ? store.profile.look.stats : []).filter((k, i, a) => Object.hasOwn(NUMBERS, k) && a.indexOf(k) === i); return [...l, ...START_NUMBERS.filter((k) => !l.includes(k))].slice(0, 3); };
const topThree = (S) => `<section class="col">${head(L('Mijn top 3', 'My top 3'), 'statpick', L('Kiezen', 'Choose'))}<div class="top3">${myNumbers().map((k) => { const [t, v, ic, d] = NUMBERS[k], n = v(S); return `<div class="${n.length > 4 ? 'long' : ''}">${icon(ic, 24)}<b class="num">${n}</b><span class="sm b">${T(t)}</span><span class="xs mute">${d(S) || '&nbsp;'}</span></div>`; }).join('')}</div></section>`;
// De prijzenkast: je records. Een leeg vak zegt meteen wat je nog kunt neerzetten.
function cups(S) {
  const I = { set: 'zap', minute: 'timer', session: 'rocket', day: 'sunrise', week: 'calendar-range' }; if (!S.sessions) return '';
  const cup = (ic, v, t, d, act) => `<button class="${v ? '' : 'none'}" data-a="${act}">${icon(ic, 22)}<b class="num">${v || '-'}</b><span class="sm b" style="line-height:1.25">${t}</span><span class="mute xs">${d}</span></button>`, none = L('Nog leeg', 'Still empty');
  return `<section class="col">${head(L('Prijzenkast', 'Trophy cabinet'), 'sub:records', 'Records')}<div class="cups">${Object.entries(RECORD_NAME).map(([k, t]) => { const r = S.rec[k]; return cup(I[k], r && num(r.n), T(t), r ? fmtDay(r.day, { day: 'numeric', month: 'short', year: '2-digit' }) : none, r?.id ? 'workout:' + r.id : 'sub:records'); }).join('')}${cup('flame', S.streakBest && num(S.streakBest), L('Langste streak', 'Longest streak'), S.streakBest ? L(S.streakBest === 1 ? 'dag' : 'dagen op rij', S.streakBest === 1 ? 'day' : 'days in a row') : none, 'sub:streak')}${cup('ruler', S.bestAvg && num(S.bestAvg), L('Beste techniek', 'Best technique'), S.bestAvg ? L('gemiddelde van een training', 'average of a workout') : L('Bij 20 of meer push-ups', 'With 20 or more push-ups'), 'tab:stats')}</div></section>`;
}
const chestSub = () => { const n = closed().length; return n ? `<span class="g b">${n === 1 ? L('Er staat er een klaar', 'One is waiting') : L(`Er staan er ${n} klaar`, `${n} are waiting`)}</span>` : L(`${Object.keys(store.S.box).length} van ${CHEST.length} dingen eruit`, `${Object.keys(store.S.box).length} of ${CHEST.length} items found`); };
// Overzicht: wat je uitlicht, je beste cijfers en je jaar.
function about(S, fresh, first) {
  return `${showcase(shownPins(), true)}${topThree(S)}
  ${fresh ? '' : `<section class="sheetn">${stat(num(S.streak), S.streak === 1 ? L('dag streak', 'day streak') : L('dagen streak', 'day streak'))}${stat(num(S.total), L('push-ups', 'push-ups'))}${stat(num(S.sessions), S.sessions === 1 ? L('training', 'workout') : L('trainingen', 'workouts'))}${stat(num(Math.round(S.secs / 360) / 10, S.secs < 36000 ? 1 : 0), L('uur getraind', 'hours trained'))}</section>
  <section class="col"><div class="row sp"><h2>${L('Je jaar', 'Your year')}</h2><span class="mute sm">${yearCount() === 1 ? L('1 trainingsdag', '1 training day') : L(`${num(yearCount())} trainingsdagen`, `${num(yearCount())} training days`)}</span></div><div class="card">${yearMap()}</div></section>`}
  <div class="list">${li('gauge', L('Trainingsniveau', 'Training level'), `${T(LEVELS[S.fit.level])}, ${S.fit.level + 1} ${L('van', 'of')} ${LEVELS.length}`, go, 'chfit')}${li('target', L('Mijn doelen', 'My goals'), '', go, 'sub:goals')}${li('flame', L('Streak en kalender', 'Streak and calendar'), '', go, 'sub:streak')}${li('history', L('Trainingsgeschiedenis', 'Workout history'), '', go, 'sub:history')}${li('milestone', L('Mijlpalen', 'Milestones'), first ? L(`Je traint sinds ${fmtDay(first, { day: 'numeric', month: 'long', year: 'numeric' })}`, `Training since ${fmtDay(first, { day: 'numeric', month: 'long', year: 'numeric' })}`) : L('Je tijdlijn tot nu toe', 'Your timeline so far'), go, 'sub:miles')}</div>`;
}
// Prijzen: kisten, je collectie, wat er nog komt, je records en je medailles.
const prizes = (S, have, all) => `${closed().length ? chestLine() : ''}<div class="list">${li('package', L('Kisten', 'Chests'), chestSub(), go, 'sub:chests')}<button class="li tap" data-a="sub:collection"><span class="ico">${icon('shapes')}</span><span class="gr col" style="gap:7px"><span class="row sp"><h3>${L('Collectie', 'Collection')}</h3><span class="mute sm nw">${num(have)} / ${num(all)}</span></span>${pbar(have / Math.max(1, all), 'thin')}</span>${go}</button></div>
  ${comingUp(S)}${cups(S)}${medalRow(S.medals)}`;
export function profile() {
  const S = store.S, p = store.profile, rk = myRank(S), open = duels().filter((d) => d.state === 'open' && d.to === store.uid).length, rq = requests().length, [have, all] = owned(), fresh = !S.sessions, who = me(), tab = ui.pro === 'prize' ? 'prize' : 'me', first = live()[0]?.day;
  const st = { local: ['smartphone', L('Alleen op dit toestel', 'On this device only')], syncing: ['refresh-cw', L('Synchroniseren…', 'Syncing…')], synced: ['cloud', L('Gesynchroniseerd', 'Synced')], offline: ['cloud-off', L(`Offline<span class="mr">, ${pending()} wachten</span>`, `Offline<span class="mr">, ${pending()} waiting</span>`)] }[store.status];
  return `<section class="pro${p.look?.accent ? ' accent' : ''}" style="--rk:${RANKS[S.rank].color}">${backdrop(myBack(), S.banner?.rank ?? S.rank)}
    <div class="ttl">${online() ? `<span class="pill" data-st="${store.status}">${icon(st[0], 17)}<span>${st[1]}</span></span>` : `<h1>${L('Profiel', 'Profile')}</h1>`}<span class="row t4"><button class="ib" data-a="playercard" aria-label="${L('Profiel delen', 'Share profile')}">${icon('share-2', 24)}</button><button class="ib" data-a="look" aria-label="${L('Mijn uiterlijk', 'My look')}">${icon('palette', 24)}</button><button class="ib" data-a="sub:options" aria-label="${L('Instellingen', 'Settings')}">${icon('settings', 24)}</button></span></div>
    ${stage(myWr(), who.fr, who.fx, showOf(p.look?.show, S.box), { fill: xpPct(S), act: 'look', label: L('Je avatar. Tik om hem aan te kleden', 'Your avatar. Tap to dress him') })}
    <p class="sm xl">${xpLine(S)}</p><button class="nm" data-a="editme" aria-label="${L('Profiel wijzigen', 'Edit profile')}"><h1>${esc(p.name)}</h1>${icon('pencil', 18)}</button><button class="tt" data-a="col:title" aria-label="${L('Titel kiezen', 'Pick a title')}">${titleLine(S.level, myTitle(), p.cc)}</button>
    <div class="lr"><button data-a="sub:levels">${tierBadge(S.level, 64)}<span><b>Level ${S.level}</b><span class="mute sm">${num(S.xp)} XP</span></span></button><button data-a="sub:ranks">${rankEmblem(S.rank, 64, rk.div)}<span><b>${rk.name}</b><span class="mute sm">${num(S.rp)} RP</span></span></button></div></section>
  ${seg('protab', [['me', L('Overzicht', 'Overview')], ['prize', L('Prijzen', 'Prizes')]], tab, L('Wat je bekijkt', 'What you look at'))}
  ${tab === 'me' ? about(S, fresh, first) : prizes(S, have, all)}
  ${online() && tab === 'me' ? `<div class="list">${li('users', L('Vrienden', 'Friends'), rq ? `<span class="g b">${L(`${rq} ${rq === 1 ? 'verzoek' : 'verzoeken'}`, `${rq} ${rq === 1 ? 'request' : 'requests'}`)}</span>` : '', go, 'sub:friends')}${li('swords', 'Duels', open ? `<span class="g b">${L(`${open} wacht op jou`, `${open} waiting for you`)}</span>` : '', go, 'sub:duels')}${li('trophy', L('Ranglijst', 'Leaderboard'), '', go, 'sub:board')}${store.uid ? li('id-card', L('Spelersnummer', 'Player number'), `<span style="letter-spacing:.04em">${playerCode(store.uid)}</span>`, `<span class="mute">${icon('copy', 20)}</span>`, 'copyid') : ''}</div>` : ''}
  <button class="btn" data-a="playercard">${icon('share-2')}${L('Deel mijn profiel', 'Share my profile')}</button>`;
}
