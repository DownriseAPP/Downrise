// Kisten: wat er klaarstaat, hoe je er een verdient, de kansen, en alles wat erin kan zitten. Er zit geen kans op niets en geen dubbel in, en je kunt ze niet kopen.
import { L, T, num, esc, fmtDay } from '../../i18n.js';
import { icon } from '../icons.js';
import { store, set, saveProfile } from '../../data/store.js';
import { dayKey, V53_DAY, V54_DAY } from '../../engine/rules.js';
import { CHEST } from '../../engine/outfit.js';
import { TIER, CHEST_NAME, CHEST_HOW, ODDS, inside, itemOf, draw } from '../../engine/chests.js';
import { chestArt } from '../chestart.js';
import { itemArt } from '../dress.js';
import { scene } from '../scenes.js';
import { showFx } from '../halo.js';
import { RARE, rareName, avatar } from '../art.js';
import { sfx, buzz } from '../coach.js';
import { $, root, pbar, confetti } from '../parts.js';
import { bar, go, me, myWear } from './base.js';

export const closed = (S = store.S) => S.chests.filter((c) => !c.item && !c.none && inside(c.tier, S.box).length);
const keyOf = (x) => `${x.slot}:${x.id}`, still = () => !set().motion || matchMedia('(prefers-reduced-motion:reduce)').matches;
// Eén plaatje voor alles wat uit een kist kan komen.
export const boxArt = (x, n) => (x.slot === 'back' ? `<span class="thumb" style="width:${n}px;height:${n}px">${scene(x.id)}</span>` : x.slot === 'frame' ? `<span class="bxf" style="width:${n}px;height:${n}px">${avatar({ ...me(), fr: 0, fx: x.id + ':1:1' }, n * 0.8)}</span>` : x.slot === 'show' ? `<span class="thumb bxs" style="width:${n}px;height:${n}px">${showFx(x.id)}${icon('user', n * 0.42)}</span>` : x.slot === 'title' ? `<span class="bxt ${x.rarity}" style="width:${n}px;height:${n}px">${icon('award', n * 0.4)}<b style="font-size:${Math.max(10, n * 0.115)}px">${T(x.name)}</b></span>` : itemArt(x, n));
const SLOT = () => ({ kit: L('Kleding', 'Clothing'), head: L('Hoofd', 'Head'), aura: L('Gloed', 'Glow'), back: L('Achtergrond', 'Background'), frame: L('Rand', 'Frame'), title: L('Titel', 'Title'), show: L('Binnenkomst', 'Entrance') });
const USE = () => ({ back: L('Als achtergrond', 'Use as background'), frame: L('Omdoen', 'Put it on'), title: L('Onder mijn naam', 'Under my name'), show: L('Aanzetten', 'Turn on') });
const putOn = (x) => saveProfile({ look: { ...store.profile.look, ...({ back: { theme: x.id }, frame: { frame: x.id }, title: { title: x.id }, show: { show: x.id } }[x.slot] || { wear: { ...myWear(), [x.slot]: x.id } }) } });
const kinds = (S) => (S.today >= V54_DAY ? [0, 1, 2, 3, 4] : [1, 2, 3]);
// Eén regel voor Home en Uitdagingen: er staat er een klaar, of hoe ver je deze week bent.
export function chestLine(always = false) {
  const S = store.S, l = closed(), c = l.slice().sort((a, b) => b.tier - a.tier)[0], wk = S.now.weekly, n = wk.filter((x) => x.done).length;
  if (c) return `<button class="card tap row moment" data-a="chest:${esc(c.ref)}" style="--gl:${RARE[TIER[c.tier]]}"><span class="ckt">${chestArt(c.tier, false, 62)}</span><span class="gr"><h3>${l.length > 1 ? L(`${l.length} kisten staan klaar`, `${l.length} chests are waiting`) : L(`Je hebt een ${T(CHEST_NAME[c.tier]).toLowerCase()}`, `You have a ${T(CHEST_NAME[c.tier]).toLowerCase()}`)}</h3><span class="mute sm">${L('Tik om te openen', 'Tap to open')}</span></span>${go}</button>`;
  if (!always || !inside(1, S.box).length) return '';
  return `<button class="card tap row" data-a="sub:chests"><span class="ckt dim">${chestArt(1, false, 62)}</span><span class="gr col t4"><h3>${L('Kist van deze week', "This week's chest")}</h3><span class="mute sm">${S.today < V53_DAY ? L('Vanaf maandag kun je ze verdienen', 'You can earn them from Monday') : S.chests.some((x) => x.ref === 'w:' + wk[0]?.from) ? L('Verdiend. Maandag kan er weer een.', 'Earned. Another one from Monday.') : L(`${n} van ${wk.length} weekuitdagingen gehaald`, `${n} of ${wk.length} weekly challenges done`)}</span>${pbar(n / Math.max(1, wk.length), 'thin')}</span>${go}</button>`;
}
// De kansen in woorden, uit dezelfde getallen als de trekking.
const oddsLine = (t) => `<span class="odds">${ODDS[t].map((p, i) => `<span style="color:${RARE[TIER[t + i]]}"><b>${p}%</b> ${rareName(TIER[t + i]).toLowerCase()}</span>`).join('')}</span>`;
export const chestSubs = {
  chests() {
    const S = store.S, l = closed().sort((a, b) => b.tier - a.tier), have = CHEST.filter((x) => S.box[keyOf(x)]).length, got = S.chests.filter((c) => c.item).reverse(), K = kinds(S), full = S.today >= V54_DAY;
    const how = (t) => `<div class="li"><span class="ckt">${chestArt(t, false, 66)}</span><span class="gr"><h3 class="rtx" style="color:${RARE[TIER[t]]}">${T(CHEST_NAME[t])}</h3><span class="mute sm">${T(CHEST_HOW[t])}</span>${full ? oddsLine(t) : ''}</span></div>`;
    const tile = (x) => { const on = !!S.box[keyOf(x)]; return `<button class="fpick itile ${x.rarity}${on ? '' : ' off'}" data-a="boxitem:${x.slot}:${x.id}">${boxArt(x, 74)}<span class="sm b">${T(x.name)}</span><span class="xs ${on ? 'g b' : 'mute'}">${on ? L('Van jou', 'Yours') : SLOT()[x.slot]}</span></button>`; };
    return `${bar(L('Kisten', 'Chests'))}${l.length ? `<section class="col ce c">${chestArt(l[0].tier, false, 230)}<h1>${T(CHEST_NAME[l[0].tier])}</h1><p class="mute">${esc(T(l[0].why))}</p><button class="btn p" data-a="chest:${esc(l[0].ref)}">${L('Openen', 'Open')}</button>${l.length > 1 ? `<p class="mute sm">${L(`Nog ${l.length - 1} daarna`, `${l.length - 1} more after this`)}</p>` : ''}</section>` : chestLine(true)}
    ${full ? '' : `<section class="note">${icon('info', 22)}<div class="gr"><b>${L('Vanaf 1 januari: vijf soorten', 'From 1 January: five kinds')}</b><p class="mute sm" style="margin-top:4px">${L('Dan komen er gewone en mythische kisten bij, en kan elke kist je verrassen met iets beters.', 'Common and mythic chests join, and every chest can surprise you with something better.')}</p></div></section>`}
    <section class="col"><h2>${L('Zo verdien je een kist', 'How to earn a chest')}</h2><div class="list">${K.map(how).join('')}</div><p class="mute sm">${full ? L('De percentages zijn de echte kansen. Het wordt nooit iets minder dan de kist zelf. ', 'The percentages are the real odds. It is never less than the chest itself. ') : ''}${L('Een week of maand telt vanaf de eerste dag. Van uitdagingen die je zelf start krijg je er per week hooguit één van elke soort.', 'A week or month counts from its first day. Challenges you start yourself give at most one of each kind a week.')}</p></section>
    ${TIER.map((r) => { const q = CHEST.filter((x) => x.rarity === r); return `<section class="col"><div class="row sp"><h2 class="rtx" style="color:${RARE[r]}">${rareName(r)}</h2><span class="mute sm">${q.filter((x) => S.box[keyOf(x)]).length} ${L('van', 'of')} ${q.length}</span></div><div class="fgrid">${q.map(tile).join('')}</div></section>`; }).join('')}
    <p class="mute sm">${L(`Je hebt er ${num(have)} van de ${CHEST.length}. Alles binnen een soort heeft evenveel kans, je krijgt nooit iets dubbel, en kisten zijn niet te koop. Is een soort op, dan komt er iets uit een andere soort uit.`, `You have ${num(have)} of ${CHEST.length}. Everything within a kind is equally likely, you never get a duplicate, and chests are not for sale. If a kind runs out, you get something from another kind.`)}</p>
    ${got.length ? `<section class="col"><h2>${L('Geopend', 'Opened')}</h2><div class="list">${got.slice(0, 40).map((c) => { const x = itemOf(c.item); return `<div class="li"><span class="itm">${boxArt(x, 50)}</span><span class="gr"><h3>${T(x.name)}</h3><span class="mute sm">${esc(T(c.why))}</span></span><span class="mute xs nw">${fmtDay(dayKey(c.ts))}</span></div>`; }).join('')}</div></section>` : ''}`;
  },
};
// Openen: de kist schudt en begint te gloeien in de kleur van wat erin zit, het deksel gaat open, en het komt omhoog. De keuze staat vast en bewaard vóór de animatie begint; de app sluiten verandert er niets aan.
let busy = false;
export function openChest(ref, after) {
  const S = store.S, c = S.chests.find((x) => x.ref === ref && !x.item && !x.none), [a, b] = crypto.getRandomValues(new Uint32Array(2)), x = c && !busy ? draw(c, S.box, a / 2 ** 32, b / 2 ** 32) : null; if (!x) return void after?.(); busy = true;
  const calm = still(), k = TIER.indexOf(x.rarity), col = RARE[x.rarity], luck = k > c.tier, wait = [800, 950, 1100, 1500, 1900][k]; saveProfile({ box: { ...store.profile.box, [ref]: keyOf(x) } });
  const d = document.createElement('div'); d.className = `cel chs r-${x.rarity}${calm ? ' still' : ''}`; d.style.setProperty('--cc', col); d.style.setProperty('--pw', 0.4 + k * 0.15); d.style.setProperty('--wt', wait + 'ms'); d.setAttribute('role', 'dialog'); d.setAttribute('aria-label', T(CHEST_NAME[c.tier]));
  d.innerHTML = `<div class="rays"></div><canvas></canvas><div class="box"><span class="hot"></span><span class="cl">${chestArt(c.tier, false, 260)}</span><span class="opn">${chestArt(c.tier, true, 260)}</span><span class="it">${boxArt(x, 148)}</span></div><div class="say"><span class="kd">${rareName(x.rarity)}</span><h1>${T(x.name)}</h1><p>${luck ? L(`Geluk! Beter dan een ${T(CHEST_NAME[c.tier]).toLowerCase()} normaal geeft.`, `Lucky! Better than a ${T(CHEST_NAME[c.tier]).toLowerCase()} usually gives.`) : L(`${SLOT()[x.slot]}, alleen uit een kist`, `${SLOT()[x.slot]}, only from a chest`)}</p></div><div class="col" style="width:100%"><button class="btn p" data-use>${USE()[x.slot] || L('Aantrekken', 'Put on')}</button><button class="btn o" data-ok data-bk>${L('Later', 'Later')}</button></div>`;
  root().append(d); const end = () => { busy = false; d.remove(); after?.(); };
  $('[data-ok]', d).onclick = end; $('[data-use]', d).onclick = () => { putOn(x); end(); };
  const pop = () => { d.classList.add('open'); (sfx[{ legendary: 'gold', mythic: 'myth' }[x.rarity]] || (k > 1 ? sfx.epic : sfx.win))(); buzz(k > 2 ? [60, 60, 60, 60, 260] : [40, 60, 160], 'win'); if (!calm) confetti($('canvas', d), col, 50 + k * 45, k / 4, true); };
  if (calm) pop(); else { buzz([30, 120, 30, 120, 30], 'win'); sfx.tick(); for (let t = 380; t < wait - 200; t += 380) setTimeout(() => d.isConnected && sfx.tick(), t); setTimeout(() => d.isConnected && pop(), wait); }
}
