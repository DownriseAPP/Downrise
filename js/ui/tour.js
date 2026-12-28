// De tutorial: een rondleiding over je eigen schermen. Alles wat je ziet is echt: de app zelf staat eronder, een lichte rand wijst het onderdeel aan en een kaart legt het uit.
// Je plek wordt bij elke stap op dit toestel bewaard. Er zit bewust geen beloning aan vast: dit bestand raakt je trainingen en XP niet aan.
import { L, T, esc } from '../i18n.js';
import { BRAND } from '../brand.js';
import { icon } from './icons.js';
import { $, root, toast } from './parts.js';
import { figure, moveFigure } from './art.js';
import { releaseLit } from './litfigure.js';
import { store, set, saveProfile } from '../data/store.js';
import { online } from '../online/link.js';
import { kv } from '../data/idb.js';
import { Sim, makeScript, sampleScript } from '../vision/sim.js';
import { RepCounter } from '../vision/counter.js';
import { REASON_TEXT } from './trainer.js';
import { sfx, buzz } from './coach.js';

const fresh = () => !store.S?.sessions, NAVB = (k) => `nav [data-a="tab:${k}"]`;
// Per stap: to = [tab, scherm, argument, wat er open moet staan], at = wat er aangewezen wordt (het eerste dat bestaat), h en p = de tekst. tap: de speler tikt het onderdeel zelf aan.
const ALL = [
  { id: 'home', icon: 'house', name: ['Home', 'Home'], sub: ['Hoe je er vandaag voor staat', 'Where you stand today'], steps: [
    { to: ['home'], at: ['.view>.hero'], h: ['Dit is je dag', 'This is your day'], p: ['Het grote getal is hoeveel push-ups je vandaag deed. De balk onder de figuur vult zich tot je dagdoel.', 'The big number is how many push-ups you did today. The bar below the figure fills up to your daily goal.'] },
    { to: ['home'], at: ['.view .lvc'], h: ['Je level en je cijfers', 'Your level and numbers'], p: ['Wat lager staan je level, je record en je streak. Alles komt uit je eigen trainingen.', 'Further down you find your level, record and streak. It all comes from your own workouts.'] },
    { to: ['home'], at: [NAVB('train')], tap: true, h: ['Hier begint elke training', 'Every workout starts here'], p: ['Onderin wissel je van scherm. Tik maar eens op Train.', 'Switch screens at the bottom. Go ahead, tap Train.'] },
  ] },
  { id: 'train', icon: 'dumbbell', name: ['Push-up training', 'Push-up training'], sub: ['Starten, telefoon neerzetten en tellen', 'Starting, placing your phone and counting'], steps: [
    { to: ['train'], at: ['.view section.card:has([data-a="go:free"])', '.view [data-a="go:free"]'], h: ['Een training starten', 'Starting a workout'], p: ['Met Vrije training doe je er zoveel als je wilt. Eronder kies je op tijd, een vast aantal, sets of interval.', 'Free training lets you do as many as you like. Below it you pick timed, a fixed number, sets or interval.'] },
    { to: ['train', 'setup'], at: ['.view>section'], h: ['Zet je telefoon op de vloer', 'Put your phone on the floor'], p: ['Ongeveer twee meter naast je, ter hoogte van je borst. Vóór je neerzetten werkt ook.', 'About two metres beside you, level with your chest. In front of you works too.'] },
    { to: ['train', 'setup'], at: ['.view>.list'], h: ['Genoeg licht en ruimte', 'Enough light and room'], p: ['Zorg dat je hele lichaam in beeld past. Voor je begint laat de app zien of afstand, licht en ruimte goed zijn.', 'Make sure your whole body fits in view. Before you begin, the app shows whether distance, light and room are right.'] },
    { to: ['train', 'setup'], demo: true, h: ['De app telt zelf', 'The app counts for you'], p: ['De camera volgt je gewrichten. Alleen een hele push-up telt. Tik op een voorbeeld en zie het verschil.', 'The camera follows your joints. Only a full push-up counts. Tap an example to see the difference.'] },
  ] },
  { id: 'xp', icon: 'star', name: ['XP, levels en ranks', 'XP, levels and ranks'], sub: ['Wat je verdient en wat niet', 'What you earn and what you do not'], steps: [
    { to: ['home', 'levels'], at: ['[data-tour="xpbar"]'], h: ['XP brengt je omhoog', 'XP moves you up'], p: ['Een geldige push-up geeft XP. Met genoeg XP ga je een level omhoog, en omlaag gaat het nooit.', 'A valid push-up gives XP. Enough XP takes you up a level, and it never goes down.'] },
    { to: ['home', 'levels'], at: ['[data-tour="xphow"]'], h: ['Hier verdien je XP mee', 'What earns you XP'], p: ['Ook doelen, uitdagingen en records tellen. Halve push-ups, de app openen of deze tutorial geven niets.', 'Goals, challenges and records count too. Half push-ups, opening the app or this tutorial give nothing.'] },
    { to: ['home', 'ranks'], at: ['.view>section.card'], h: ['Je rank is iets anders', 'Your rank is different'], p: ['Die laat zien hoe goed je deze maand traint: regelmaat, techniek en aantal. Elke maand begint een nieuw seizoen.', 'It shows how well you train this month: consistency, technique and volume. A new season starts every month.'] },
  ] },
  { id: 'challenges', icon: 'swords', name: ['Uitdagingen', 'Challenges'], sub: ['Per dag, per week en speciaal', 'Daily, weekly and special'], steps: [
    { to: ['challenges', '', '', { ch: 'now' }], at: ['.view>section.col:has(.chl)'], h: ['Elke dag nieuwe uitdagingen', 'New challenges every day'], p: ['Je voortgang loopt vanzelf mee terwijl je traint. Eronder staan die van de week en de maand.', 'Your progress updates by itself while you train. Below are the ones for the week and month.'] },
    { to: ['challenges', '', '', { ch: 'now' }], at: ['.view .chl'], h: ['Hoe zwaarder, hoe meer XP', 'The harder, the more XP'], p: ['De streepjes laten zien hoe zwaar hij is voor jouw niveau. Sommige zijn expres moeilijk.', 'The bars show how hard it is for your level. Some are hard on purpose.'] },
    { to: ['challenges', '', '', { ch: 'now' }], at: ['.view [data-a="chtab:special"]'], tap: true, h: ['Zoek je meer?', 'Looking for more?'], p: ['Tik op Speciaal. Daar staan de zwaarste, met beloningen die je nergens anders krijgt.', 'Tap Special. That is where the hardest ones are, with rewards you get nowhere else.'] },
    { to: ['challenges', '', '', { ch: 'special' }], at: ['.view>.seg~*'], h: ['Je kiest zelf wanneer', 'You choose when'], p: ['Een speciale uitdaging begint pas als jij hem start. Er is dus geen haast.', 'A special challenge only begins when you start it. So there is no rush.'] },
  ] },
  { id: 'badges', icon: 'award', name: ['Badges', 'Badges'], sub: ['Hoe je ze vrijspeelt', 'How to unlock them'], steps: [
    { to: ['profile', 'collection', '', { col: 'badges', ach: 'all', rar: 'all', cat: 'all' }], at: ['.view>section.card'], h: ['Je verzameling', 'Your collection'], p: ['Voor grote en kleine mijlpalen krijg je een badge. Hier zie je hoeveel je er hebt.', 'You get a badge for milestones big and small. This shows how many you have.'] },
    { to: ['profile', 'collection', '', { col: 'badges', ach: 'all', rar: 'all', cat: 'all' }], at: ['.view .rarf'], h: ['Van gewoon tot mythisch', 'From common to mythic'], p: ['Hoe zeldzamer een badge, hoe meer XP hij geeft. Die komt vrij terwijl je traint.', 'The rarer a badge, the more XP it gives. That XP is released while you train.'] },
    { to: ['profile', 'collection', '', { col: 'badges', ach: 'all', rar: 'all', cat: 'all' }], at: ['.view .bsec .btile'], h: ['Zo speel je er een vrij', 'How to unlock one'], p: ['Tik later op een badge om te zien wat ervoor nodig is. Haal je hem, dan verschijnt hij na je training.', 'Tap a badge later to see what it takes. Once you earn it, it appears after your workout.'] },
  ] },
  { id: 'profile', icon: 'user', name: ['Profiel', 'Profile'], sub: ['Je avatar, doelen en instellingen', 'Your avatar, goals and settings'], steps: [
    { to: ['profile'], at: ['.view>.pro'], h: ['Dit ben jij', 'This is you'], p: ['Je avatar met je level en je rank. Hoe meer je traint, hoe meer je vrijspeelt.', 'Your avatar with your level and rank. The more you train, the more you unlock.'] },
    { to: ['profile'], at: ['.view [data-a="look"]'], h: ['Maak het van jou', 'Make it yours'], p: ['Achter dit palet kies je kleding, een rand om je foto, een achtergrond en een titel.', 'Behind this palette you pick clothes, a frame for your photo, a background and a title.'] },
    { to: ['profile'], at: ['.view [data-a="sub:goals"]'], h: ['Je eigen doelen', 'Your own goals'], p: ['Kies hier hoeveel push-ups je per dag wilt doen, en op welke dagen je rust.', 'Pick how many push-ups you want to do a day, and which days you rest.'] },
    { to: ['profile'], at: ['.view [data-a="sub:options"]'], h: ['Instellingen', 'Settings'], p: ['Voor meldingen, geluid, taal en je reservekopie. Ook deze tutorial vind je daar terug.', 'For notifications, sound, language and your backup. You also find this tutorial there.'] },
  ] },
  { id: 'stats', icon: 'chart-column', name: ['Statistieken', 'Statistics'], sub: ['Zien dat je sterker wordt', 'Seeing yourself get stronger'], steps: [
    { to: ['stats'], at: ['.view>.empty', '.view>section.card'], h: ['Word je sterker?', 'Are you getting stronger?'], p: () => (fresh() ? L('Na je eerste training staan hier je grafieken: per dag, week en maand, met je techniek erbij.', 'After your first workout your charts appear here: by day, week and month, with your technique.') : L('Hier zie je je push-ups en je techniek per dag, week en maand, en het verschil met de vorige periode.', 'Here you see your push-ups and technique by day, week and month, and the difference with the period before.')) },
    { to: ['stats'], at: ['.view [data-a="sub:history"]'], h: ['Al je trainingen', 'All your workouts'], p: ['Hier staat elke training. Tik er later een aan en je ziet hoe elke push-up ging.', 'Every workout is here. Tap one later to see how each push-up went.'] },
    { to: ['stats', 'records'], at: ['.view>:nth-child(2)'], h: ['Je records', 'Your records'], p: ['Je beste set, je beste dag en meer. Bij elk record zie je wanneer je het haalde.', 'Your best set, best day and more. Each record shows when you set it.'] },
  ] },
  { id: 'social', icon: 'users', name: ['Vrienden en ranglijst', 'Friends and leaderboard'], sub: ['Samen trainen en vergelijken', 'Training together and comparing'], when: () => online() && !!store.adapter && !store.needsLogin, steps: [
    { to: ['profile', 'friends'], at: ['.view>label'], h: ['Vrienden vinden', 'Finding friends'], p: ['Zoek op naam of spelersnummer, of stuur iemand een uitnodiging.', 'Search by name or player number, or send someone an invitation.'] },
    { to: ['challenges', 'duels'], at: ['[data-tour="duel"]'], h: ['Daag iemand uit', 'Challenge someone'], p: ['In een duel wint wie de meeste push-ups doet. Je kunt ook live tegelijk tegen een vriend.', 'In a duel, whoever does the most push-ups wins. You can also go live against a friend.'] },
    { to: ['home', 'board'], at: ['.view>.col'], h: ['Vergelijk jezelf', 'See how you compare'], p: ['Kies de hele wereld, je land of alleen je vrienden. Alleen push-ups met de camera tellen mee.', 'Pick the whole world, your country or just your friends. Only push-ups done with the camera count.'] },
  ] },
];
export const parts = () => ALL.filter((x) => !x.when || x.when());

