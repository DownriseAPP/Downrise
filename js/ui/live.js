// Live duel: uitnodigen, samen wachten, en de uitslag. Het tellen zelf doet het gewone trainingsscherm (trainer.js), met de stand van je vriend erbij.
import { L, num, esc } from '../i18n.js';
import { icon } from './icons.js';
import { store, set, newId } from '../data/store.js';
import { card, act, duels, friends } from '../online/link.js';
import { LiveRoom, canLive } from '../online/live.js';
import { LIVE_SECS, LIVE_OPEN } from '../engine/duels.js';
import { dayKey } from '../engine/rules.js';
import { avatar } from './art.js';
import { sfx, buzz } from './coach.js';
import { $, root, sheet, closeSheet, toast, confetti } from './parts.js';
import { me } from './screens/base.js';

const secsText = (s) => (s === 120 ? L('2 minuten', '2 minutes') : L(`${s} seconden`, `${s} seconds`)), nameOf = (id) => card(id)?.name || L('je vriend', 'your friend');
const sorry = (e) => toast(/too many/.test(e?.message || '') ? L('Je hebt vandaag al heel veel uitnodigingen verstuurd.', 'You have sent a lot of invitations today.') : L('Dat lukte niet. Kijk of je internet hebt.', "That didn't work. Check your internet."));
// Wat er nodig is om mee te doen. Dit gaat ook mee als de camera om toestemming vraagt en de app daarvoor herlaadt.
const cfgOf = (d) => ({ mode: 'timed', secs: d.n, duel: d.id, live: { id: d.other, name: nameOf(d.other), av: card(d.other)?.av || {}, fr: card(d.other)?.fr || 0, fx: card(d.other)?.fx || '' } });

