// Herbruikbare bouwstenen: venster, melding, keuzeknoppen, viering.
import { L, T, low, esc, num, fmtDay } from '../i18n.js';
import { icon } from './icons.js';
import { TIERS, RANKS, tierOf } from '../engine/rules.js';
import { REWARDS, REWARD_ICON, givenBy, SLOTS } from '../engine/outfit.js';
import { itemArt } from './dress.js';
import { ACH } from '../engine/achievements.js';
import { tierBadge, rankEmblem, achBadge, figure, moveFigure, RARE, RARES, rareName, avatar } from './art.js';
import { SEASON_GOALS } from '../engine/season.js';
import { TARGETS } from '../engine/targets.js';
import { TITLES } from '../engine/cosmetics.js';
import { SPECIALS } from '../engine/frames.js';
import { sfx, buzz } from './coach.js';
import { TIER, CHEST_NAME } from '../engine/chests.js';
import { chestArt } from './chestart.js';

export const $ = (s, r = document) => r.querySelector(s);
export const root = () => $('#app');
let toastT;
export function toast(msg) { $('.toast')?.remove(); const t = document.createElement('div'); t.className = 'toast'; t.setAttribute('role', 'status'); t.textContent = msg; root().append(t); clearTimeout(toastT); toastT = setTimeout(() => t.remove(), 3200); }
export function sheet(html, bind) {
  closeSheet(); const last = document.activeElement, s = document.createElement('div'); s.className = 'sheet'; s.innerHTML = `<div role="dialog" aria-modal="true" tabindex="-1">${html}</div>`;
  s.addEventListener('click', (e) => { if (e.target === s || e.target.closest('[data-close]')) closeSheet(); });
  s._last = last; root().append(s); s.firstChild.focus({ preventScroll: true }); bind?.(s.firstChild); return s;
}
export function closeSheet() { const s = $('.sheet'); if (s) { s.remove(); s._last?.focus?.({ preventScroll: true }); } }
export const ask = (title, text, yes, { danger = false } = {}) => new Promise((ok) => {
  let done = false; const s = sheet(`<h2>${esc(title)}</h2><p class="mute">${esc(text)}</p><button class="btn ${danger ? 'd' : 'p'}" data-y>${esc(yes)}</button><button class="btn o" data-close>${L('Annuleer', 'Cancel')}</button>`, (el) => { $('[data-y]', el).onclick = () => { done = true; closeSheet(); ok(true); }; });
  new MutationObserver((_, o) => { if (!s.isConnected) { o.disconnect(); if (!done) ok(false); } }).observe(root(), { childList: true });
});
export const seg = (act, items, cur, label = '') => `<div class="seg" role="group" aria-label="${esc(label)}">${items.map(([v, t]) => `<button data-a="${act}:${v}" aria-pressed="${String(v) === String(cur)}">${esc(t)}</button>`).join('')}</div>`;
export const pbar = (p, cls = '') => `<div class="pb ${cls}" role="progressbar" aria-label="${L('Voortgang', 'Progress')}" aria-valuenow="${Math.round(Math.max(0, Math.min(1, p || 0)) * 100)}" aria-valuemin="0" aria-valuemax="100"><i style="width:${Math.max(0, Math.min(100, (p || 0) * 100)).toFixed(1)}%"></i></div>`;
export const stat = (v, t, extra = '') => `<div class="stat"><b>${v}</b><span>${t}</span>${extra}</div>`;
// Verschil met de vorige periode, in woord en kleur.
export const delta = (now, old, { good = 1, unit = '%' } = {}) => { if (now == null || !old) return now && old === 0 ? `<span class="delta g">${L('nieuw', 'new')}</span>` : ''; const d = unit === '%' ? Math.round((now / old - 1) * 100) : Math.round((now - old) * 10) / 10; if (!d) return `<span class="delta mute">${L('gelijk', 'same')}</span>`; return `<span class="delta ${d * good > 0 ? 'g' : 'red'}">${d > 0 ? '+' : ''}${num(d, 1)}${unit}</span>`; };
export const RECORD_NAME = { set: ['Meeste in één set', 'Most in one set'], minute: ['Meeste in één minuut', 'Most in one minute'], session: ['Meeste in één training', 'Most in one workout'], day: ['Meeste op één dag', 'Most in one day'], week: ['Meeste in één week', 'Most in one week'] };
export const stepper = (id, v, min, max, step = 1) => `<span class="step" data-step="${id}" data-min="${min}" data-max="${max}" data-by="${step}"><button type="button" aria-label="${L('Minder', 'Less')}" data-d="-1">${icon('minus')}</button><output id="${id}">${v}</output><button type="button" aria-label="${L('Meer', 'More')}" data-d="1">${icon('plus')}</button></span>`;
export function bindSteppers(r, on) {
  r.querySelectorAll('[data-step]').forEach((s) => { const o = s.querySelector('output'); let t, i;
    const go = (d) => { const by = +s.dataset.by, v = Math.max(+s.dataset.min, Math.min(+s.dataset.max, +o.textContent + d * by)); if (v !== +o.textContent) { o.textContent = v; on?.(o.id, v); } };
    s.querySelectorAll('button').forEach((b) => { b.onclick = () => go(+b.dataset.d); b.onpointerdown = () => { t = setTimeout(() => { i = setInterval(() => go(+b.dataset.d), 70); }, 450); }; b.onpointerup = b.onpointerleave = b.onpointercancel = () => { clearTimeout(t); clearInterval(i); }; }); });
}
export const sw = (act, on, label) => `<button class="sw" role="switch" aria-checked="${!!on}" aria-label="${esc(label)}" data-a="${act}"></button>`;

