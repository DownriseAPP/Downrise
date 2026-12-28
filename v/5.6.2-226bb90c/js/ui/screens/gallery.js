// Galerij: alles wat je kunt verzamelen in één overzicht, met één filter voor badges, kleding, achtergronden, binnenkomsten, titels en randen.
import { L, T, num, esc, dateText } from '../../i18n.js';
import { icon } from '../icons.js';
import { BACKS, SHOWS, showOf, since } from '../../engine/outfit.js';
import { TITLES, hasTitle } from '../../engine/cosmetics.js';
import { FRAMES, SPECIALS, frameRarity, fromLevel } from '../../engine/frames.js';
import { achBadge, lockBadge, avatar, RARES, rareName } from '../art.js';
import { seg, pbar, sheet } from '../parts.js';
import { ui, store, achList } from './base.js';
import { boxArt } from './chests.js';
import { has, real, hasFrame, frames, titles, howTo, frameHow } from './collection.js';

const KIND = () => ({ badge: ['Badges', 'Badge'], kit: [L('Kleding', 'Clothing'), L('Kleding', 'Clothing')], head: [L('Hoofd', 'Head'), L('Voor op je hoofd', 'Headwear')], aura: [L('Gloed', 'Glow'), L('Gloed', 'Glow')], back: [L('Achtergronden', 'Backgrounds'), L('Achtergrond', 'Background')], show: [L('Binnenkomst', 'Entrance'), L('Binnenkomst', 'Entrance')], title: [L('Titels', 'Titles'), L('Titel', 'Title')], frame: [L('Randen', 'Frames'), L('Rand om je foto', 'Photo frame')] });
const PAGE = 45, when = (ts) => dateText(new Date(ts), { day: 'numeric', month: 'long', year: 'numeric' });
// Alles op één rij: [soort, id, zeldzaamheid, heb je hem, sinds wanneer, het ding zelf].
function everything() {
  const S = store.S, box = (k) => S.box[k] || 0;
  return [
    ...achList().map((a) => ({ kind: 'badge', id: a.id, rarity: a.rarity, on: !!S.ach[a.id], at: S.ach[a.id] || 0, x: a })),
    ...real.map((x) => ({ kind: x.slot, id: x.id, rarity: x.rarity, on: has(x), at: has(x) ? since(x, S) : 0, x })),
    ...BACKS.map((x) => ({ kind: 'back', id: x.id, rarity: x.rarity, on: has(x), at: has(x) ? since(x, S) : 0, x: { ...x, slot: 'back' } })),
    ...SHOWS.map((x) => ({ kind: 'show', id: x.id, rarity: x.rarity, on: !!showOf(x.id, S.box), at: box('show:' + x.id), x })),
    ...titles().map((t) => ({ kind: 'title', id: t.id, rarity: t.rarity, on: hasTitle(t.id, S), at: S.ach[t.by] || box('title:' + t.id), x: { ...t, slot: 'title' } })),
    ...frames.map((f) => ({ kind: 'frame', id: String(f), rarity: frameRarity(f), on: hasFrame(f), at: hasFrame(f) ? (Number.isInteger(f) ? S.levelLog.find((e) => e.level >= fromLevel(f))?.ts || 0 : S.ach[SPECIALS[f].ach] || box('frame:' + f)) : 0, x: { slot: 'frame', id: f, name: Number.isInteger(f) ? FRAMES[f] : SPECIALS[f].name } })),
  ];
}
const nameOf = (q) => (q.kind === 'badge' ? (q.x.hidden && !q.on ? L('Verborgen', 'Hidden') : q.x.name) : T(q.x.name));
const pic = (q, n) => (q.kind === 'badge' ? (q.x.hidden && !q.on ? lockBadge(q.x, n) : achBadge(q.x, q.on, n, Math.min(1, (store.S[q.x.metric] || 0) / q.x.n))) : q.kind === 'frame' ? `<span class="bxf" style="width:${n}px;height:${n}px">${avatar({ name: store.profile.name, av: store.profile.av, ...(Number.isInteger(q.x.id) ? { fr: q.x.id } : { fr: 0, fx: `${q.x.id}:1:${SPECIALS[q.x.id].at[0]}` }) }, n * 0.8)}</span>` : boxArt(q.x, n));