// ---- Wat er bewaard wordt ----
// seen: welke onderdelen je zag. at: waar je gebleven was. open: de app sloot midden in de tutorial.
let mem = { seen: {}, at: null, open: false, done: 0 };
const isObj = (x) => !!x && typeof x === 'object' && !Array.isArray(x), keep = () => kv.set('tour', { v: 1, ...mem }).catch(() => {});
export async function loadTour() { const d = await kv.get('tour').catch(() => null); if (isObj(d)) mem = { seen: isObj(d.seen) ? d.seen : {}, at: isObj(d.at) && ALL.some((x) => x.id === d.at.p) ? d.at : null, open: !!d.open, done: d.done | 0 ? d.done : 0 }; }
export function forgetTour() { mem = { seen: {}, at: null, open: false, done: 0 }; }
export const tourState = () => { const l = parts(), i = mem.at ? l.findIndex((x) => x.id === mem.at.p) : -1; return { seen: mem.seen, done: !!mem.done || !!store.profile?.ext?.tour?.done, at: i < 0 ? null : { i, of: l.length, part: l[i] }, left: mem.open && i >= 0 && !cur }; };
// Eén keer in je profiel: afgerond of overgeslagen. Verder verandert de tutorial daar niets aan.
const note = (k) => { const t = store.profile?.ext?.tour || {}; if (store.profile && !t[k]) saveProfile({ ext: { ...store.profile.ext, tour: { ...t, [k]: Date.now() } } }); };
export const tourSkipped = () => note('skip');