// Tegen wie? Alleen je vrienden, met de meest actieve bovenaan.
export function livePick(go) {
  if (!canLive()) return toast(L('Live werkt zodra je online bent en bent ingelogd.', "Live works once you're online and signed in.")); const fr = friends().sort((a, b) => b.week - a.week); if (!fr.length) return go.friends(); if (fr.length === 1) return liveSheet(fr[0].id, go);
  sheet(`<h2>${L('Tegen wie?', 'Against whom?')}</h2><div class="list">${fr.map((c) => `<button class="li tap" data-f="${esc(c.id)}">${avatar(c, 46)}<h3 class="gr cut">${esc(c.name)}</h3><span class="g">${icon('radio')}</span></button>`).join('')}</div>`, (e) => { e.querySelectorAll('[data-f]').forEach((b) => { b.onclick = () => liveSheet(b.dataset.f, go); }); });
}
// go: { start(cfg), friends() }
export function liveSheet(id, go) {
  if (!canLive()) return toast(L('Live werkt zodra je online bent en bent ingelogd.', "Live works once you're online and signed in.")); const open = duels().find((d) => d.mode === 'live' && d.state === 'open' && d.other === id && d.to === store.uid); if (open) return liveInvite(open, go); // hij heeft jou net al uitgedaagd
  let secs = 60; sheet(`<div class="col ce c">${avatar(card(id) || { name: '?', av: {} }, 76)}<h2>${L(`Live tegen ${esc(nameOf(id))}`, `Live against ${esc(nameOf(id))}`)}</h2><p class="mute">${L('Jullie beginnen op dezelfde seconde en zien elkaars stand. Alleen het aantal gaat over internet, geen beeld.', 'You start on the same second and see each other’s score. Only the count goes over the internet, no video.')}</p></div><div class="chips" style="justify-content:center">${LIVE_SECS.map((s) => `<button class="chip" data-v="${s}" aria-pressed="${s === secs}">${secsText(s)}</button>`).join('')}</div><button class="btn p" data-s>${icon('radio')}${L('Uitdagen', 'Challenge')}</button><button class="btn o" data-close>${L('Annuleer', 'Cancel')}</button>`, (e) => {
    e.querySelectorAll('[data-v]').forEach((b) => { b.onclick = () => { secs = +b.dataset.v; e.querySelectorAll('[data-v]').forEach((x) => x.setAttribute('aria-pressed', x === b)); }; }); $('[data-s]', e).onclick = () => { closeSheet(); send(id, secs, go); };
  });
}
async function send(to, secs, go) {
  const id = newId(), t = dayKey(Date.now()); try { await act('duel', { id, to, mode: 'live', n: secs, start: t, end: t, ts: Date.now() }); } catch (e) { return sorry(e); } lobby({ id, other: to, n: secs }, go);
}
// De wachtkamer van wie uitdaagt. Neemt de ander aan, dan gaat bij allebei de camera aan.
function lobby(d, go) {
  $('.lob')?.remove(); const nm = esc(nameOf(d.other)), el = document.createElement('div'), t0 = Date.now(); el.className = 'cel lob'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', L('Wachten op je vriend', 'Waiting for your friend'));
  el.innerHTML = `<div class="duo"><span>${avatar(me(), 92)}<b>${L('Jij', 'You')}</b></span><b class="vs2">${icon('swords', 34)}</b><span class="wait">${avatar(card(d.other) || { name: '?', av: {} }, 92)}<b class="cut">${nm}</b></span></div><h1 data-h>${L(`Wachten op ${nm}`, `Waiting for ${nm}`)}</h1><p data-p aria-live="polite">${L(`${nm} ziet je uitnodiging zodra de app open is.`, `${nm} sees your invitation once the app is open.`)}</p><p class="sm mute">${secsText(d.n)}. ${L('Jullie hebben allebei versie 5.3 of nieuwer nodig.', 'You both need version 5.3 or newer.')}</p><button class="btn o" data-x data-bk>${L('Annuleer', 'Cancel')}</button>`;
  root().append(el); const room = new LiveRoom(d.id, d.n), bye = () => { room.close(); el.remove(); };
  $('[data-x]', el).onclick = async () => { $('[data-x]', el).disabled = true; await room.finish(); bye(); };
  const over = (h, p) => { room.close(); $('[data-h]', el).textContent = h; $('[data-p]', el).textContent = p; const x = $('[data-x]', el); x.textContent = L('Sluiten', 'Close'); x.disabled = false; x.onclick = () => el.remove(); };
  room.on((r) => {
    if (r.reply === 'yes') { bye(); sfx.win(); buzz([40, 60, 120], 'win'); return go.start(cfgOf(d)); }
    if (r.reply === 'no' || r.gone) return over(L(`${nameOf(d.other)} kan nu niet`, `${nameOf(d.other)} can't right now`), L('Probeer het straks nog eens.', 'Try again later.'));
    if (Date.now() - t0 > LIVE_OPEN) { room.finish(); over(L('Geen antwoord', 'No answer'), L('De uitnodiging is verlopen.', 'The invitation has expired.')); } else if (r.lost()) $('[data-p]', el).textContent = L('Je verbinding hapert…', 'Your connection is unstable…');
  });
}
// Je bent uitgedaagd.
export function liveInvite(d, go) {
  const nm = esc(nameOf(d.other)); sheet(`<div class="col ce c">${avatar(card(d.other) || { name: '?', av: {} }, 92)}<h2>${L(`${nm} daagt je live uit`, `${nm} challenges you live`)}</h2><p class="mute">${secsText(d.n)}. ${L('Leg een matje neer en zet je telefoon klaar. We tellen pas af als jullie allebei klaarliggen.', "Get your spot ready and place your phone. The countdown only starts when you're both in position.")}</p></div><button class="btn p" data-y>${icon('radio')}${L('Ik doe mee', "I'm in")}</button><button class="btn o" data-n>${L('Nu niet', 'Not now')}</button>`, (e) => {
    $('[data-n]', e).onclick = () => { closeSheet(); act('duelReply', d.id, false).catch(() => {}); };
    $('[data-y]', e).onclick = async () => { $('[data-y]', e).disabled = true; try { await act('duelReply', d.id, true); closeSheet(); go.start(cfgOf(d)); } catch (x) { closeSheet(); sorry(x); } };
  });
}
// Een nieuwe uitnodiging? Eén keer tonen, en alleen als je niets anders aan het doen bent.
const shown = new Set();
export const freshInvite = () => duels().find((d) => d.mode === 'live' && d.state === 'open' && d.to === store.uid && !shown.has(d.id)) || null;
export const sawInvite = (d) => shown.add(d.id);