export function allTab() {
  const all = everything(), mine = all.filter((q) => q.on), K = KIND(), f = ui.ach, r = ui.rar, k = K[ui.kind] ? ui.kind : 'all', rank = (q) => RARES.indexOf(q.rarity);
  const kindOk = (q) => k === 'all' || q.kind === k, stateOk = (q) => f === 'all' || (f === 'done') === q.on;
  // Wat je hebt: nieuwste eerst. Wat je nog niet hebt: het makkelijkste eerst.
  const l = all.filter((q) => kindOk(q) && stateOk(q) && (r === 'all' || q.rarity === r)).sort((a, b) => b.on - a.on || (a.on ? b.at - a.at || rank(b) - rank(a) : rank(a) - rank(b))), show = l.slice(0, ui.many || PAGE), base = all.filter(kindOk);
  const tile = (q) => `<button class="fpick itile ${q.rarity}${q.on ? '' : ' off'}" data-a="item:${q.kind}:${q.id}">${pic(q, 74)}<span class="sm b ${q.on ? '' : 'mute'}">${esc(nameOf(q))}</span><span class="xs rcol">${rareName(q.rarity)}</span></button>`;
  return `<section class="card col"><div class="row sp"><div class="col t4"><span class="big" style="font-size:46px">${num(mine.length)}</span><span class="mute sm">${L(`van ${num(all.length)} dingen verzameld`, `of ${num(all.length)} things collected`)}</span></div>${mine.length ? `<div class="gfan" aria-hidden="true">${mine.slice().sort((a, b) => rank(b) - rank(a) || b.at - a.at).slice(0, 3).map((q) => `<span class="${q.rarity}">${pic(q, 62)}</span>`).join('')}</div>` : ''}</div>${pbar(mine.length / all.length)}</section>
  <div class="rarf" role="group" aria-label="${L('Zeldzaamheid', 'Rarity')}">${RARES.map((x) => { const q = base.filter((y) => y.rarity === x); return `<button class="${x}" data-a="achr:${x}" aria-pressed="${r === x}"><b class="rcol">${rareName(x)}</b><span class="xs mute">${q.filter((y) => y.on).length} / ${q.length}</span></button>`; }).join('')}</div>
  <div class="col">${seg('achf', [['all', L('Alles', 'All')], ['done', L('Van jou', 'Yours')], ['todo', L('Nog niet', 'Locked')]], f, L('Stand', 'Status'))}<div class="chips slide" role="group" aria-label="${L('Soort', 'Kind')}">${[['all', L('Alle soorten', 'All kinds')], ...Object.entries(K).map(([x, t]) => [x, t[0]])].map(([x, t]) => `<button class="chip" data-a="gkind:${x}" aria-pressed="${k === x}">${t}</button>`).join('')}</div></div>
  <section class="col wide"><div class="row sp"><h2>${k === 'all' ? L('Alle soorten', 'All kinds') : K[k][0]}</h2><span class="mute sm" role="status">${L(`${num(l.length)} gevonden`, `${num(l.length)} found`)}</span></div>${show.length ? `<div class="fgrid">${show.map(tile).join('')}</div>` : `<div class="card c mute">${f === 'done' ? L('Hier heb je nog niets van.', 'You have none of these yet.') : L('Deze heb je allemaal.', 'You have all of these.')}</div>`}${l.length > show.length ? `<button class="btn" data-a="gmore">${L(`Nog ${num(l.length - show.length)} bekijken`, `Show ${num(l.length - show.length)} more`)}</button>` : ''}</section>`;
}
// Eén ding van dichtbij: hoe zeldzaam, waar het vandaan komt en wat je ermee kunt.
export function itemSheet(kind, id) {
  const q = everything().find((x) => x.kind === kind && x.id === id); if (!q) return; const how = kind === 'title' ? `${T(q.x.how)}.` : kind === 'frame' ? frameHow(q.x.id) : howTo(q.x);
  sheet(`<div class="col ce c ${q.rarity}">${pic(q, 148)}<span class="rcol b">${rareName(q.rarity)}</span><h1>${esc(nameOf(q))}</h1><p class="mute">${KIND()[kind][1]}</p></div><p class="c">${q.on ? (q.at ? L(`Verdiend op ${when(q.at)}.`, `Earned on ${when(q.at)}.`) : L('Deze heb je.', 'You have this one.')) : how}</p>
  ${q.on || kind !== 'title' ? `<button class="btn p" data-a="boxitem:${kind}:${id}">${q.on ? L('Gebruiken', 'Use it') : L('Op proef bekijken', 'Try it on')}</button>` : ''}<button class="btn" data-close>${L('Sluiten', 'Close')}</button>`);
}