// ---- De rondleiding zelf ----
let cur = null; // { host, list, i, s, only, el, timer }
export const touring = () => !!cur;
const calm = () => !set().motion || matchMedia('(prefers-reduced-motion:reduce)').matches;
// host.go(plek) opent het scherm, host.end(soort) sluit af. only: één onderdeel opnieuw bekijken.
export function startTour(host, { part = '', resume = false } = {}) {
  endTour(); const l = parts(), at = resume ? mem.at : null, only = part || at?.only || '', list = only ? l.filter((x) => x.id === only) : l; if (!list.length) return;
  const i = Math.max(0, at ? list.findIndex((x) => x.id === at.p) : 0), el = document.createElement('div'); el.className = 'tour' + (calm() ? ' still' : ''); el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', L('Tutorial', 'Tutorial'));
  el.innerHTML = '<button class="spot" tabindex="-1" aria-hidden="true"></button><section class="tcard"></section>'; root().append(el);
  cur = { host, list, i, s: Math.min(at?.s | 0, list[i].steps.length - 1), only: !!only, el, timer: 0 };
  el.addEventListener('click', (e) => { const b = e.target.closest('[data-t]'); if (e.target.closest('.spot')) return step(1); if (!b) return; const k = b.dataset.t; if (k === 'next') step(1); else if (k === 'back') step(-1); else if (k === 'close') leave(); else if (k === 'demo') demo(b.dataset.k); });
  paint(); cur.timer = setInterval(place, 160); addEventListener('resize', place);
}
export function endTour() { if (!cur) return; clearInterval(cur.timer); removeEventListener('resize', place); stopDemo(); cur.el.remove(); cur = null; root().classList.remove('tside'); root().querySelectorAll('[inert]').forEach((n) => { n.inert = false; }); }
// Kruisje of terug vanaf de eerste stap: weg, en hij komt niet vanzelf terug.
function leave() { const { host, only } = cur; mem.open = false; keep(); endTour(); if (!only && !tourState().done) note('skip'); host.end(only ? 'part' : 'closed'); if (!only) toast(L('Je vindt de tutorial terug bij Instellingen.', 'You can find the tutorial again in Settings.')); }
function step(d) {
  const p = cur.list[cur.i]; let { i, s } = cur; s += d;
  if (s >= p.steps.length) { mem.seen = { ...mem.seen, [p.id]: 1 }; i++; s = 0; } else if (s < 0) { i--; s = cur.list[i]?.steps.length - 1; }
  if (i < 0) return leave(); if (d > 0) { sfx.tick(); buzz(12, 'rep'); }
  if (i >= cur.list.length) { const { host, only } = cur; mem.at = null; mem.open = false; if (!only) mem.done = Date.now(); keep(); endTour(); if (!only) note('done'); return host.end(only ? 'part' : 'done'); }
  Object.assign(cur, { i, s }); paint();
}
export const tourBack = () => { if (cur) step(-1); };
const text = (x) => (typeof x === 'function' ? x() : T(x));
function paint() {
  const { list, i, s, el, only, host } = cur, p = list[i], q = p.steps[s]; stopDemo(); mem.at = { p: p.id, s, ...(only && { only: p.id }) }; mem.open = true; keep(); host.go(q.to);
  const first = !i && !s, last = i === list.length - 1 && s === p.steps.length - 1, k = (s + 1) / p.steps.length, now = only ? `${s + 1} ${L('van', 'of')} ${p.steps.length}` : `${i + 1} ${L('van', 'of')} ${list.length}`;
  const segs = only ? p.steps.map((_, j) => (j <= s ? 1 : 0)) : list.map((_, j) => (j < i ? 1 : j === i ? k : 0));
  $('.tcard', el).innerHTML = `<div class="row sp"><p class="sm"><b>${now}</b> <span class="mute">${T(p.name)}</span></p><button class="ib" data-t="close" aria-label="${L('Tutorial sluiten', 'Close tutorial')}">${icon('x', 22)}</button></div><div class="tbar" aria-hidden="true">${segs.map((v) => `<i><b style="width:${Math.round(v * 100)}%"></b></i>`).join('')}</div>
    <div class="tx" aria-live="polite"><h2 tabindex="-1">${text(q.h)}</h2><p>${text(q.p)}</p></div>${q.demo ? demoHtml() : ''}
    <div class="tnav"><button class="btn" data-t="back">${first ? L('Sluiten', 'Close') : L('Terug', 'Back')}</button><button class="btn p" data-t="next">${last ? L('Klaar', 'Done') : L('Verder', 'Next')}</button></div>`;
  el.classList.toggle('tap', !!q.tap); cur.need = true; cur.said = ''; place(); $('h2', el).focus({ preventScroll: true }); if (q.demo && !calm()) demo('good');
}
// Zet de lichtrand om het onderdeel en de kaart eronder of erboven. Loopt mee als het scherm verandert, draait of opnieuw tekent.
function place() {
  if (!cur) return; const { el } = cur, card = $('.tcard', el), spot = $('.spot', el), q = cur.list[cur.i].steps[cur.s], v = $('#app>.view'); if (!v) return;
  for (const n of root().querySelectorAll(':scope>.view,:scope>nav')) if (!n.inert) n.inert = true;
  const W = el.clientWidth, H = el.clientHeight, t = (q.at || []).map((x) => root().querySelector(x)).find(Boolean), zoom = (n) => (n.currentCSSZoom ? 1 : +getComputedStyle(document.documentElement).getPropertyValue('--tz') || 1), side = W > H && H <= 520; root().classList.toggle('tside', side);
  if (!t) { spot.style.opacity = 0; if (cur.at !== 'mid') { cur.at = 'mid'; card.dataset.at = 'mid'; } return; }
  const inView = v.contains(t), z = inView ? zoom(t) : 1, box = () => { const r = t.getBoundingClientRect(), o = el.getBoundingClientRect(); return { l: r.left * z - o.left, t: r.top * z - o.top, r: r.right * z - o.left, b: r.bottom * z - o.top }; }, ch = card.getBoundingClientRect().height * zoom(card), room = side ? H : H - ch - 24;
  if (cur.need && inView) { const b = box(), h = b.b - b.t, bar = $('.view>.bar', root())?.offsetHeight || 0, min = bar ? bar + 22 : 24, want = h > room - min - 12 ? min : Math.max(min, (room - h) / 2); v.scrollTop += (b.t - want) / z; }
  cur.need = false; const b = box(), at = side ? 'side' : b.b + 14 <= H - ch - 12 || b.t < ch + 24 ? 'low' : 'top', pad = 7; if (card.dataset.at !== at) card.dataset.at = at;
  const lim = side ? H - 8 : at === 'low' ? H - ch - 22 : H - 6, top = Math.max(6, b.t - pad), left = Math.max(6, b.l - pad), right = Math.min((side ? card.getBoundingClientRect().left * zoom(card) : W) - 6, b.r + pad), low = Math.max(top + 30, Math.min(lim, b.b + pad)), key = [left, top, right, low].map(Math.round).join();
  if (key !== cur.said) { cur.said = key; Object.assign(spot.style, { left: left + 'px', top: top + 'px', width: right - left + 'px', height: low - top + 'px', opacity: 1 }); }
}
addEventListener('keydown', (e) => { if (!cur) return; if (e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); leave(); } else if (e.key === 'ArrowRight') step(1); else if (e.key === 'ArrowLeft') step(-1); }, true);

