// Collectie: alles wat je kunt verzamelen op één plek. Badges, je avatar, achtergronden, titels en randen.
// Wat je hebt, trek je hier meteen aan. Wat je nog niet hebt, kun je op proef bekijken; dan staat erbij hoe je het verdient.
import { L, T, num, esc, dateText } from '../../i18n.js';
import { icon } from '../icons.js';
import { ACH, CATS, PATHS } from '../../engine/achievements.js';
import { SLOTS, ITEMS, BACKS, SHOWS, MYTHIC, owns, showOf, since, wearKey } from '../../engine/outfit.js';
import { TITLES, titleName, hasTitle, PINS } from '../../engine/cosmetics.js';
import { FRAMES, SPECIALS, fxOf, levelFrame, fromLevel, frameRarity } from '../../engine/frames.js';
import { TIERS, RANKS, tierOf } from '../../engine/rules.js';
import { achBadge, lockBadge, avatar, RARE, RARES, rareName } from '../art.js';
import { itemArt } from '../dress.js';
import { scene } from '../scenes.js';
import { backdrop, athlete } from '../hero.js';
import { halo, showFx } from '../halo.js';
import { boxArt } from './chests.js';
import { seg, pbar } from '../parts.js';
import { ui, store, bar, achList, reachable, bestAch, myWear, myBack, myTitle, shownPins, titleColor, xpPct } from './base.js';
import { online } from '../../online/link.js';
import { allTab } from './gallery.js';

const TABS = () => [['all', L('Alles', 'All')], ['avatar', 'Avatar'], ['badges', 'Badges'], ['back', L('Achtergronden', 'Backgrounds')], ['title', L('Titels', 'Titles')], ['frame', L('Randen', 'Frames')]];
const WHERE = () => ({ kit: L('Kleding', 'Clothing'), head: L('Hoofd', 'Head'), aura: L('Gloed', 'Glow') });
export const has = (x) => owns(x, store.S.level, store.S.ach, store.S.box), real = ITEMS.filter((x) => x.id !== 'none' && x.id !== 'bare');
export const titles = () => TITLES.filter((t) => t.id !== 'duel' || online() || hasTitle('duel', store.S));
export const hasFrame = (f) => (Number.isInteger(f) ? f <= tierOf(store.S.level) : !!fxOf(f, store.S)), frames = [...Object.keys(SPECIALS), ...FRAMES.map((_, i) => i).slice(1)];
// Per soort: hoeveel je hebt en hoeveel er zijn.
export const count = (k) => { const S = store.S, l = { avatar: () => [real.filter(has).length, real.length], badges: () => { const A = achList(); return [A.filter((a) => S.ach[a.id]).length, A.length]; }, back: () => [BACKS.filter(has).length, BACKS.length], title: () => [titles().filter((t) => hasTitle(t.id, S)).length, titles().length], show: () => [SHOWS.filter((x) => showOf(x.id, S.box)).length, SHOWS.length], frame: () => [frames.filter(hasFrame).length, frames.length] }; return l[k](); };
export const owned = () => ['avatar', 'badges', 'back', 'title', 'frame', 'show'].map(count).reduce((a, b) => [a[0] + b[0], a[1] + b[1]]);
// Hoe je iets verdient, en wanneer je het kreeg.
const day = (ts) => dateText(new Date(ts), { day: 'numeric', month: 'long', year: 'numeric' });
export const howTo = (x) => (x.at === 'kist' ? L('Zit in een kist. Die verdien je met zware uitdagingen.', 'Comes from a chest. You earn those with hard challenges.') : typeof x.at === 'number' ? L(`Komt vrij op level ${x.at}. Jij bent level ${store.S.level}.`, `Unlocks at level ${x.at}. You are level ${store.S.level}.`) : x.at === MYTHIC ? L('Komt vrij met je eerste mythische badge.', 'Unlocks with your first mythic badge.') : `${L('Komt vrij met de badge', 'Unlocks with the badge')} ${ACH[x.at].name}: ${T(ACH[x.at].desc)}.`);
const got = (x) => { const t = since(x, store.S); return t ? L(`Verdiend op ${day(t)}.`, `Earned on ${day(t)}.`) : L('Had je vanaf het begin.', 'Yours from the start.'); };
const short = (x) => (x.at === 'kist' ? L('Uit een kist', 'From a chest') : typeof x.at === 'number' ? `Level ${x.at}` : x.at === MYTHIC ? L('Mythische badge', 'Mythic badge') : ACH[x.at].name);
const tag = (x, on) => `<span class="xs rcol">${rareName(x.rarity)}</span>${on ? '' : `<span class="xs mute lockl">${icon('lock', 13)}${esc(short(x))}</span>`}`;
const part = (t, k, n, inner) => `<section class="col"><div class="row sp"><h2>${t}</h2><span class="mute sm">${k} ${L('van', 'of')} ${n}</span></div>${inner}</section>`;

