// Vensters die van onderen omhoog komen: duels, uiterlijk, badges.
import { L, T, num, esc, dateText } from '../i18n.js';
import { icon } from './icons.js';
import { store, set, saveSet, saveProfile, newId, saveKg, skipKg, myKg } from '../data/store.js';
import { card, act } from '../online/link.js';
import { KG, validKg, toUnit, fromUnit } from '../engine/energy.js';
import { dayKey, addDays } from '../engine/rules.js';
import { SPECIALS } from '../engine/frames.js';
import { TITLES } from '../engine/cosmetics.js';
import { ACH, CATS } from '../engine/achievements.js';
import { givenBy } from '../engine/outfit.js';
import { DUEL } from '../engine/duels.js';
import { achBadge, lockBadge, rareName } from './art.js';
import { shownPins } from './screens/base.js';
import { NUMBERS, myNumbers } from './screens/profile.js';
import { $, sheet, closeSheet, toast, stepper, bindSteppers, pbar } from './parts.js';
const pick = (e, sel, b) => e.querySelectorAll(sel).forEach((x) => x.setAttribute('aria-pressed', x === b));

export function duelSheet(id, fail) {
  const c = card(id); if (!c) return; const wk = Math.max(50, Math.ceil((store.S.comp.week || 50) / 50) * 50); let mode = 'minute', len = 7;
  sheet(`<h2>${L(`${esc(c.name)} uitdagen`, `Challenge ${esc(c.name)}`)}</h2><div class="pick">${['minute', 'day', 'race', 'sprint', 'versus', 'coop'].map((k) => `<button data-m="${k}" aria-pressed="${k === mode}"><span class="ico">${icon(DUEL[k].icon)}</span><span class="gr"><h3>${T(DUEL[k].name)}</h3><span class="mute sm">${T(DUEL[k].text)}</span></span></button>`).join('')}</div>
  <div data-len hidden class="col"><h3>${L('Hoe lang', 'How long')}</h3><div class="chips">${[3, 7, 14].map((x) => `<button class="chip" data-v="${x}" aria-pressed="${x === len}">${x} ${L('dagen', 'days')}</button>`).join('')}</div></div><div class="row sp" data-n hidden><h3 data-nt></h3><span data-ns></span></div><button class="btn p" data-s>${icon('send')}${L('Verstuur uitdaging', 'Send challenge')}</button>`, (e) => {
    const show = () => { $('[data-len]', e).hidden = !['versus', 'coop'].includes(mode); const n = ['race', 'coop'].includes(mode); $('[data-n]', e).hidden = !n; if (n) { $('[data-nt]', e).textContent = mode === 'race' ? L('Eerst naar', 'First to') : L('Samen halen', 'Reach together'); $('[data-ns]', e).innerHTML = mode === 'race' ? stepper('dn', 100, 10, 2000, 10) : stepper('dn', wk * 2, 50, 20000, 50); bindSteppers(e); } }; show();
    e.addEventListener('click', async (x) => {
      const m = x.target.closest('[data-m]'), v = x.target.closest('[data-v]'); if (m) { mode = m.dataset.m; pick(e, '[data-m]', m); show(); } if (v) { len = +v.dataset.v; pick(e, '[data-v]', v); }
      if (!x.target.closest('[data-s]')) return; const t = dayKey(Date.now()), n = ['race', 'coop'].includes(mode) ? +$('#dn', e).textContent : 0; closeSheet();
      try { await act('duel', { id: newId(), to: id, mode, n, start: t, end: addDays(t, len - 1), ts: Date.now() }); toast(L('Uitdaging verstuurd.', 'Challenge sent.')); } catch { fail(); }
    });
  });
}
// Welke drie cijfers er op je profiel staan. Een vierde kiezen laat de oudste vallen.
export function statSheet() {
  let l = myNumbers();
  sheet(`<h2>${L('Mijn top 3', 'My top 3')}</h2><p class="mute">${L('Kies er drie. Ze staan groot op je profiel.', 'Pick three. They sit big on your profile.')}</p><div class="fgrid two">${Object.entries(NUMBERS).map(([k, [t, v, , d]]) => `<button class="fpick" data-k="${k}"><b class="num" style="font-size:25px">${v(store.S)}</b><span class="sm b">${T(t)}</span><span class="xs mute">${d(store.S)}</span></button>`).join('')}</div><div class="stick"><button class="btn p" data-s>${L('Opslaan', 'Save')}</button></div>`, (e) => {
    const paint = () => e.querySelectorAll('[data-k]').forEach((b) => b.setAttribute('aria-pressed', l.includes(b.dataset.k))); paint();
    e.addEventListener('click', (x) => { const b = x.target.closest('[data-k]'); if (b) { const k = b.dataset.k; if (!l.includes(k)) l = [...l.slice(-2), k]; paint(); } if (x.target.closest('[data-s]')) { closeSheet(); saveProfile({ look: { ...store.profile.look, stats: l } }); } });
  });
}
// Je gewicht, voor de kcal-teller. Vóór je eerste training vragen we het vanzelf; zonder gewicht trainen mag ook. next: wat er daarna gebeurt.
export function kgSheet(next = null) {
  let u = set().unit; const now = myKg(), show = (n) => num(n, 1), read = (t) => { const v = parseFloat(String(t).trim().replace(',', '.')); return Number.isFinite(v) ? fromUnit(v, u) : null; };
  sheet(`<h2>${now ? L('Je gewicht', 'Your weight') : L('Wat weeg je?', 'What do you weigh?')}</h2><p class="mute">${L('Nodig om te schatten hoeveel kcal je verbrandt. Je gewicht blijft alleen op dit toestel.', 'Needed to estimate how many kcal you burn. Your weight stays on this device only.')}</p>
  <div class="seg" role="group" aria-label="${L('Eenheid', 'Unit')}">${['kg', 'lb'].map((x) => `<button type="button" data-u="${x}">${x}</button>`).join('')}</div>
  <div class="kg"><button type="button" class="ib" data-by="-1" aria-label="${L('Eén minder', 'One less')}">${icon('minus', 24)}</button><label><input id="kg" inputmode="decimal" autocomplete="off" maxlength="5" value="${now ? show(toUnit(now, u)) : ''}" aria-label="${L('Gewicht', 'Weight')}"><span data-un></span></label><button type="button" class="ib" data-by="1" aria-label="${L('Eén meer', 'One more')}">${icon('plus', 24)}</button></div><p class="sm c" data-note style="min-height:22px" aria-live="polite"></p>
  <button class="btn p" data-s>${next ? L('Opslaan en beginnen', 'Save and start') : L('Opslaan', 'Save')}</button>${next ? `<button class="btn o" data-skip>${L('Beginnen zonder kcal', 'Start without kcal')}</button>` : now ? `<button class="btn o d" data-clear>${L('Gewicht wissen', 'Clear weight')}</button>` : ''}`, (e) => {
    const f = $('#kg', e), note = $('[data-note]', e), b = $('[data-s]', e), good = () => validKg(read(f.value)), lim = (n) => num(Math.round(toUnit(n, u))), std = () => (u === 'lb' ? 165 : 75);
    const paint = () => { f.placeholder = std(); $('[data-un]', e).textContent = u; e.querySelectorAll('[data-u]').forEach((q) => q.setAttribute('aria-pressed', q.dataset.u === u)); f.style.width = `${(Math.max(2, f.value.length || 2) * 0.82 + 0.15).toFixed(2)}em`; b.disabled = !good(); note.textContent = f.value.trim() && !good() ? L(`Vul een gewicht in tussen ${lim(KG.min)} en ${lim(KG.max)} ${u}.`, `Enter a weight between ${lim(KG.min)} and ${lim(KG.max)} ${u}.`) : ''; };
    f.oninput = paint; f.onkeydown = (x) => { if (x.key === 'Enter' && good()) b.click(); };
    e.querySelectorAll('[data-by]').forEach((q) => { q.onclick = () => { const v = read(f.value), n = v == null ? std() : Math.round(toUnit(v, u) * 10) / 10 + +q.dataset.by; f.value = show(Math.max(toUnit(KG.min, u), Math.min(toUnit(KG.max, u), n))); paint(); }; });
    e.querySelectorAll('[data-u]').forEach((q) => { q.onclick = () => { const v = read(f.value); u = q.dataset.u; if (v != null) f.value = show(Math.round(toUnit(v, u) * 10) / 10); paint(); }; }); paint();
    b.onclick = async () => { const kg = read(f.value); closeSheet(); if (u !== set().unit) saveSet({ unit: u }); await saveKg(kg); if (next) next(); else toast(L('Gewicht opgeslagen.', 'Weight saved.')); };
    const s = $('[data-skip]', e), c = $('[data-clear]', e); if (s) s.onclick = async () => { closeSheet(); await skipKg(); next(); }; if (c) c.onclick = () => { closeSheet(); saveKg(null); };
  });
}
export function achSheet(id) {
  const a = ACH[id], S = store.S, at = S.ach[id]; if (!a) return; if (a.hidden && !at) return sheet(`<div class="c col" style="justify-items:center">${lockBadge(a, 148)}<h1>${L('Verborgen', 'Hidden')}</h1><p class="mute">${L('Je ziet pas wat dit is als je hem hebt gehaald. Train gewoon door, op gekke momenten en met mooie getallen.', 'You only see what this is once you have it. Just keep training, at odd moments and with nice numbers.')}</p><p class="sm"><b class="${a.rarity} rcol">${rareName(a.rarity)}</b></p></div><button class="btn" data-close>${L('Sluiten', 'Close')}</button>`); const cur = Math.min(a.n, S[a.metric] || 0);
  sheet(`<div class="c col" style="justify-items:center">${achBadge(a, !!at, 148, cur / a.n)}<h1>${esc(a.name)}</h1><p>${T(a.desc)}</p><p class="sm ${a.rarity}"><b class="rcol">${rareName(a.rarity)}</b> <span class="mute">${T(CATS[a.cat])}</span></p><div class="prz"><span>${icon('star', 18)}+${num(a.xp)} XP</span>${TITLES.filter((t) => t.by === a.id).map((t) => `<span>${icon('award', 18)}${L('Titel', 'Title')}: ${T(t.name)}</span>`).join('')}${Object.values(SPECIALS).filter((f) => f.ach === a.id).map((f) => `<span>${icon('medal', 18)}${L('Rand', 'Frame')}: ${T(f.name)}</span>`).join('')}${givenBy(a.id).map((x) => `<span>${icon(x.slot ? 'shirt' : 'image', 18)}${x.slot ? 'Avatar' : L('Achtergrond', 'Background')}: ${T(x.name)}</span>`).join('')}</div>${at ? `<p class="mute">${L('Behaald op', 'Unlocked on')} ${dateText(new Date(at), { day: 'numeric', month: 'long', year: 'numeric' })}</p>` : `<div style="width:100%" class="col t8">${pbar(cur / a.n)}<span class="row sp sm mute"><span>${num(cur, 1)} ${L('van', 'of')} ${num(a.n)}</span><span>${Math.floor((cur / a.n) * 100)}%</span></span></div>`}</div>${at ? `<button class="btn ${shownPins().includes(id) ? '' : 'p'}" data-a="pin:${id}">${icon(shownPins().includes(id) ? 'x' : 'pin')}${shownPins().includes(id) ? L('Van mijn profiel halen', 'Take off my profile') : L('Op mijn profiel zetten', 'Put on my profile')}</button><button class="btn" data-a="sharebadge:${id}">${icon('share-2')}${L('Badge delen', 'Share badge')}</button>` : ''}<button class="btn ${at ? 'o' : ''}" data-close>${L('Sluiten', 'Close')}</button>`);
}