// De uitslag. We wachten tot de laatste push-ups van je vriend binnen zijn, hooguit een paar tellen.
// Het verloop in één tekening: jouw lijn en die van je vriend, van de start tot de laatste seconde.
function raceChart(track, secs, mine, them) {
  if (!track || track.length < 3) return ''; const W = 320, H = 96, top = Math.max(1, mine, them), x = (t) => ((Math.min(t, secs) / secs) * (W - 8) + 4).toFixed(1), y = (n) => (H - 6 - (n / top) * (H - 16)).toFixed(1), l = [...track, [secs, mine, them]];
  const path = (i) => l.map((p, k) => (k ? `H${x(p[0])}V${y(p[i])}` : `M${x(p[0])} ${y(p[i])}`)).join('');
  return `<svg class="racec" viewBox="0 0 ${W} ${H}" role="img" aria-label="${L('Het verloop van het duel', 'How the duel went')}"><path d="M4 ${H - 6}H${W - 4}" stroke="rgba(255,255,255,.18)" stroke-width="1.5"/><path d="${path(2)}" fill="none" stroke="#7cc4ff" stroke-width="3" stroke-linejoin="round"/><path d="${path(1)}" fill="none" stroke="#39ff6a" stroke-width="3" stroke-linejoin="round"/></svg>`;
}
// Hoe vaak won jij van deze vriend, en hoe vaak andersom? Alleen afgeronde duels, zoals ze zijn nagekeken.
function headToHead(id, now) { const l = duels().filter((d) => d.other === id && d.id !== now && d.state === 'over' && d.mode !== 'coop'), a = l.filter((d) => d.won).length, b = l.filter((d) => !d.won && !d.draw).length; return a + b ? [a, b] : null; }
export function liveResult({ room, foe, w, track, turns = 0 }) {
  return new Promise((ok) => {
    const mine = Math.max(room.me, w?.reps | 0), el = document.createElement('div'), calm = !set().motion || matchMedia('(prefers-reduced-motion:reduce)').matches; el.className = 'cel lob res'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', L('Uitslag', 'Result'));
    const side = (c, n, name, k) => `<span class="${k}">${avatar(c, 92)}<b class="cut">${name}</b><b class="num big" data-${k}>${num(n)}</b></span>`;
    el.innerHTML = `<div class="rays"></div><canvas></canvas><h1 data-h>${L('Uitslag…', 'Result…')}</h1><div class="duo">${side(me(), mine, L('Jij', 'You'), 'a')}<b class="vs2">${icon('swords', 34)}</b>${side(foe, room.them, esc(foe.name), 'b')}</div><p data-p aria-live="polite">${L(`Even wachten op de laatste push-ups van ${esc(foe.name)}`, `Waiting for ${esc(foe.name)}'s last push-ups`)}</p><div data-race></div><div class="col" data-btn hidden style="width:100%"><button class="btn p" data-r>${icon('swords')}${L('Revanche', 'Rematch')}</button><button class="btn o" data-ok data-bk>${L('Bekijk je training', 'See your workout')}</button></div>`;
    root().append(el); let fin = false; const paint = () => { $('[data-b]', el).textContent = num(room.them); };
    const end = () => {
      if (fin) return; fin = true; off(); const b = room.them, won = mine > b, tie = mine === b; room.close(); paint(); el.classList.add(won ? 'won' : tie ? 'tie' : 'lost'); el.style.setProperty('--cc', won ? '#39ff6a' : tie ? '#7cc4ff' : '#9aa7a0'); el.style.setProperty('--pw', won ? 0.6 : 0.1);
      $('[data-h]', el).textContent = won ? L('Jij wint!', 'You win!') : tie ? L('Gelijkspel', 'A draw') : L(`${foe.name} wint`, `${foe.name} wins`); $('[data-p]', el).textContent = `${tie ? L('Precies evenveel.', 'Exactly the same.') : won ? L(`${num(mine - b)} meer dan ${foe.name}.`, `${num(mine - b)} more than ${foe.name}.`) : L(`Nog ${num(b - mine + 1)} en je had hem.`, `${num(b - mine + 1)} more and you had it.`)} ${L('De server kijkt de trainingen nog na.', 'The server still checks both workouts.')}`;
      const hh = headToHead(foe.id, room.id), say = [turns ? (turns === 1 ? L('De leiding wisselde één keer.', 'The lead changed once.') : L(`De leiding wisselde ${turns} keer.`, `The lead changed ${turns} times.`)) : '', hh ? L(`Eerdere duels: ${hh[0]} voor jou, ${hh[1]} voor ${esc(foe.name)}.`, `Earlier duels: ${hh[0]} for you, ${hh[1]} for ${esc(foe.name)}.`) : ''].filter(Boolean); $('[data-race]', el).innerHTML = `${raceChart(track, room.secs, mine, b)}${say.length ? `<p class="sm mute" style="margin-top:10px">${say.join(' ')}</p>` : ''}`;
      $('[data-btn]', el).hidden = false; $('[data-r]', el).focus({ preventScroll: true }); (won ? sfx.epic : tie ? sfx.win : sfx.end)(); buzz(won ? [60, 60, 60, 60, 200] : 60, 'win'); if (won && !calm) confetti($('canvas', el), '#39ff6a', 140, 0.4);
    };
    const late = room.start ? room.start + room.secs * 1000 + 5500 : 0, off = room.on((r) => { paint(); if (r.done || !late || r.now() > late) end(); }), t = setTimeout(end, Math.max(1500, late ? late - room.now() + 1500 : 0)); if (room.done) end();
    const bye = (k) => { clearTimeout(t); el.remove(); ok(k); }; $('[data-ok]', el).onclick = () => bye('ok'); $('[data-r]', el).onclick = () => bye('again');
  });
}