// Tekst en beeld bij een gebeurtenis, voor meldingen, feed en vieringen.
export function eventInfo(e) {
  switch (e.type) {
    case 'level': return { icon: 'star', text: L(`Level ${e.level} bereikt`, `Reached level ${e.level}`) };
    case 'rank': return { icon: 'chevrons-up', text: L(`Gepromoveerd naar ${RANKS[e.rank].name}`, `Promoted to ${RANKS[e.rank].name}`) };
    case 'demote': return { icon: 'trending-down', text: L(`Gedaald naar ${RANKS[e.rank].name}`, `Dropped to ${RANKS[e.rank].name}`) };
    case 'promo': return { icon: 'ticket', text: L(`Promotiewedstrijd voor ${RANKS[e.rank].name} begonnen`, `Promotion match for ${RANKS[e.rank].name} started`) };
    case 'promofail': return { icon: 'timer-reset', text: L(`Promotie naar ${RANKS[e.rank].name} niet gehaald`, `Promotion to ${RANKS[e.rank].name} missed`) };
    case 'star': return { icon: 'star', text: L(`Ster gehaald: ${T(SEASON_GOALS[e.id].name).toLowerCase()}`, `Star earned: ${T(SEASON_GOALS[e.id].name).toLowerCase()}`) };
    case 'season': return { icon: 'medal', text: L(`Seizoen ${fmtDay(e.month + '-01', { month: 'long' })} afgesloten als ${RANKS[e.rank].name}`, `Finished the ${fmtDay(e.month + '-01', { month: 'long' })} season as ${RANKS[e.rank].name}`) };
    case 'record': return { icon: 'trophy', text: `${T(RECORD_NAME[e.kind] || ['Record', 'Record'])}: ${num(e.n)}` };
    case 'ach': { const a = ACH[e.ach || e.id]; return a && { icon: a.icon, text: L(`Achievement "${a.name}" ontgrendeld`, `Unlocked "${a.name}"`) }; }
    case 'pr': return { icon: 'trophy', text: L(`Persoonlijk record: ${e.n} op rij`, `Personal record: ${e.n} in a row`) };
    case 'challenge': return { icon: 'swords', text: L(`Uitdaging voltooid: ${T(e.title) || ''}`, `Challenge completed: ${T(e.title) || ''}`) };
    case 'event': return { icon: 'party-popper', text: L(`Uitdaging voltooid: ${T(e.title) || e.name}`, `Challenge completed: ${T(e.title) || e.name}`) };
    case 'chest': return { icon: 'package', text: L(`${T(CHEST_NAME[e.tier])} verdiend`, `${T(CHEST_NAME[e.tier])} earned`) };
    case 'streak': return { icon: 'flame', text: L(`Streak van ${e.days} dagen`, `${e.days} day streak`) };
    case 'goal': return { icon: 'target', text: { day: L(`Dagdoel van ${e.n} gehaald`, `Daily goal of ${e.n} reached`), week: L(`Weekdoel van ${num(e.n)} gehaald`, `Weekly goal of ${num(e.n)} reached`), month: L(`Maanddoel van ${num(e.n)} gehaald`, `Monthly goal of ${num(e.n)} reached`) }[e.span] };
  }
  return null;
}