// ---- Zelf zien wat telt ----
// Een nagebootste beweging gaat door dezelfde teller als bij een echte training. De uitkomst staat dus niet vast in deze tekst.
const SHOW = { good: [['Netjes', 'Clean'], [{ hold: 700 }, { n: 3, dur: 1700 }, { hold: 700 }]], half: [['Te ondiep', 'Shallow'], [{ hold: 700 }, { n: 3, dur: 1500, depth: 0.27 }, { hold: 700 }]], lock: [['Gebogen', 'Bent arms'], [{ hold: 700 }, { n: 3, dur: 1500, lock: 0.6 }]] };
let play = null;
const demoHtml = () => `<div class="tdemo"><div class="row" style="gap:14px"><span class="gr">${figure(1, { floor: true, fill: 0 })}</span><span class="c" style="min-width:62px"><b class="num" data-dn>0</b><br><span class="xs mute">${L('geteld', 'counted')}</span></span></div><p class="sm" data-dw aria-live="polite"></p><div class="seg" role="group" aria-label="${L('Voorbeeld', 'Example')}">${Object.entries(SHOW).map(([k, x]) => `<button data-t="demo" data-k="${k}" aria-pressed="false">${T(x[0])}</button>`).join('')}</div><p class="mute xs">${L('Een nagebootste beweging met de echte teller. Je eigen beelden blijven op je telefoon.', 'A simulated movement with the real counter. Your own video stays on your phone.')}</p></div>`;
function stopDemo() { if (!play) return; play.on = false; play = null; releaseLit(); }
function demo(k) {
  const box = $('.tdemo', cur?.el || document); if (!box || !SHOW[k]) return; stopDemo(); const me = play = { on: true }, svg = $('svg.fig', box), out = $('[data-dn]', box), why = $('[data-dw]', box), sc = makeScript(SHOW[k][1]), sim = new Sim({ yaw: 0 }), c = new RepCounter(), t0 = performance.now(); let was = '';
  box.querySelectorAll('[data-k]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.k === k)); out.textContent = '0'; why.textContent = L('Kijk mee', 'Watch'); why.className = 'sm mute';
  // De tijd loopt in vaste stapjes van een dertigste seconde, zodat een trage telefoon hetzelfde telt.
  let t = 0; (function go() {
    if (!me.on || !box.isConnected) return; const to = Math.min(sc.total, performance.now() - t0); let s = null;
    for (let n = 0; t < to && n < 12; n++) { t += 1000 / 30; s = sampleScript(sc, Math.min(t, sc.total - 1)); const f = sim.frame(s, t), o = c.update(f.lm, f.world, t, 0.75); if (o.rep && o.rep.reason !== 'start') { was = o.rep.ok ? 'ok' : o.rep.reason; out.textContent = c.valid; why.className = 'sm b ' + (o.rep.ok ? 'g' : 'red'); why.textContent = o.rep.ok ? L('Hele push-up, die telt', 'Full push-up, that counts') : `${REASON_TEXT[was]?.() || ''}, ${L('telt niet', 'does not count')}`; } }
    if (s) moveFigure(svg, s.p, c.valid / 3); if (t < sc.total) requestAnimationFrame(go); else { if (!c.valid && !was) { why.className = 'sm b red'; why.textContent = L('Geen hele push-up, telt niet', 'No full push-up, does not count'); } if (k !== 'lock') moveFigure(svg, 1, c.valid / 3); }
  })();
}

// ---- Het einde ----
// host.first: door naar de begeleide eerste training. host.home: gewoon beginnen.
export function tourEnd(host) {
  const done = !fresh(), el = document.createElement('div'); el.className = 'tour tend' + (calm() ? ' still' : ''); el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true');
  el.innerHTML = `<div class="tfin"><span class="tring">${icon('check', 58, 2.6)}</span><h1 tabindex="-1">${L(`Goed gedaan, ${esc(store.profile.name)}`, `Well done, ${esc(store.profile.name)}`)}</h1><p>${done ? L('Je hebt alles gezien. Een onderdeel nog eens bekijken kan bij Instellingen.', 'You have seen it all. You can look at any part again in Settings.') : L(`Je kent ${BRAND.name}. Nu het leukste deel: je eerste push-ups. Ik help je erbij, en vijf is genoeg.`, `You know ${BRAND.name}. Now the best part: your first push-ups. I will help you, and five is enough.`)}</p><ul>${parts().map((x) => `<li>${icon(x.icon, 22)}<span class="sm">${T(x.name)}</span></li>`).join('')}</ul></div><div class="col" style="gap:12px">${done ? `<button class="btn p xl" data-e="home">${L('Naar Home', 'Go to Home')}</button>` : `<button class="btn p xl" data-e="first">${L('Start mijn eerste training', 'Start my first workout')}</button><button class="btn o" data-e="home">${L('Straks', 'Later')}</button>`}</div>`;
  root().append(el); for (const n of root().querySelectorAll(':scope>.view,:scope>nav')) n.inert = true; sfx.win(); buzz([40, 60, 120], 'win'); $('h1', el).focus({ preventScroll: true });
  const bye = (k) => { el.remove(); root().querySelectorAll('[inert]').forEach((n) => { n.inert = false; }); host[k](); }; el.back = () => bye('home'); el.addEventListener('click', (e) => { const k = e.target.closest('[data-e]')?.dataset.e; if (k) bye(k); });
}