// Het voorbeeld bovenaan. Blijft in beeld terwijl je bladert, zodat je meteen ziet wat er verandert.
function preview(line, { name = false, title = myTitle() } = {}) {
  const S = store.S, t = ui.trial || {}, w = { ...myWear(), ...(t.slot && SLOTS[t.slot] ? { [t.slot]: t.id } : {}) }, b = t.slot === 'back' ? t.id : myBack(), sh = t.slot === 'show' ? t.id : showOf(store.profile.look?.show, S.box);
  return `<section class="pro mini${ui.fresh ? ' swap' : ''}${ui.trialAccent ?? store.profile.look?.accent ? ' accent' : ''}" style="--rk:${RANKS[S.rank].color}">${backdrop(b, S.banner?.rank ?? S.rank)}${showFx(sh)}${athlete(wearKey(w), { fill: xpPct(S), label: L('Zo ziet je avatar eruit', 'This is how your avatar looks') })}${name ? `<h2>${esc(store.profile.name)}</h2><p class="b" style="color:${titleColor(title) || 'var(--mute)'}">${esc(T(titleName(title, S.level)))}</p>` : ''}<p class="sm pline" aria-live="polite">${line}</p>${ui.trial ? `<button class="back" data-a="untry">${icon('undo-2', 18)}${L('Terug', 'Undo')}</button>` : ''}</section>`;
}
const onTrial = (x, name) => `<b>${esc(name)}</b> ${L('op proef.', 'on trial.')} ${howTo(x)}`;
function avatarTab() {
  const w = myWear(), t = ui.trial, x = t && SLOTS[t.slot]?.find((q) => q.id === t.id), last = ui.last && SLOTS[ui.last.slot]?.find((q) => q.id === ui.last.id);
  const tile = (i) => { const on = has(i); return `<button class="fpick itile ${i.rarity}${on ? '' : ' off'}" data-a="wear:${i.slot}:${i.id}" aria-pressed="${t ? t.slot === i.slot && t.id === i.id : w[i.slot] === i.id}">${itemArt(i, 74)}<span class="sm b">${T(i.name)}</span>${tag(i, on)}</button>`; };
  return `${preview(x ? onTrial(x, T(x.name)) : last ? `<b>${esc(T(last.name))}.</b> ${got(last)}` : L('Tik op iets om het aan te doen. Wat op slot zit, kun je passen.', 'Tap something to put it on. You can try on what is locked.'))}
  ${Object.entries(SLOTS).map(([k, l]) => { const q = l.filter((i) => real.includes(i)); return part(WHERE()[k], q.filter(has).length, q.length, `<div class="fgrid">${l.map(tile).join('')}</div>`); }).join('')}`;
}
function backTab() {
  const S = store.S, t = ui.trial, cur = t ? t.id : myBack(), x = t && BACKS.find((b) => b.id === t.id), mine = BACKS.find((b) => b.id === cur), [k, n] = count('back');
  const tile = (id, name, on, extra, r = '') => `<button class="fpick stile ${r}${on ? '' : ' off'}" data-a="bg:${id}" aria-pressed="${cur === id}"><span class="thumb">${scene(id, S.banner?.rank ?? S.rank)}</span><span class="sm b">${name}</span>${extra}</button>`;
  return `${preview(x ? onTrial(x, T(x.name)) : cur === 'rank' ? L('Je seizoensbeloning, deze maand.', 'Your season reward, this month.') : `<b>${esc(T(mine.name))}.</b> ${got(mine)}`)}
  ${part(L('Achtergronden', 'Backgrounds'), k, n, `<div class="fgrid">${S.banner ? tile('rank', L(`${RANKS[S.banner.rank].name}-banner`, `${RANKS[S.banner.rank].name} banner`), true, `<span class="xs mute">${L('Seizoensbeloning', 'Season reward')}</span>`) : ''}${BACKS.map((b) => tile(b.id, T(b.name), has(b), tag(b, has(b)), b.rarity)).join('')}</div>`)}
  ${shows()}
  <div class="list"><button class="li tap" data-a="accent" role="switch" aria-checked="${!!store.profile.look?.accent}"><span class="ico" style="color:${RANKS[S.rank].color}">${icon('minus')}</span><span class="gr"><h3>${L('Rankaccent', 'Rank accent')}</h3><span class="mute sm">${L(`Een streep in de kleur van ${RANKS[S.rank].name} onder je profiel`, `A line in the ${RANKS[S.rank].name} colour below your profile`)}</span></span><span class="sw" aria-hidden="true" aria-checked="${!!store.profile.look?.accent}"></span></button></div>`;
}
// Binnenkomst: wat er gebeurt als iemand je profiel opent.
function shows() {
  const S = store.S, cur = ui.trial?.slot === 'show' ? ui.trial.id : showOf(store.profile.look?.show, S.box), [k, n] = count('show'), x = ui.trial?.slot === 'show' && SHOWS.find((q) => q.id === ui.trial.id);
  return part(L('Binnenkomst', 'Entrance'), k, n, `<p class="mute sm">${x ? `<b>${T(x.name)}</b> ${L('op proef. Zit in een kist.', 'on trial. Comes from a chest.')}` : L('Dit gebeurt er als iemand je profiel opent.', 'This happens when someone opens your profile.')}</p><div class="fgrid"><button class="fpick" data-a="show:" aria-pressed="${!cur}"><span class="thumb bxs" style="width:74px;height:74px">${icon('user', 31)}</span><span class="sm b">${L('Geen', 'None')}</span></button>${SHOWS.map((q) => { const on = !!showOf(q.id, S.box); return `<button class="fpick itile ${q.rarity}${on ? '' : ' off'}" data-a="show:${q.id}" aria-pressed="${cur === q.id}">${boxArt(q, 74)}<span class="sm b">${T(q.name)}</span>${tag(q, on)}</button>`; }).join('')}</div>`);
}
function titleTab() {
  const S = store.S, cur = myTitle(), l = titles(), [k, n] = count('title'), order = (t) => (hasTitle(t.id, S) ? -RARES.indexOf(t.rarity) : 10 + RARES.indexOf(t.rarity));
  const row = (id, r, name, how, ok) => `<button data-a="settitle:${id}" aria-pressed="${cur === id}" ${ok ? '' : 'disabled'} class="${r}"><span class="ico" ${r ? `style="color:${RARE[r]}"` : ''}>${icon(ok ? 'award' : 'lock')}</span><span class="gr"><h3 ${r ? 'class="rcol"' : ''}>${name}</h3><span class="mute sm">${how}</span></span>${r ? `<span class="xs rcol nw">${rareName(r)}</span>` : ''}</button>`;
  return `${preview(L('Deze titel staat onder je naam, ook voor anderen.', 'This title sits under your name, for others too.'), { name: true })}
  ${part(L('Titels', 'Titles'), k, n, `<div class="pick">${row('', '', TIERS[tierOf(S.level)].name, L('Hoort bij je level en groeit vanzelf mee', 'Belongs to your level and grows with you'), true)}${l.slice().sort((a, b) => order(a) - order(b)).map((t) => row(t.id, t.rarity, T(t.name), T(t.how), hasTitle(t.id, S))).join('')}</div>`)}`;
}
export function frameHow(f) {
  const S = store.S, lv = S.level; if (Number.isInteger(f)) return !f ? L('Alleen je foto.', 'Just your photo.') : f > tierOf(lv) ? L(`Komt vrij op level ${fromLevel(f)}. Jij bent level ${lv}.`, `Unlocks at level ${fromLevel(f)}. You are level ${lv}.`) : L(`Vrijgespeeld op level ${fromLevel(f)}.`, `Unlocked at level ${fromLevel(f)}.`);
  const q = SPECIALS[f], left = q.at[0] - q.of(S); return T(q.how) + (left > 0 && f === 'total' ? L(` Nog ${num(left)} te gaan.`, ` ${num(left)} to go.`) : left > 0 && f === 'streak' ? L(` Nog ${left} ${left === 1 ? 'dag' : 'dagen'}.`, ` ${left} ${left === 1 ? 'day' : 'days'} to go.`) : '');
}
const spec = (box) => Object.keys(SPECIALS).filter((f) => SPECIALS[f].won && !!SPECIALS[f].box === !!box);
function frameTab() {
  const p = store.profile, S = store.S, lv = S.level, cur = ui.trial?.slot === 'frame' ? ui.trial.id : fxOf(p.look?.frame, S) ? p.look.frame : levelFrame(p.look, lv);
  const show = (f) => (Number.isInteger(f) ? { fr: f } : { fr: 0, fx: fxOf(f, S) || `${f}:1:${SPECIALS[f].at[0]}` }), nameOf = (f) => T(Number.isInteger(f) ? FRAMES[f] : SPECIALS[f].name);
  const cell = (f) => `<button class="fpick ${frameRarity(f)}${hasFrame(f) ? '' : ' off'}" data-a="frame:${f}" aria-pressed="${String(f) === String(cur)}"><span class="pv">${avatar({ name: p.name, av: p.av, ...show(f) }, 66)}</span><span class="sm b">${nameOf(f)}</span><span class="xs rcol">${rareName(frameRarity(f))}</span><span class="xs mute row t4">${hasFrame(f) ? (Number.isInteger(f) ? (f ? `Level ${fromLevel(f)}` : L('Altijd', 'Always')) : SPECIALS[f].won ? L('Verdiend', 'Earned') : L('Groeit mee', 'Grows with you')) : `${icon('lock', 13)}${Number.isInteger(f) ? `Level ${fromLevel(f)}` : SPECIALS[f].box ? L('Kist', 'Chest') : { streak: L('7 dagen', '7 days'), rank: 'Bronze', total: '1.000', fifty: 'Level 50' }[f] || L('Uitdaging', 'Challenge')}`}</span></button>`;
  return `<section class="card col ce c framep${ui.fresh ? ' swap' : ''}"><span class="fw">${avatar({ name: p.name, av: p.av, ...show(cur) }, 124)}</span><h2>${nameOf(cur)}</h2><p class="mute sm" aria-live="polite">${frameHow(cur)}</p>${ui.trial ? `<button class="btn s" data-a="untry">${L('Terug naar je eigen rand', 'Back to your own frame')}</button>` : ''}</section>
  <p class="mute sm">${L('Je foto met deze rand staat in de ranglijst, bij vrienden en op Home. Op je profiel komt er een boog achter je avatar.', 'Your photo with this frame shows in the leaderboard, with friends and on Home. On your profile an arch appears behind your avatar.')}</p>
  ${part(L('Groeien met je mee', 'Grow with you'), Object.keys(SPECIALS).filter((f) => !SPECIALS[f].won && hasFrame(f)).length, Object.keys(SPECIALS).filter((f) => !SPECIALS[f].won).length, `<div class="fgrid two">${Object.keys(SPECIALS).filter((f) => !SPECIALS[f].won).map(cell).join('')}</div>`)}
  ${part(L('Van speciale uitdagingen', 'From special challenges'), spec(0).filter(hasFrame).length, spec(0).length, `<div class="fgrid two">${spec(0).map(cell).join('')}</div>`)}
  ${part(L('Uit kisten', 'From chests'), spec(1).filter(hasFrame).length, spec(1).length, `<div class="fgrid two">${spec(1).map(cell).join('')}</div>`)}
  ${part(L('Per level', 'By level'), FRAMES.filter((_, i) => i && hasFrame(i)).length, FRAMES.length - 1, `<div class="fgrid">${FRAMES.map((_, i) => cell(i)).join('')}</div>`)}`;
}
// Zelfde meetwaarde bij elkaar, van laag naar hoog. Zo staat 7.500 tussen 5.000 en 10.000 en niet achteraan.
const ladder = (l) => { const at = {}; l.forEach((a, i) => { at[a.metric] ??= i; }); return l.slice().sort((a, b) => at[a.metric] - at[b.metric] || a.n - b.n); };
// Eén pad: elke stap een stukje, gevuld tot waar je bent. Rechts wat de volgende stap vraagt.
function path(S, p) {
  const v = S[p.metric] || 0, i = p.steps.findIndex((a) => !S.ach[a.id]), a = p.steps[i] || p.steps.at(-1), from = i > 0 ? p.steps[i - 1].n : 0, k = i < 0 ? 1 : Math.max(0, Math.min(1, (v - from) / (a.n - from)));
  return `<button class="li tap" data-a="ach:${a.id}">${achBadge(a, i < 0, 52, i < 0 ? 1 : v / a.n)}<span class="gr col" style="gap:8px"><span class="row sp"><h3>${T(p.name)}</h3><span class="xs mute nw">${i < 0 ? L('Helemaal klaar', 'All done') : `${num(v)} / ${num(a.n)}`}</span></span><span class="path" aria-hidden="true">${p.steps.map((_, j) => `<i><b style="width:${(i < 0 || j < i ? 100 : j === i ? k * 100 : 0).toFixed(0)}%"></b></i>`).join('')}</span><span class="mute xs">${i < 0 ? esc(a.name) : L(`Stap ${i + 1} van ${p.steps.length}: ${a.name}`, `Step ${i + 1} of ${p.steps.length}: ${a.name}`)}</span></span></button>`;
}
// De vijf plekken op je profiel. Een leeg vak vul je met een badge die je hebt.
const slots = () => { const l = shownPins(); return `<section class="col"><div class="row sp"><h2>${L('Op je profiel', 'On your profile')}</h2><span class="mute sm">${l.length} ${L('van', 'of')} ${PINS}</span></div><div class="pins" style="--n:${PINS}">${Array.from({ length: PINS }, (_, i) => (l[i] ? `<button data-a="ach:${l[i]}" class="${l[i] === ui.fresh ? 'stamp' : ''}" aria-label="${esc(ACH[l[i]].name)}">${achBadge(ACH[l[i]], true, 64)}</button>` : `<span class="hole" aria-hidden="true">${icon('plus', 20)}</span>`)).join('')}</div><p class="mute sm">${L('Tik op een badge die je hebt om hem hier neer te zetten of weg te halen.', 'Tap a badge you have to put it here or take it off.')}</p></section>`; };
// De badges: wat je hebt, wat er nog is, hoe zeldzaam het is en hoe ver je bent.
function badgeTab() {
  const S = store.S, A = achList(), f = ui.ach, rar = ui.rar, cat = ui.cat, own = (a) => !!S.ach[a.id], mine = bestAch(S), n = mine.length, top = mine[0], pct = (a) => Math.min(1, (S[a.metric] || 0) / a.n), plain = f === 'all' && rar === 'all' && cat === 'all', near = S.nextAch.filter((x) => x.pct > 0 && reachable(x.a)).slice(0, 3);
  const tile = (a) => { const on = own(a), hid = a.hidden && !on; return `<button class="btile ${a.rarity}" data-a="ach:${a.id}">${hid ? lockBadge(a, 88) : achBadge(a, on, 88, pct(a))}<span class="sm b ${on ? '' : 'mute'}">${hid ? L('Verborgen', 'Hidden') : esc(a.name)}</span><span class="xs rcol">${rareName(a.rarity)}</span></button>`; };
  const ok = (a) => (f === 'all' || (f === 'done') === own(a)) && (rar === 'all' || a.rarity === rar), cats = Object.entries(CATS).filter(([k]) => cat === 'all' || cat === k).map(([k, t]) => [k, t, ladder(A.filter((a) => a.cat === k)).filter(ok)]).filter(([, , l]) => l.length);
  return `<section class="card col"><div class="row" style="gap:18px">${top ? `<button data-a="ach:${top.id}" aria-label="${esc(top.name)}">${achBadge(top, true, 108)}</button>` : `<span class="mute">${icon('award', 60)}</span>`}<div class="gr col t8"><span class="big" style="font-size:46px">${Math.floor((n / A.length) * 100)}%</span><span class="mute sm">${L(`${n} van ${A.length} verzameld`, `${n} of ${A.length} collected`)}</span>${top ? `<span class="sm">${L('Zeldzaamste', 'Rarest')}: <b class="${top.rarity} rcol">${esc(top.name)}</b></span>` : ''}</div></div>${pbar(n / A.length)}</section>
  ${n && plain ? slots() : ''}
  <div class="rarf" role="group" aria-label="${L('Zeldzaamheid', 'Rarity')}">${RARES.map((r) => { const l = A.filter((a) => a.rarity === r); return `<button class="${r}" data-a="achr:${r}" aria-pressed="${rar === r}"><b class="rcol">${rareName(r)}</b><span class="xs mute">${l.filter(own).length} / ${l.length}</span></button>`; }).join('')}</div>
  <div class="col">${seg('achf', [['all', L('Alles', 'All')], ['done', L('Behaald', 'Unlocked')], ['todo', L('Nog niet', 'Locked')]], f, L('Stand', 'Status'))}<div class="chips slide" role="group" aria-label="${L('Soort', 'Kind')}">${[['all', L('Alle soorten', 'All kinds')], ...Object.entries(CATS).map(([k, t]) => [k, T(t)])].map(([k, t]) => `<button class="chip" data-a="achc:${k}" aria-pressed="${cat === k}">${t}</button>`).join('')}</div></div>
  ${near.length && plain ? `<section class="col"><h2>${L('Bijna binnen', 'Almost there')}</h2><div class="list">${near.map((x) => `<button class="li tap" data-a="ach:${x.a.id}">${achBadge(x.a, false, 56, x.pct)}<span class="gr"><h3>${esc(x.a.name)}</h3><span class="mute sm">${T(x.a.desc)}</span></span><b class="nw">${Math.floor(x.pct * 100)}%</b></button>`).join('')}</div></section>` : ''}
  ${plain ? `<section class="col"><h2>${L('Je lange paden', 'Your long paths')}</h2><div class="list">${PATHS.map((p) => path(S, p)).join('')}</div></section>` : ''}
  ${cats.length ? cats.map(([k, t, l]) => { const all = A.filter((a) => a.cat === k); return `<section class="col bsec"><div class="row sp"><h2>${T(t)}</h2><span class="mute sm">${all.filter(own).length} ${L('van', 'of')} ${all.length}</span></div><div class="grid3">${l.map(tile).join('')}</div></section>`; }).join('') : `<p class="mute">${L('Nog niets hier.', 'Nothing here yet.')}</p>`}`;
}
export const collectionSubs = {
  collection() {
    const [k, n] = owned(), cur = TABS().some(([t]) => t === ui.col) ? ui.col : 'all';
    return `${bar(L('Collectie', 'Collection'), `<span class="mute sm b" style="padding-right:8px">${Math.floor((k / n) * 100)}%</span>`)}${seg('col', TABS(), cur, L('Wat je bekijkt', 'What you look at'))}${{ all: allTab, avatar: avatarTab, badges: badgeTab, back: backTab, title: titleTab, frame: frameTab }[cur]()}`;
  },
};