// ---- Vieringen, één voor één. Iedere soort heeft een eigen beweging; hoe hoger of zeldzamer, hoe groter. ----
// Per zeldzaamheid een eigen scène: hoe zeldzamer, hoe groter. [beweging, kracht, deeltjes, klank, duur van de deeltjes]
const SCENE = { common: ['soft', 0.08, 0, 'soft', 0], uncommon: ['soft', 0.1, 0, 'soft', 0], rare: ['open', 0.24, 46, 'sweep', 0.1], epic: ['open', 0.38, 80, 'sweep', 0.25], legendary: ['gold', 0.8, 150, 'gold', 0.8], mythic: ['myth', 1, 210, 'myth', 1] };
export async function celebrate(events, calm) {
  const list = [], of = (t) => events.filter((e) => e.type === t), last = (t) => of(t).at(-1), lv = last('level'), rk = last('rank'), pr = last('pr'), goal = of('goal').find((e) => e.span === 'day'), ch = [...of('challenge'), ...of('event')], rank = (e) => RARES.indexOf(ACH[e.id].rarity), ach = of('ach').filter((e) => ACH[e.id]).sort((a, b) => rank(b) - rank(a)), big = ach.filter((e) => rank(e) >= 2).slice(0, 4), small = ach.filter((e) => !big.includes(e));
  if (goal) list.push({ c: '#39ff6a', pw: 0.3, move: 'fig', art: `<div style="width:min(78vw,330px)">${figure(0, { id: 'celFig', floor: true, wr: goal.wr || '' })}</div>`, h: L('Dagdoel gehaald', 'Daily goal reached'), p: L(`${num(goal.n)} push-ups vandaag. Je streak staat.`, `${num(goal.n)} push-ups today. Your streak is safe.`), xp: goal.xp, n: 50 });
  // Een record: je oude record is een streep, en je nieuwe getal breekt erdoorheen.
  const best = pr || of('record').find((e) => e.top), also = best ? [...new Map(of('record').filter((e) => e !== best && e.prev >= 10).map((e) => [e.kind, e])).values()].slice(0, 2) : [];
  if (best) list.push({ c: '#ffc53d', pw: 0.6, move: 'rec', waves: 1, count: [best.prev, best.n], at: 620, snd: 'record', art: `<div class="rl" aria-hidden="true"><i></i><i></i><span>${num(best.prev)}</span></div><div class="big" data-count style="font-size:min(${best.n > 999 ? 34 : 46}vw,${best.n > 999 ? 140 : 190}px)">${best.n}</div>`, kind: `+${num(best.n - best.prev)}`, h: L('Nieuw record', 'New record'), p: pr ? L(`${pr.n} op rij. Je oude record was ${pr.prev}.`, `${pr.n} in a row. Your old record was ${pr.prev}.`) : L(`${T(RECORD_NAME[best.kind])}. Je oude record was ${num(best.prev)}.`, `${T(RECORD_NAME[best.kind])}. Your old record was ${num(best.prev)}.`), more: also.map((e) => `${T(RECORD_NAME[e.kind])}: ${num(e.prev)} → ${num(e.n)}`), n: 130 });
  if (ch.length) { const x = ch.reduce((a, e) => a + (e.xp || 0), 0); list.push({ c: '#7cc4ff', pw: 0.35, move: 'pop', art: `<svg class="tick" width="150" height="150" viewBox="0 0 100 100" fill="none" stroke="#7cc4ff" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"><circle cx="50" cy="50" r="44"/><path d="M31 52l13 13 26-29"/></svg>`, h: ch.length > 1 ? L(`${ch.length} uitdagingen voltooid`, `${ch.length} challenges completed`) : L('Uitdaging voltooid', 'Challenge completed'), p: ch.slice(0, 4).map((e) => T(e.title) || e.name).join('. '), xp: x, n: 50 }); }
  if (lv) {
    const t = TIERS[tierOf(lv.level)], from = of('level')[0].level, got = REWARDS.filter((q) => q.lv >= from && q.lv <= lv.level), pw = Math.min(1, 0.25 + lv.level / 125);
    const size = 170 + Math.round(60 * pw), fresh = tierOf(from) !== tierOf(lv.level) || t.from === lv.level, soon = REWARDS.find((q) => q.lv > lv.level);
    list.push({ c: t.color, pw, move: 'lvl', waves: lv.level >= 25 ? 2 : 1, art: `<span class="was">${tierBadge(Math.max(1, from - 1), size - 14)}</span><span class="now">${tierBadge(lv.level, size)}<i class="shine"></i></span><span class="lb"><i></i></span>`, kind: fresh ? L('Nieuwe titel', 'New title') : lv.level - from ? L(`${lv.level - from + 1} levels omhoog`, `Up ${lv.level - from + 1} levels`) : L('Level omhoog', 'Level up'), h: `Level ${lv.level}`, soon: got.length || !soon ? '' : `${L(`Op level ${soon.lv}`, `At level ${soon.lv}`)}: ${low(T(soon.name))}`, p: lv.level === 100 ? L('Dit halen bijna geen mensen. Vanaf hier schrijf je je eigen regels.', 'Hardly anyone gets here. From here on you write your own rules.') : t.from === lv.level ? L(`Je nieuwe titel is ${t.name}.`, `Your new title is ${t.name}.`) : t.name, got: got.length ? got.slice(-4) : null, me: lv.me, xp: lv.gain, n: Math.round(60 + 260 * pw), long: pw });
  }
  for (const e of of('target')) list.push({ c: '#39ff6a', pw: 0.5, move: 'slam', art: `<div class="big" style="font-size:min(34vw,150px)">${num(e.n)}</div>`, h: L('Eigen doel gehaald', 'Your own goal reached'), p: `${num(e.n)} ${T(TARGETS[e.kind].unit)}. ${L('Tijd voor een nieuw doel.', 'Time for a new goal.')}`, n: 90 });
  for (const e of of('frame')) list.push({ c: { streak: '#ff7a2e', rank: '#c0804a', total: '#dfe7ea', pure: '#39e6a0', days: '#ffc53d', forge: '#ff7a2e', ult: '#9fd8ff' }[e.id], pw: 0.45, move: 'pop', waves: 1, art: avatar({ name: e.name, av: e.av, fx: e.fx }, 168), h: e.first ? L('Nieuwe rand vrij', 'New frame unlocked') : L('Je rand is gegroeid', 'Your frame has grown'), p: `${T(SPECIALS[e.id].name)}. ${T(SPECIALS[e.id].how)}`, use: e.use, n: 80 });
  if (rk) list.push({ c: RANKS[rk.rank].color, pw: 0.35 + rk.rank * 0.07, move: 'drop', waves: 2, art: rankEmblem(rk.rank, 220, RANKS[rk.rank + 1] ? 3 : 0), h: RANKS[rk.rank].name, p: L('Je bent gepromoveerd. De eerste drie dagen kun je niet zakken.', "You've been promoted. You can't drop for the first three days."), n: 120 + rk.rank * 18 });
  // Zeldzame badges krijgen elk hun eigen moment, de rest staat samen op één rustig scherm.
  for (const e of big) {
    const a = ACH[e.id], [move, pw, n, snd, long] = SCENE[a.rarity], size = { rare: 168, epic: 184, legendary: 216, mythic: 232 }[a.rarity];
    list.push({ c: RARE[a.rarity], pw, move, snd, waves: move === 'myth' ? 2 : move === 'gold' ? 1 : 0, dust: true, kind: rareName(a.rarity), got: prizes(a), art: move === 'open' ? `<span class="lock">${achBadge(a, false, size, 1)}</span><span class="new">${achBadge(a, true, size)}<i class="shine"></i></span>` : `<span class="new">${achBadge(a, true, size)}<i class="shine"></i></span>${move === 'gold' ? `<span class="refl" aria-hidden="true">${achBadge(a, true, size)}</span>` : ''}`, h: a.name, p: `${T(a.desc)}.`, pot: e.xp, n, long });
  }
  for (const e of of('chest')) list.push({ c: RARE[TIER[e.tier]], pw: 0.16 + e.tier * 0.18, move: 'drop', waves: 1, dust: true, kind: L('Je krijgt een kist', 'You get a chest'), art: chestArt(e.tier, false, 230), h: T(CHEST_NAME[e.tier]), p: T(e.why), n: 40 + e.tier * 30, open: e.open });
  if (small.length) { const one = small.length === 1 && ACH[small[0].id], xp = small.reduce((a, e) => a + (e.xp || 0), 0), show = small.slice(0, 12); list.push({ c: one ? RARE[one.rarity] : '#39ff6a', pw: 0.08, move: 'soft', snd: 'soft', quiet: true, kind: one ? rareName(one.rarity) : '', art: one ? `<span class="new">${achBadge(one, true, 156)}<i class="shine"></i></span>` : `<div class="many">${show.map((e, i) => `<span class="new" style="--i:${i}">${achBadge(ACH[e.id], true, show.length > 6 ? 72 : 92)}</span>`).join('')}</div>`, h: one ? one.name : L(`${small.length} nieuwe badges`, `${small.length} new badges`), p: one ? `${T(one.desc)}.` : small.slice(0, 6).map((e) => ACH[e.id].name).join(', '), got: one ? prizes(one) : null, pot: xp, n: 0 }); }
  for (let i = 0; i < list.length; i++) if ((await one(list[i], i, list.length, calm)) === 'all') break;
}
const prizes = (a) => [...TITLES.filter((t) => t.by === a.id).map((t) => ({ kind: 'title', name: t.name })), ...Object.values(SPECIALS).filter((f) => f.ach === a.id).map((f) => ({ kind: 'special', name: [`Rand ${f.name[0]}`, `${f.name[1]} frame`] })), ...givenBy(a.id).map((x) => (x.slot ? { kind: x.slot, id: x.id, name: x.name } : { kind: 'theme', name: [`Achtergrond ${x.name[0]}`, `${x.name[1]} background`] }))];
function one(v, i, n, calm) {
  return new Promise((ok) => {
    const d = document.createElement('div'); d.className = `cel c-${v.move}${v.quiet ? ' quiet' : ''}`; d.style.setProperty('--cc', v.c); d.style.setProperty('--pw', v.pw); d.setAttribute('role', 'dialog'); d.setAttribute('aria-label', v.h);
    d.innerHTML = `<div class="rays"></div><canvas></canvas><div class="at">${v.waves ? '<div class="wave"></div>' : ''}${v.waves > 1 ? '<div class="wave w2"></div>' : ''}<div class="m-${v.move}">${v.art}</div></div>${v.kind ? `<span class="kd">${esc(v.kind)}</span>` : ''}<h1>${esc(v.h)}</h1><p style="font-size:18px;max-width:330px">${esc(v.p)}</p>${(v.more || []).map((q) => `<p class="sm">${esc(q)}</p>`).join('')}${v.soon ? `<p class="sm mute">${esc(v.soon)}</p>` : ''}${v.got ? v.got.map((q) => `<span class="got">${q.kind === 'frame' && v.me ? avatar({ ...v.me, fr: q.tier }, 46) : SLOTS[q.kind] ? itemArt(SLOTS[q.kind].find((x) => x.id === q.id), 46) : icon(REWARD_ICON[q.kind] || 'award', 19)}${L('Vrijgespeeld', 'Unlocked')}: ${esc(T(q.name))}</span>`).join('') : ''}${v.xp ? `<span class="got g">+${num(v.xp)} XP</span>` : ''}${v.pot ? `<span class="got g">+${num(v.pot)} XP ${L('in je badgepot', 'in your badge pot')}</span>` : ''}${v.use ? `<button class="btn s" data-use>${L('Zet om mijn foto', 'Put it on my photo')}</button>` : ''}<button class="btn p" style="width:230px;margin-top:12px">${v.open ? L('Openen', 'Open') : i < n - 1 ? L('Verder', 'Next') : L('Klaar', 'Done')}</button>${v.open ? `<button class="btn o" data-later style="width:230px">${L('Later openen', 'Open later')}</button>` : ''}${n > 1 ? `<p class="mute sm">${i + 1} ${L('van', 'of')} ${n}</p>${i < n - 1 ? ` <button class="mute sm" style="min-height:44px;padding:0 12px;text-decoration:underline" data-all>${L('Alles overslaan', 'Skip all')}</button>` : ''}` : ''}`;
    root().append(d); const still = calm || matchMedia('(prefers-reduced-motion:reduce)').matches; setTimeout(sfx[v.snd] || (v.pw > 0.6 ? sfx.epic : sfx.win), v.move === 'lvl' && !still ? 780 : 0); buzz(v.move === 'myth' ? [30, 90, 40, 90, 50, 700, 320] : v.move === 'gold' ? [40, 540, 220] : v.quiet ? 25 : v.pw > 0.6 ? [60, 60, 60, 60, 200] : [40, 60, 120], 'win');
    if (v.move === 'fig') { const f = $('#celFig', d); if (still) moveFigure(f, 1); else { const t0 = performance.now(); (function go(t) { const k = Math.max(0, Math.min(1, (t - t0) / 900)), e = 1 - (1 - k) ** 3; moveFigure(f, e); if (k < 1 && f.isConnected) requestAnimationFrame(go); })(t0); } }
    if (v.count && !still) { const el = $('[data-count]', d), [a, b] = v.count, t0 = performance.now() + (v.at || 0); el.textContent = a; (function go(t) { const k = Math.max(0, Math.min(1, (t - t0) / 800)); el.textContent = Math.round(a + (b - a) * (1 - (1 - k) ** 3)); if (k < 1 && el.isConnected) requestAnimationFrame(go); })(t0); }
    if (!still && v.n) setTimeout(() => confetti($('canvas', d), v.c, v.n, v.long || 0, v.dust), v.move === 'gold' ? 620 : v.move === 'myth' ? 1150 : v.move === 'drop' ? 480 : v.move === 'lvl' ? 900 : v.move === 'open' ? 760 : v.move === 'rec' ? 700 : 120);
    const us = $('[data-use]', d); if (us) us.onclick = () => { v.use(); us.disabled = true; us.textContent = L('Staat erom', 'Done'); };
    const b = $('.btn.p', d); b.focus({ preventScroll: true }); b.onclick = () => { d.remove(); if (v.open) v.open(ok); else ok(); }; const la = $('[data-later]', d); if (la) la.onclick = () => { d.remove(); ok(); }; const al = $('[data-all]', d); if (al) al.onclick = () => { d.remove(); ok('all'); };
  });
}
// Eén canvas, vaste hoeveelheid werk per beeld, en hij stopt vanzelf.
// dust: geen snippers maar gouddeeltjes die langzaam opstijgen en doven.
export function confetti(cv, color, count, long = 0, dust = false) {
  if (!cv?.isConnected) return; const x = cv.getContext('2d'), W = (cv.width = cv.clientWidth), H = (cv.height = cv.clientHeight), cols = [color, '#fff', '#39ff6a', color], life = 170 + long * 130;
  const p = Array.from({ length: Math.min(320, count) }, (_, i) => { const a = Math.random() * 6.283, s = 4 + Math.random() * (12 + long * 6), late = long > 0.5 && i % 3 === 0 ? 40 + (i % 4) * 22 : 0; return { x: W / 2, y: H * 0.4, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 4, r: 2.5 + Math.random() * 6, a: Math.random() * 6, w: (Math.random() - 0.5) * 0.3, c: cols[i % 4], late, dot: i % 5 === 0 }; });
  if (dust) for (const [i, q] of p.entries()) { const a = Math.random() * 6.283, s = 1.5 + Math.random() * 9; Object.assign(q, { vx: Math.cos(a) * s, vy: Math.sin(a) * s, r: 1 + Math.random() * 3.2, dot: true, up: 0.012 + Math.random() * 0.03, c: i % 3 ? color : i % 2 ? '#fff' : '#ffb347', late: i % 4 === 0 ? 20 + Math.random() * 70 : 0 }); }
  let t = 0, prev = 0; const go = (now) => {
    if (!cv.isConnected || t > life) return x.clearRect(0, 0, W, H); const k = prev ? Math.min(3, (now - prev) / 16.7) : 1; prev = now; t += k; x.clearRect(0, 0, W, H); const fade = Math.max(0, 1 - t / life), dr = 0.985 ** k;
    for (const q of p) { if (t < q.late) continue; if (dust) { q.vx *= 0.95 ** k; q.vy = q.vy * 0.95 ** k - q.up * k; } else { q.vy += 0.22 * k; q.vx *= dr; q.vy *= dr; } q.x += q.vx * k; q.y += q.vy * k; q.a += q.w * k; x.globalAlpha = dust ? fade * (0.45 + 0.55 * Math.abs(Math.sin(q.a + t * 0.06))) : fade; x.fillStyle = q.c; if (q.dot) { x.beginPath(); x.arc(q.x, q.y, q.r * 0.6, 0, 7); x.fill(); } else { const c = Math.cos(q.a), z = Math.sin(q.a); x.setTransform(c, z, -z, c, q.x, q.y); x.fillRect(-q.r, -q.r / 2.4, q.r * 2, q.r / 1.2); x.setTransform(1, 0, 0, 1, 0, 0); } }
    requestAnimationFrame(go);
  }; requestAnimationFrame(go);
}
