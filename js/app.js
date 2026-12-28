// Start de app, regelt navigatie en alle knoppen.
import { L, T, setLang, getLang, esc, num, fmtDay, dateText } from './i18n.js';
import { icon } from './ui/icons.js';
import { BRAND } from './brand.js';
import { isClean } from './data/filter.js';
import { setup as nativeSetup, isNative, statusBar, share, saveFile, askNotes, notesAllowed, openNotes, canUpdate, phoneText } from './ui/native.js';
import { store, boot, set, live, saveProfile, saveSet, saveGoals, known, getLive, clearLive, addWorkout, removeWorkout, newId, recompute } from './data/store.js';
import { rawBackup, exportCsv, dailyCopy, copies } from './data/backup.js';
import { link, online, badName, worldTotal, card, act, sync, board as loadBoard, wipe, attach, setFriend, setBlock, asGuest, toLogin, lookForUpdate, notNow, contest, duels } from './online/link.js';
import { kv } from './data/idb.js';
import { ui, home, train, challenges, stats, profile, subs, planView, country } from './ui/views.js';
import { $, toast, sheet, closeSheet, ask, stepper, bindSteppers, celebrate, seg } from './ui/parts.js';
import { startWorkout, training, profile as profileBars } from './ui/trainer.js';
import { avatar, AV_COLORS, AV_ICONS, figure, moveFigure } from './ui/art.js';
import { duelSheet, statSheet, achSheet, kgSheet } from './ui/dialogs.js';
import { liveHero } from './ui/hero.js';
import { loginView } from './ui/login.js';
import { NEWS } from './news.js';
import { updateSheet } from './ui/update.js';
import { bindYear } from './ui/year.js';
import { cardSheet } from './ui/playercard.js';
import { shownPins, myWear, myWr } from './ui/screens/base.js';
import { SHOWS, showOf, SLOTS, BACKS, owns } from './engine/outfit.js';
import { SPECIALS, fxOf } from './engine/frames.js';
import { ACH } from './engine/achievements.js';
import { AIMS, techCue } from './ui/screens/start.js';
import { startTour, endTour, touring, tourBack, tourEnd, tourSkipped, loadTour, forgetTour } from './ui/tour.js';
import { unlock, sfx, speak, buzz } from './ui/coach.js';
import { bindCharts } from './ui/charts.js';
import { chSheet, fitSheet } from './ui/screens/challenges.js';
import { allowed, startOf } from './engine/challenges.js';
import { openChest } from './ui/screens/chests.js';
import { coachToday } from './engine/coach.js';
import { LiveRoom } from './online/live.js';
import { livePick, liveSheet, liveInvite, liveResult, freshInvite, sawInvite } from './ui/live.js';
import { notes, markRead, loadRead, isUnread, schedule, tryNote } from './ui/notes.js';
import { legalOf } from './legal.js';
import { makeFile, pickFile, openCopy, loadBk } from './ui/backup.js';
import { moveDays, buildPlan } from './engine/plan.js';
import { weekSheet, dayPicker, bindDays, focusSheet } from './ui/screens/plan.js';
import { PLANS, spreadDays, recovery, templateNow, cleanTemplate, TPL_GOALS } from './engine/planner.js';
import { dayKey, addDays, tierOf } from './engine/rules.js';
import { ivState, ivLine, ivLegend } from './ui/screens/train.js';
import { intro, introSetting, introReady, introSkip, introPlaying, introDone } from './ui/intro.js';
import { releaseLit } from './ui/litfigure.js';
import { playerCode, codeOf, hasTitle, PINS } from './engine/cosmetics.js';
import { newGoal, mainGoal } from './ui/screens/goal.js';
import { itemSheet } from './ui/screens/gallery.js';
import { shareImage, shareYear, shareBadge, inviteSheet } from './ui/shareimg.js';
import { yearOf } from './ui/screens/insight.js';
import { countOk, countNo } from './ui/telling.js';
import { tapes, wipeTapes } from './data/tapes.js';
// De intro speelt al sinds het openen van de pagina (zie introstart.js), terwijl de app erachter laadt. Hier wachten we alleen op zijn einde.
let opening = intro().then((land) => { opening = null; if (land) lastP = land.p; if (mode() === 'light') releaseLit(); });

let lastP = 0; // stand van de figuur op het dashboard
const app = $('#app'), TABS = { home, train, challenges, stats, profile }, HASH = { options: 'instellingen' };
let tab = 'home', stack = [], shown = '', move = '';
const NAV = [['home', 'house', () => 'Home'], ['challenges', 'swords', () => L('Uitdagingen', 'Challenges')], ['train', 'dumbbell', () => L('Train', 'Train')], ['stats', 'chart-column', () => L('Statistieken', 'Statistics')], ['profile', 'user', () => L('Profiel', 'Profile')]];

// Licht of donker. 'auto' volgt je telefoon, ook als die 's avonds omschakelt.
const sys = matchMedia('(prefers-color-scheme:light)'), mode = () => { const t = set().theme; return t === 'auto' ? (sys.matches ? 'light' : 'dark') : t === 'light' ? 'light' : 'dark'; };
sys.addEventListener?.('change', () => { if (set().theme === 'auto' && store.profile && !training()) draw(); });
addEventListener('resize', () => { if (store.profile && !training()) look(); }); // gedraaid of op een ander scherm gezet: de letters passen zich aan
// ---- Tekenen ----
function look() { const s = set(); if (store.profile) { setLang(s.lang); try { localStorage.setItem('repup-lang', getLang()); } catch { /* */ } } // zonder profiel geldt de taal van de telefoon
  const md = mode(); document.documentElement.dataset.mode = md; const tz = Math.max(1, Math.min({ n: 1, l: 1.12, x: 1.25 }[s.text] || phoneText(), Math.floor(innerWidth / 2.88) / 100)); // op een smal scherm blijft er altijd ruimte over voor de opmaak
   document.documentElement.dataset.text = tz >= 1.18 || innerWidth / tz < 330 ? 'x' : tz > 1 ? 'l' : 'n'; document.documentElement.style.setProperty('--tz', tz); if (look.last !== md) { look.last = md; statusBar(md === 'light'); } app.classList.toggle('calm', !s.motion); if (store.profile && (look.intro !== (s.intro !== false && s.motion) || look.vib !== s.vibrate)) introSetting(look.intro = s.intro !== false && s.motion, look.vib = s.vibrate); $('meta[name=theme-color]')?.setAttribute('content', md === 'light' ? '#edf0ee' : '#000000'); }
function draw(reset = false) {
  look(); if (store.needsLogin) return newHere() ? welcome() : login(); if (!store.ready) return splash(); if (!store.profile) return welcome();
  const top = stack.at(-1); if ((top ? top[0] + ':' + (top[1] || '') : tab) !== shown) { ui.trial = null; ui.last = null; }
  const key = top ? top[0] + ':' + (top[1] || '') : tab, was = shown, old = $('.view', app), a = document.activeElement;
  if (!reset && key === shown && old && a && old.contains(a) && /INPUT|TEXTAREA|SELECT/.test(a.tagName)) return; // niet onder je vingers vernieuwen
  const y = key === shown && !reset ? old?.scrollTop || 0 : 0, html = render(top); if (html == null) return;
  app.querySelectorAll('.view,nav,.splash').forEach((n) => n.remove());
  const v = document.createElement('main'); v.className = 'view' + (top ? ' sub' : '') + (key !== shown && move && set().motion ? ' in-' + move : ''); move = ''; v.innerHTML = html; app.prepend(v);
  if (!top) { const n = document.createElement('nav'), at = NAV.findIndex((x) => x[0] === tab), old = key === was || !NAV.some((x) => x[0] === was) ? at : NAV.findIndex((x) => x[0] === was); n.setAttribute('aria-label', L('Hoofdmenu', 'Main menu')); n.style.setProperty('--at', at); n.style.setProperty('--was', old); n.innerHTML = NAV.map(([k, i, t]) => `<button data-a="tab:${k}" ${k === 'train' ? 'class="go"' : ''} ${k === tab ? 'aria-current="page"' : ''}><i>${icon(i, k === 'train' ? 26 : 25, k === 'train' ? 2.4 : k === tab ? 2.3 : 2)}</i><span>${t()}</span></button>`).join('') + '<b class="ind" aria-hidden="true"></b>'; v.after(n); }
  if (a?.dataset?.a && key === was) [...app.querySelectorAll('[data-a]')].find((n) => n.dataset.a === a.dataset.a)?.focus({ preventScroll: true });
  v.scrollTop = y; for (const s of v.querySelectorAll('.seg')) { const b = s.querySelector('[aria-pressed=true]'); if (b && b.offsetLeft + b.offsetWidth > s.clientWidth) s.scrollLeft = b.offsetLeft - (s.clientWidth - b.offsetWidth) / 2; } if (key !== shown && !top && tab === 'home') rise(v); const hf = $('#heroFig', v); if (hf && !hf.parentElement.classList.contains('lit')) { const q = Math.min(1, store.S.now.reps / store.S.now.goals.daily); moveFigure(hf, q); } const open1 = key !== shown; shown = key; introReady(landing); bindCharts(v); bindYear(v); wire(v); hero(v, open1);
  const h = '#' + (top ? HASH[top[0]] || top[0] : tab); if (location.hash !== h) try { history.replaceState(null, '', h); } catch { /* */ }
}
// Je avatar op dit scherm laten leven. Speelt de intro nog, dan wacht hij, want die gebruikt hetzelfde toneel.
function hero(v, first) { const fresh = !!ui.fresh; ui.fresh = ''; if (!$('.stfig', v)) return; const still = !set().motion || matchMedia('(prefers-reduced-motion:reduce)').matches; if (still) $('.pro', v)?.classList.add('calm'); if (!first) $('.pro>.pfx', v)?.classList.add('seen'); const go = () => v.isConnected && liveHero(v, { first, fresh, still }); if (opening) opening.then(go); else go(); }
// Gaat één scherm stuk, dan blijft de rest van de app bruikbaar: terug naar Home met een melding, in plaats van een knop die niets doet.
function render(top) {
  try { return top ? subs[top[0]](top[1]) : TABS[tab](); } catch (e) {
    console.error('DOWNRISE scherm', top ? top[0] : tab, e); if (!top && tab === 'home') return void rescue('fout'); stack = []; tab = 'home'; draw(true); toast(L('Dat scherm kan ik nu niet openen.', "I can't open that screen right now.")); return null;
  }
}
// De app kan niet verder. Altijd met uitleg en een uitweg, nooit een leeg scherm of een balkje dat blijft lopen.
// 'traag': de opslag van de telefoon antwoordt nog niet. 'dicht': hij wil niet open, terwijl hier eerder wel gegevens stonden. 'fout': er ging iets stuk bij het openen of tekenen.
function rescue(kind, go) {
  const slow = kind !== 'fout'; app.innerHTML = `<main class="splash halt" role="alert">${icon(slow ? 'timer' : 'triangle-alert', 44)}<h1>${kind === 'traag' ? L('Je telefoon antwoordt traag', 'Your phone is responding slowly') : slow ? L('Ik kan je gegevens niet openen', "I can't open your data") : L('Er ging iets mis', 'Something went wrong')}</h1><p class="mute">${kind === 'dicht' ? L('Ze zijn niet weg. Sluit de app helemaal af en open hem opnieuw.', "It isn't gone. Close the app completely and open it again.") : slow ? L('Ik kan je gegevens nog niet lezen. Ze zijn niet weg: zodra je telefoon klaar is, ga ik vanzelf verder.', "I can't read your data yet. It isn't gone: I'll continue as soon as your phone is ready.") : L('Je trainingen staan nog op dit toestel. Opnieuw laden helpt meestal.', 'Your workouts are still on this device. Reloading usually helps.')}</p><button class="btn p" data-r>${icon('refresh-cw')}${L('Opnieuw laden', 'Reload')}</button>${slow ? `<button class="btn o" data-w>${L('Verder zonder bewaren', 'Continue without saving')}</button><p class="mute sm">${L('Wat je dan doet, ben je kwijt als je de app sluit.', 'Anything you do then is lost when you close the app.')}</p>` : `<button class="btn o" data-b>${icon('download')}${L('Reservekopie maken', 'Make a backup')}</button>`}</main>`;
  $('[data-r]').onclick = () => location.reload(); if (slow) $('[data-w]').onclick = go; else $('[data-b]').onclick = async () => { try { await saveFile(`${BRAND.name.toLowerCase()}-${dayKey(Date.now())}.json`, await rawBackup()); } catch { toast(L('Opslaan is niet gelukt of geannuleerd.', 'Saving failed or was cancelled.')); } }; introReady();
}
// Wacht tot de opslag er is. Duurt dat te lang, dan zeggen we dat, en gaan we door zodra hij er wel is.
async function storage() {
  const s = await kv.check(10000); if (s === 'ok' || (s === 'geen' && !known())) return; // zonder opslag en zonder verleden hier: gewoon beginnen, Home zegt het erbij
  await new Promise((ok) => { rescue(s === 'traag' ? s : 'dicht', () => { kv.without(); ok(); }); if (s === 'traag') kv.check(6e5).then((q) => q === 'ok' && ok()); }); app.replaceChildren(); splash();
}
// De figuur drukt zich op naar je voortgang van vandaag.
function rise(v) {
  if (opening) return void opening.then(() => v.isConnected && rise(v)); // eerst de intro, dan pas de figuur
  const svg = $('#heroFig', v), n = store.S.now, to = Math.min(1, n.reps / n.goals.daily), from = lastP; lastP = to; if (!svg || !set().motion || matchMedia('(prefers-reduced-motion:reduce)').matches) return;
  const t0 = performance.now(); (function go(t) { const k = Math.max(0, Math.min(1, (t - t0) / 900)), e = 1 - (1 - k) ** 3; moveFigure(svg, from + (to - from) * e); if (k < 1 && svg.isConnected) requestAnimationFrame(go); })(t0);
}
// Waar de intro landt: de figuur op het dashboard of op het welkomstscherm, met de stand die hij daar heeft.
function landing() { const h = $('#heroFig'), w = $('#wf'); const to = (f, p) => ({ el: f.parentElement, p, light: () => moveFigure(f, p) }); return h ? to(h, Math.min(1, store.S.now.reps / store.S.now.goals.daily)) : w ? to(w, 0.5) : null; }
function splash() { if (!$('.splash')) app.innerHTML = `<div class="splash"><div class="logo">${esc(BRAND.name)}</div><i class="load" role="progressbar" aria-label="${L('Laden', 'Loading')}"></i></div>`; }
const open = (id, arg) => { if (TABS[id]) return goTab(id); if (id === 'achievements') { ui.col = 'badges'; id = 'collection'; }  if (id === 'options' && arg === 'camera') kv.get('oog').then((x) => { ui.cam = x || null; if (stack.at(-1)?.[1] === 'camera') draw(); }); if (id === 'options' && arg === 'data') loadBk().then(() => { if (stack.at(-1)?.[1] === 'data' && !$('.sheet')) draw(); }); if (id === 'notes') ui.notes = notes().map((n) => ({ ...n, fresh: isUnread(n) })); if (id === 'streak') ui.cal = null; if (id === 'workout') tapes().then((l) => { ui.tapes = (l || []).map((x) => x.id); if (stack.at(-1)?.[1] === arg && ui.tapes.includes(arg) && !$('.sheet')) draw(); }); stack.push([id, arg]); move = 'push'; draw(true); if (id === 'friends') store.adapter?.refresh?.(); if (id === 'ranks') refreshSeason(); if (id === 'board') refreshBoard(); if (id === 'contest' || id === 'duels') contest(true); if (id === 'notes') markRead(); };
const goTab = (t) => { const a = NAV.findIndex((x) => x[0] === tab), b = NAV.findIndex((x) => x[0] === t); move = stack.length ? 'pop' : b > a ? 'next' : b < a ? 'prev' : 'tab'; tab = t; stack = []; if (t === 'stats') ui.off = 0; draw(true); if (t === 'home') refreshPos(); if (t === 'challenges') refreshWorld(); if (t === 'home' || t === 'challenges') contest(); };
const goBack = () => { if (introSkip()) return true; if (touring()) return tourBack(), true; if ($('.tend')) return $('.tend').back(), true; if ($('.sheet')) return closeSheet(), true; if ($('.cel')) return ($('.cel [data-bk], .cel [data-later]') || $('.cel .btn.p')).click(), true; if ($('[data-login]')) return $('[data-login]').back(); if (stack[0]?.[0] === 'first') return acts.firstskip(), true; if (training()) return training().pause(), true; if (stack.length) return acts.back(), true; if (store.profile && tab !== 'home') return goTab('home'), true; return false; };
// Je plek van deze week voor het dashboard, en de wereldteller bij evenementen. Zonder verbinding blijven die regels eerlijk leeg.
async function refreshPos() { if (!store.adapter || !store.profile || store.profile.privacy?.public === false || store.profile.privacy?.board === false) return void (ui.pos = null); try { const b = await loadBoard({ period: 'week', scope: 'world' }); const old = ui.pos?.pos; ui.pos = b.me ? { pos: b.me.pos, count: b.count, val: b.me.val } : null; if (old !== ui.pos?.pos && tab === 'home' && !stack.length && !$('.sheet')) draw(); } catch { /* blijft leeg */ } }
async function refreshWorld() { if (!store.adapter || !store.profile) return; let ch = false; for (const e of store.S.now.events) if (e.world && e.from <= store.S.today) try { const q = await worldTotal(e); if (q && JSON.stringify(q) !== JSON.stringify(ui.world[e.id])) { ui.world[e.id] = q; ch = true; } } catch { /* blijft leeg */ } if (ch && tab === 'challenges' && !stack.length) draw(); }
// Je plek in dit seizoen, voor de rankpagina.
async function refreshSeason() { if (!store.adapter || store.profile?.privacy?.public === false || store.profile?.privacy?.board === false) return void (ui.spos = null); try { const b = await loadBoard({ period: 'season', scope: 'world' }), old = JSON.stringify(ui.spos); ui.spos = b.me?.val ? { pos: b.me.pos, count: b.count } : null; if (JSON.stringify(ui.spos) !== old && stack.at(-1)?.[0] === 'ranks' && !$('.sheet')) draw(); } catch { /* blijft leeg */ } }
async function refreshBoard() { try { ui.board = await loadBoard({ period: ui.period, scope: ui.scope, rank: ui.rank ?? store.S.rank }); } catch { ui.board = { rows: [], me: null, count: 0 }; } if (stack.at(-1)?.[0] === 'board') draw(); }

function wire(v) {
  const q = $('#q', v); if (q) q.oninput = () => { clearTimeout(q.t); q.t = setTimeout(() => find(q.value), 180); };
  const tn = $('#tname', v); if (tn) { tn.oninput = () => { ui.tpl.name = tn.value; }; bindSteppers(v, (id, n) => { const x = ui.tpl.sets[+id.slice(1)]; if (id[0] === 'n') x.n = n; else x.r = n; ui.tpl.own = true; clearTimeout(tn.t); tn.t = setTimeout(() => draw(), 500); }); }
  if ($('#ivs', v)) bindSteppers(v, (id, n) => { if (id === 'ivs') ui.iv.speed[ui.iv.prog] = n; else ui.iv.own = { ...ui.iv.own, [{ ivw: 'work', ivr: 'rest', ivn: 'rounds' }[id]]: n }; const q = ivState(); $('.prof.large', v).outerHTML = profileBars(q.blocks, 'large'); $('[data-ivline]', v).innerHTML = ivLine(); $('[data-ivleg]', v).innerHTML = ivLegend(); });
  if ($('#sg', v)) bindSteppers(v); const up = $('[data-up]', v); if (up && up.dataset.up > 1 && set().motion && !up.done) countUp(up);
  if ($('#gf', v)) technique(v); const gr = $('[data-grow]', v); if (gr) requestAnimationFrame(() => requestAnimationFrame(() => { gr.style.width = gr.dataset.grow + '%'; }));
  for (const id of ['ma', 'mb']) { const m = $('#' + id, v); if (m) m.onchange = () => { ui[id] = m.value; draw(); }; }
  const r = $('#remind', v); if (r) r.onchange = () => { if (/^\d\d:\d\d$/.test(r.value)) { saveSet({ remind: r.value }); remindAll(); } };
}
function countUp(el) { if (ui.counted === ui.summary) return; ui.counted = ui.summary; const n = +el.dataset.up, t0 = performance.now(); (function go(t) { const k = Math.max(0, Math.min(1, (t - t0) / 700)); el.textContent = Math.round(n * (1 - (1 - k) ** 3)); if (k < 1 && el.isConnected) requestAnimationFrame(go); })(t0); }
async function find(txt) {
  const box = $('#found'); if (!box) return; const s = txt.trim().toLowerCase(); if (s.length < 2) { box.innerHTML = ''; return; }
  const num8 = codeOf(s); let l = store.adapter?.search ? await store.adapter.search(num8 || s).catch(() => []) : store.cards.filter((c) => (num8 ? playerCode(c.id).replace('-', '').toLowerCase() === num8 : c.name.toLowerCase().includes(s))); l = l.filter((c) => c.id !== store.uid).slice(0, 12); ui.found = l;
  box.innerHTML = l.length ? `<div class="list">${l.map((c) => `<button class="li" data-a="user:${esc(c.id)}">${avatar(c, 42)}<span class="gr"><h3>${esc(c.name)}</h3><span class="mute sm">Level ${c.lv}</span></span>${icon('chevron-right', 20)}</button>`).join('')}</div>` : `<p class="mute sm">${L('Niemand gevonden met die naam of dat nummer.', 'Nobody found with that name or number.')}</p>`;
}

// ---- Trainen ----
function start(cfg, opt = {}) {
  closeSheet(); if (training()) return; const src = opt.source || 'camera';
  if (src !== 'demo' && cfg.mode !== 'calib' && !store.body.asked && !opt.go) return kgSheet(() => start(cfg, { ...opt, go: true }));
  // Vóór de allereerste training kalibreren we even. Overslaan mag, en dan vragen we het niet nog eens.
  if (src === 'camera' && cfg.mode !== 'calib' && !cfg.live && !cfg.guide && !set().calib && !store.profile.ext?.calSkipped) cfg = { ...cfg, calib: true };
  const s = startWorkout(cfg, { room: cfg.live ? new LiveRoom(cfg.duel, cfg.secs) : null, root: app, onDone: finished, onCalib: (c) => (c ? saveSet({ calib: { ...(set().calib || {}), [c.view]: c } }) : saveProfile({ ext: { ...store.profile.ext, calSkipped: 1 } })), ...opt }); s.pickVideo = () => pickVideo(cfg);
}
async function finished(r) {
  for (const e of r?.res?.events || []) if (e.type === 'goal') e.wr = myWr(); else if (e.type === 'level') Object.assign(e, { me: { name: store.profile.name, av: store.profile.av }, gain: store.S.xp - r.res.old.xp }); else if (e.type === 'frame') Object.assign(e, { name: store.profile.name, av: store.profile.av, use: () => saveProfile({ look: { ...store.profile.look, frame: e.id } }) });
  // Geen record op rij, maar wel een ander: dan krijgt het grootste daarvan het moment. De eerste dagen breek je er elke training een paar, dus dan nog niet.
  if (r?.res && store.S.activeDays >= 5 && !r.res.events.some((e) => e.type === 'pr')) { const e = r.res.events.filter((e) => e.type === 'record' && e.prev >= 10 && e.n >= e.prev * 1.05).sort((a, b) => b.n / b.prev - a.n / a.prev)[0]; if (e) e.top = true; }
  for (const e of r?.res?.events || []) if (e.type === 'chest') e.open = (then) => openChest(e.ref, then);
  if (!r) { draw(); return void inviteNow(); } if (r.calib) { toast(L('Kalibratie opgeslagen.', 'Calibration saved.')); return draw(true); }
  if (r.test) { if (r.res?.events?.length) await celebrate(r.res.events, !set().motion); remindAll(); stack = []; if (!r.w.reps) { open('first'); return toast(L('Ik telde geen volledige push-up. Probeer het nog eens, of vul je maximum zelf in.', "I didn't count a full push-up. Try again, or enter your max yourself.")); } return open('startlevel', String(r.w.best)); }
  // Een live duel: eerst wie er won, dan pas je eigen uitslag. Zonder push-ups is er geen training om te laten zien.
  let again = false; if (r.room) { if (r.room.start) again = (await liveResult(r)) === 'again'; else r.room.close(); if (!r.w.reps) { draw(); return again ? acts.live(r.foe.id) : undefined; } }
  ui.summary = r; stack = []; open('summary'); remindAll(); r.res?.saved?.then(() => setTimeout(() => dailyCopy().then(loadBk), 2500)); /* pas als de uitslag rustig op het scherm staat */ if (r.res && store.unsaved && !store.adapter) toast(L('Bewaren lukte niet. Kijk op Home wat je kunt doen.', 'Saving failed. See Home for what you can do.'));
  if (r.res?.events?.length) await celebrate(r.res.events, !set().motion); draw(); if (again) return acts.live(r.foe.id); if (r.measure && r.tape) return countNo(r.w); if (r.res) await offerNotes(); inviteNow();
}
// Ben je live uitgedaagd, dan zeggen we dat meteen, maar nooit midden in een training of door een ander venster heen.
const liveGo = { start: (cfg) => start(cfg), friends: () => open('friends') };
function inviteNow() { if (!store.profile || !store.ready || training() || $('.tour') || $('.sheet') || $('.cel') || introPlaying() || document.hidden) return; const d = freshInvite(); if (d) { sawInvite(d); sfx.win(); buzz([60, 80, 60, 80, 60], 'win'); liveInvite(d, liveGo); } }
// Meldingen op je telefoon opnieuw klaarzetten. Verandert er iets aan wat je ziet, dan tekenen we het scherm opnieuw.
let planned = '', soon = 0;
document.addEventListener('telling', () => { if (!training()) draw(); });
const remindAll = () => schedule().then((p) => { const k = JSON.stringify([p.state, p.next.slice(0, 3)]), was = planned; planned = k; if (k !== was && p.state !== 'none' && !training() && !$('.sheet') && ((tab === 'home' && !stack.length) || (stack.at(-1)?.[0] === 'options' && stack.at(-1)[1] === 'notes'))) introDone().then(() => { if (!training() && !$('.sheet')) draw(); }); }, (e) => console.warn('meldingen', e?.message));
// Elke wijziging aan je doel, plan of uitdaging kan een melding veranderen. Even wachten, dan in één keer.
store.on(() => { if (isNative() && store.profile && !training()) { clearTimeout(soon); soon = setTimeout(() => { if (!training()) remindAll(); }, 1200); } });
// Pas na een geslaagde training vragen we of herinneringen welkom zijn, nooit bij het opstarten.
async function offerNotes() {
  if (!isNative() || store.profile.ext?.askedNotes || (await notesAllowed()) !== 'prompt') return;
  saveProfile({ ext: { ...store.profile.ext, askedNotes: 1 } });
  if (await ask(L('Zal ik je herinneren?', 'Shall I remind you?'), L(`Een seintje voor je dagdoel, je streak en je week. Hooguit ${set().perDay} per dag, en alleen als het iets te melden heeft. Je kunt altijd kiezen welke.`, `A nudge for your daily goal, your streak and your week. At most ${set().perDay} a day, and only when there is something to say. You can always choose which ones.`), L('Ja, graag', 'Yes, please')) && (await askNotes())) remindAll();
}
function pickVideo(cfg = { mode: 'free' }) { const i = document.createElement('input'); i.type = 'file'; i.accept = 'video/*'; i.onchange = () => i.files[0] && start(cfg, { source: 'video', file: i.files[0] }); i.click(); }
function modeSheet(m) {
  const S = store.S, head = (t, p) => `<h2>${t}</h2><p class="mute">${p}</p>`, btn = `<button class="btn p xl" data-s>${icon('camera', 24)}Start</button>`, guess = Math.max(5, Math.round((S.bestSet || 10) * 0.55));
  if (m === 'timed') { let secs = 60; const o = [30, 60, 120, 300, 600]; return sheet(`${head(L('Op tijd', 'Timed'), L('De klok start zodra je klaarligt.', 'The clock starts once you are in position.'))}<div class="chips">${o.map((s) => `<button class="chip" data-v="${s}" aria-pressed="${s === secs}">${s < 60 ? s + ' s' : s / 60 + ' min'}${S.bestTimed[s] ? `, ${S.bestTimed[s]}` : ''}</button>`).join('')}</div>${btn}`, (e) => { e.onclick = (x) => { const c = x.target.closest('[data-v]'); if (c) { secs = +c.dataset.v; e.querySelectorAll('[data-v]').forEach((b) => b.setAttribute('aria-pressed', b === c)); } if (x.target.closest('[data-s]')) start({ mode: 'timed', secs }); }; }); }
  if (m === 'target') return sheet(`${head(L('Doelaantal', 'Target'), L('De training stopt vanzelf bij je doel.', 'The workout stops by itself at your target.'))}<div class="row sp"><h3>${L('Push-ups', 'Push-ups')}</h3>${stepper('tg', 50, 5, 500, 5)}</div><div class="chips">${[20, 30, 50, 75, 100].map((x) => `<button class="chip" data-v="${x}">${x}</button>`).join('')}</div>${btn}`, (e) => { bindSteppers(e); e.addEventListener('click', (x) => { const c = x.target.closest('[data-v]'); if (c) $('#tg', e).textContent = c.dataset.v; if (x.target.closest('[data-s]')) start({ mode: 'target', target: +$('#tg', e).textContent }); }); });
  if (m === 'sets') return kv.get('lastSets').then((d) => { d = d || { n: 5, r: guess, p: 60 }; sheet(`${head(L('Sets', 'Sets'), L('De app telt, wisselt van set en houdt je rust bij.', 'The app counts, switches sets and tracks your rest.'))}<div class="row sp"><h3>Sets</h3>${stepper('sn', d.n, 2, 20)}</div><div class="row sp"><h3>${L('Push-ups per set', 'Push-ups per set')}</h3>${stepper('sr', d.r, 1, 100)}</div><div class="row sp"><h3>${L('Rust in seconden', 'Rest in seconds')}</h3>${stepper('sp', d.p, 15, 300, 15)}</div><p class="mute sm" id="stot"></p>${btn}`, (e) => { const g = (i) => +$('#' + i, e).textContent, tot = () => { $('#stot', e).textContent = L(`Totaal ${g('sn') * g('sr')} push-ups`, `${g('sn') * g('sr')} push-ups in total`); }; bindSteppers(e, tot); tot(); $('[data-s]', e).onclick = () => { kv.set('lastSets', { n: g('sn'), r: g('sr'), p: g('sp') }); start({ mode: 'sets', list: Array(g('sn')).fill(g('sr')), rest: g('sp') }); }; }); });
  if (m === 'record') return sheet(`${head(L('Recordpoging', 'Record attempt'), S.bestSet ? L(`Je record is ${S.bestSet} op rij. Warm eerst even op, dan voelt het lichter.`, `Your record is ${S.bestSet} in a row. Warm up first, it'll feel lighter.`) : L('Doe zoveel nette push-ups op rij als je kunt. Stop zodra je houding inzakt.', 'Do as many clean push-ups in a row as you can. Stop when your form breaks.'))}${['rest', 'done'].includes(recovery(S).id) ? `<div class="card row" style="background:var(--c2)"><span style="color:var(--amber)">${icon('bed')}</span><p class="sm gr">${T(recovery(S).text)}</p></div>` : ''}${btn}`, (e) => { $('[data-s]', e).onclick = () => start({ mode: 'record' }); });
  if (m === 'challenge') { const l = S.now.daily.filter((c) => !c.done); return l.length ? sheet(`${head(L('Uitdaging', 'Challenge'), L('Kies een opdracht. Alles wat je doet telt ook gewoon mee.', 'Pick a task. Everything you do counts as usual.'))}<div class="col">${l.map((c) => `<button class="card row" style="background:var(--c2)" data-a="doch:${c.id}"><span class="ico">${icon(c.icon)}</span><span class="gr"><h3>${esc(T(c.title))}</h3><span class="mute sm">${num(c.cur)} ${L('van', 'of')} ${num(c.n)}, +${c.xp} XP</span></span>${icon('play')}</button>`).join('')}</div>`) : (goTab('challenges'), toast(L('Alle uitdagingen van vandaag zijn klaar.', "Today's challenges are all done."))); }
}
function doChallenge(id) {
  const c = store.S.now.daily.find((x) => id.endsWith(x.id)); if (!c) return; const left = Math.max(1, c.n - c.cur), g = Math.max(5, Math.round((store.S.bestSet || 8) * 0.5)), title = c.title;
  // Elke soort missie start de training waarmee je hem haalt.
  if (c.kind) switch (c.kind) {
    case 'vol': case 'rec': return start({ mode: 'challenge', target: left, title }); case 'one': case 'ses': return start({ mode: 'challenge', target: c.m, title }); case 'set': case 'big': return start({ mode: 'challenge', target: c.n, title }); case 'more': return start({ mode: 'challenge', target: left, title }); case 'pure': return start({ mode: 'challenge', target: c.m, title });
    case 'few': return start({ mode: 'sets', list: Array(c.m).fill(Math.ceil(c.n / c.m)), rest: 90 }); case 'five': return start({ mode: 'timed', secs: 300 });
    case 'sets': return start({ mode: 'sets', list: Array(left).fill(c.m), rest: 60 }); case 'int': return open('interval'); case 'min': return start({ mode: 'timed', secs: 60 }); default: return start({ mode: 'challenge', title });
  }
  if (c.type === 'reps') start({ mode: 'challenge', target: left, title: c.title }); else if (c.type === 'bestSet') start({ mode: 'challenge', target: c.n, title: c.title }); else if (c.type === 'timed') modeSheet('timed'); else if (c.type === 'sets') start({ mode: 'sets', list: Array(left).fill(g), rest: 60 }); else start({ mode: 'challenge', title: c.title });
}

// ---- Alle knoppen ----
const put = (look) => { saveProfile({ look: { ...store.profile.look, ...look } }); }; // het scherm ververst vanzelf zodra het bewaard is
const acts = {
  back() { stack.pop(); move = 'pop'; draw(true); if (!stack.length && tab === 'home') refreshPos(); }, home() { goTab('home'); }, tab: goTab,
  open: (id, arg) => open(id, arg), sub: (id) => { if (stack.at(-1)?.[0] !== id) open(id); else if (id === 'achievements') acts.col('badges'); }, user: (...a) => open('user', a.join(':')), workout: (id) => { closeSheet(); open('workout', id); }, mode: modeSheet, doch: (...a) => doChallenge(a.join(':')), video: () => pickVideo(),
  go: (m) => (m === 'demo' ? start({ mode: 'free' }, { source: 'demo' }) : start({ mode: m })),
  note: (...a) => (TABS[a[0]] ? goTab(a[0]) : open(...a)), sprint: () => start({ mode: 'timed', secs: 300 }), seasonboard: () => { ui.scope = 'world'; ui.period = 'season'; acts.sub('board'); }, rankboard: () => { ui.scope = 'rank'; ui.rank = store.S.rank; acts.sub('board'); },
  chtab: (v) => { ui.ch = v; draw(); if (v === 'events') refreshWorld(); }, stat: (v) => { ui.stat = v; ui.off = 0; ui.unit = ''; draw(); }, group: (v) => { ui.unit = v; draw(); }, unit: (v) => saveSet({ unit: v }), metric: (v) => { ui.metric = v; draw(); }, soff: (v) => { ui.off = Math.min(0, ui.off + +v); draw(); }, cmp: (v) => { ui.cmp = v; draw(); }, ghost() { ui.ghost = !ui.ghost; draw(); }, achf: (v) => { ui.ach = v; ui.many = 0; draw(); }, achr: (v) => { ui.rar = ui.rar === v ? 'all' : v; ui.many = 0; draw(); }, achc: (v) => { ui.cat = v; draw(); },
  scope: (v) => { ui.scope = v; refreshBoard(); }, period: (v) => { ui.period = v; refreshBoard(); }, brank: (v) => { ui.rank = +v; refreshBoard(); },
  cal(d) { const [y, m] = (ui.cal || store.S.today.slice(0, 7)).split('-').map(Number), n = new Date(y, m - 1 + +d, 1); ui.cal = `${n.getFullYear()}-${String(n.getMonth() + 1).padStart(2, '0')}`; draw(); },
  freeze() { saveGoals({ freeze: !store.S.now.goals.freeze }); }, restday(d) { const r = store.S.now.goals.rest, x = +d, n = r.includes(x) ? r.filter((q) => q !== x) : [...r, x]; if (n.length > 3) return toast(L('Maximaal 3 rustdagen per week.', '3 rest days a week at most.')); saveGoals({ rest: n }); },
  goal(k, v) { const f = saveGoals({ [k]: +v }); toast(f > store.S.today ? L('Je nieuwe doel gaat morgen in.', 'Your new goal starts tomorrow.') : L('Doel aangepast.', 'Goal updated.')); remindAll(); },
  goalc(k) { const v = store.S.now.goals[k], st = { daily: 5, weekly: 25, monthly: 100 }[k]; sheet(`<h2>${L('Eigen doel', 'Custom goal')}</h2><div class="row sp"><h3>Push-ups</h3>${stepper('gc', v, st, k === 'daily' ? 1000 : 30000, st)}</div><button class="btn p" data-s>${L('Opslaan', 'Save')}</button>`, (e) => { bindSteppers(e); $('[data-s]', e).onclick = () => { closeSheet(); acts.goal(k, $('#gc', e).textContent); }; }); },
  // Zelf gestart: het doel wordt nu bepaald en gaat mee in je profiel. Hooguit vier tegelijk, en van elke soort één.
  join(k, d, n) {
    if (dayKey(Date.now()) !== store.S.today) recompute(); const S = store.S, on = S.now.events.filter((e) => e.joined && !e.done && !e.failed); if (on.some((e) => e.key === k) || !allowed(k, S.fit)) return;
    if (on.length >= 4) return toast(L('Je hebt al vier uitdagingen lopen.', 'You already have four challenges running.')); if (S.now.events.some((e) => e.key === k && e.from === S.today && e.done)) return toast(L('Deze heb je vandaag al gehaald. Morgen kun je hem opnieuw starten.', 'You already finished this one today. You can start it again tomorrow.'));
    saveProfile({ joined: [...(store.profile.joined || []).filter((j) => !(j.id === k && j.start === S.today)), { id: k, start: S.today, ...startOf(k, S.fit, +d, n ? +n : undefined) }] }); toast(L('Gestart. Succes!', 'Started. Good luck!'));
  },
  async chstop(...a) {
    const e = store.S.now.events.find((x) => x.id === a.join(':')); closeSheet(); if (!e?.joined || !(await ask(L('Stoppen met deze uitdaging?', 'Stop this challenge?'), L('Je push-ups blijven staan. De voortgang van deze uitdaging vervalt.', 'Your push-ups stay. The progress of this challenge is lost.'), L('Stoppen', 'Stop'), { danger: true }))) return;
    saveProfile({ joined: (store.profile.joined || []).map((j) => (j.id === e.key && j.start === e.from ? { ...j, x: store.S.today } : j)) });
  },
  chinfo: (...a) => chSheet(a.join(':')), chfit: () => fitSheet(), chhard: (v) => { ui.hard = +v; draw(); }, chrung: (v) => { ui.rung = +v; draw(); },
  newtarget: (d) => newGoal(d),
  async deltarget(id) { if (await ask(L('Doel verwijderen?', 'Delete this goal?'), L('Je push-ups blijven gewoon staan.', 'Your push-ups stay.'), L('Verwijder', 'Delete'), { danger: true })) saveProfile({ targets: (store.profile.targets || []).filter((t) => t.id !== id), customGone: { ...(store.profile.customGone || {}), [id]: 1 } }); if (stack.at(-1)?.[0] === 'goal') acts.back(); },
  playintro: () => void intro({ force: true }), async tologin() { stack = []; await toLogin(); draw(true); }, async syncnow() { await sync(); store.adapter?.refresh?.(); toast(store.status === 'synced' ? L('Alles is bijgewerkt.', 'Everything is up to date.') : L('Dat lukt nu niet. Je trainingen blijven bewaard.', "That didn't work. Your workouts are kept.")); draw(); },
  goalgo() { const n = store.S.now; start({ mode: 'target', target: Math.max(1, n.goals.daily - n.reps), title: ['Dagdoel afmaken', 'Finish your daily goal'] }); },
  minute(...a) { const id = a.join(':'); start({ mode: 'timed', secs: 60, duel: id }); },
  async copyid() { try { await navigator.clipboard.writeText(playerCode(store.uid)); toast(L('Spelersnummer gekopieerd.', 'Player number copied.')); } catch { toast(playerCode(store.uid)); } },
  privreq(v) { saveProfile({ privacy: { ...(store.profile.privacy || {}), requests: v } }); }, textsize: (v) => saveSet({ text: v }),
  ivprog(k) { ivState(); ui.iv.prog = k; saveSet({ iv: { prog: k, own: ui.iv.own } }); draw(true); },
  ivgo() { const q = ivState(); saveSet({ iv: { prog: q.prog, own: q.own } }); start({ mode: 'interval', prog: q.prog, ppm: q.ppm, blocks: q.blocks }); ui.iv = null; },
  // ---- Coach, kisten en live ----
  coach() { const c = coachToday(store.S, planView(), mainGoal()); if (c?.act) return acts[c.act]?.(); if (c?.start) start(c.start); else goTab('train'); },
  chest: (...a) => { const ref = a.join(':'); openChest(ref, () => draw()); }, live: (...a) => liveSheet(a.join(':'), liveGo), livepick: () => livePick(liveGo), livejoin(...a) { const d = duels().find((x) => x.id === a.join(':')); if (d?.state === 'open') { sawInvite(d); liveInvite(d, liveGo); } else toast(L('Deze uitnodiging is verlopen.', 'This invitation has expired.')); },
  boxitem(slot, id) { ui.trial = ui.last = null; ui.col = { back: 'back', show: 'back', frame: 'frame', title: 'title' }[slot] || 'avatar'; closeSheet(); if (stack.at(-1)?.[0] !== 'collection') open('collection'); else draw(true); if (slot === 'back') acts.bg(id); else if (slot === 'show') acts.show(id); else if (slot === 'frame') acts.frame(id); else if (slot === 'title') acts.settitle(id); else acts.wear(slot, id); }, item: itemSheet, gkind(v) { ui.kind = v; ui.many = 0; draw(); }, gmore() { ui.many = (ui.many || 45) + 60; draw(); },
  ach: achSheet, statpick: statSheet, playercard: cardSheet, look: () => acts.col('avatar'),
  // ---- Collectie ----
  col(k) { ui.trial = ui.last = null; ui.col = k; if (!store.profile.ext?.av52) saveProfile({ ext: { ...store.profile.ext, av52: 1 } }); if (stack.at(-1)?.[0] === 'collection') draw(true); else open('collection'); }, untry() { ui.trial = null; draw(); },
  // Aandoen wat je hebt, passen wat je nog niet hebt. Passen wordt nergens bewaard.
  wear(slot, id) { const x = Object.hasOwn(SLOTS, slot) && SLOTS[slot].find((q) => q.id === id), S = store.S; if (!x) return; ui.fresh = id; ui.last = { slot, id }; if (!owns(x, S.level, S.ach, S.box)) { ui.trial = { slot, id }; return draw(); } ui.trial = null; put({ wear: { ...myWear(), [slot]: id } }); },
  bg(id) { const S = store.S, x = BACKS.find((q) => q.id === id); if (id !== 'rank' && !x) return; ui.fresh = id; if (x && !owns(x, S.level, S.ach, S.box)) { ui.trial = { slot: 'back', id }; return draw(); } ui.trial = null; put({ theme: id }); },
  show(id = '') { const S = store.S; if (id && !showOf(id, S.box)) { if (!SHOWS.some((x) => x.id === id)) return; ui.trial = { slot: 'show', id }; return draw(); } ui.trial = null; put({ show: id || null }); },
  settitle(id = '') { if (id && !hasTitle(id, store.S)) return; ui.fresh = id || 'titel'; put({ title: id }); },
  frame(f) { const S = store.S, id = Object.hasOwn(SPECIALS, f) ? f : +f; ui.fresh = String(f); if (Number.isInteger(id) ? id > tierOf(S.level) : !fxOf(id, S)) { ui.trial = { slot: 'frame', id }; return draw(); } ui.trial = null; put({ frame: id === tierOf(S.level) ? null : id }); },
  fair: (k) => { ui.fair = k; draw(); }, protab: (k) => { ui.pro = k; draw(); }, accent: () => put({ accent: !store.profile.look?.accent }),
  async sharebadge(id) { try { await shareBadge(ACH[id], store.S.ach[id]); } catch (e) { if (e?.name !== 'AbortError') toast(L('Delen is niet gelukt.', 'Sharing failed.')); } },
  pin(id) { if (!store.S.ach[id]) return; const l = shownPins(), on = l.includes(id), out = !on && l.length >= PINS ? l[0] : ''; closeSheet(); ui.fresh = on ? '' : id; put({ pins: on ? l.filter((k) => k !== id) : [...l.filter((k) => k !== out), id] }); toast(on ? L(`${ACH[id].name} staat niet meer op je profiel.`, `${ACH[id].name} is off your profile.`) : out ? L(`${ACH[id].name} staat op je profiel, in plaats van ${ACH[out].name}.`, `${ACH[id].name} is on your profile, instead of ${ACH[out].name}.`) : L(`${ACH[id].name} staat op je profiel.`, `${ACH[id].name} is on your profile.`)); if (!on) { sfx.win(); buzz(30); } },
  dayw(d) { const l = live().filter((w) => w.day === d && w.reps); sheet(`<h2>${fmtDay(d, { weekday: 'long', day: 'numeric', month: 'long' })}</h2><div class="list">${l.map((w) => `<button class="li tap" data-a="workout:${esc(w.id)}"><span class="ico">${icon('dumbbell')}</span><span class="gr"><h3>${num(w.reps)} push-ups</h3><span class="mute sm">${dateText(new Date(w.start), { hour: '2-digit', minute: '2-digit' })}</span></span>${icon('chevron-right', 20)}</button>`).join('')}</div><button class="btn o" data-close>${L('Sluiten', 'Close')}</button>`); }, weight: () => kgSheet(), duel: (id) => duelSheet(id, offline),
  // ---- Kalibratie en testlab ----
  calib: () => start({ mode: 'calib', calib: true }), calibdel(k) { const c = { ...(set().calib || {}) }; delete c[k]; saveSet({ calib: Object.keys(c).length ? c : null }); }, lab(k, v) { ui.lab = { ...ui.lab, [k]: v }; draw(); }, laball: () => labAll(), labgo: () => start({ mode: 'free' }, { source: 'demo', lab: { ...ui.lab } }),
  // ---- Eerste test en startniveau ----
  tour: (k) => tour(k === 'resume' ? { resume: true } : { part: k === 'all' ? '' : k }), guide: (n) => open('guide', n), guidego: (n) => start({ mode: 'target', target: +n || 5, guide: true }),
  firsttest: () => start({ mode: 'record', test: true, calib: !set().calib }), firstskip() { stack = []; goTab('home'); }, startlevel: (n) => { stack = []; open('startlevel', n); },
  firstguess() { sheet(`<h2>${L('Je maximum op rij', 'Your max in a row')}</h2><p class="mute">${L('Schat eerlijk. Halve push-ups tellen niet mee.', "Be honest. Half push-ups don't count.")}</p><div class="row sp"><h3>Push-ups</h3>${stepper('fg', 10, 0, 200)}</div><button class="btn p" data-s>${L('Bekijk mijn niveau', 'Show my level')}</button>`, (e) => { bindSteppers(e); $('[data-s]', e).onclick = () => { const n = $('#fg', e).textContent; closeSheet(); acts.startlevel(n); }; }); },
  startdone(m) { const d = +$('#sg').textContent, sw = $('[data-plan]'), max = +m || 0, plan = sw?.getAttribute('aria-checked') === 'true' ? { id: sw.dataset.plan, start: store.S.today, days: spreadDays(3), max: Math.max(5, max), avgWeek: Math.max(20, max * 4) } : null; saveGoals({ daily: d, weekly: d * 5, monthly: d * 20, min: Math.min(store.S.now.goals.min, d) }); saveProfile({ start: { max, at: Date.now() }, ...(plan && { plan }) }); goTab('home'); },
  // ---- Eigen trainingen ----
  build(...a) { const id = a.join(':'), t = (store.profile.custom || []).find((x) => x.id === id), m = store.S.bestSet || store.profile.start?.max || 10; if (t) { const q = templateNow(t, getWs()); ui.tpl = { ...t, sets: t.sets.map((x, i) => ({ n: q.list[i], r: x.r })), was: q.list.join() + '|' + t.sets.map((x) => x.r).join() }; } else { ui.tpl = { id: '', name: '', goal: 'volume', over: true, sets: [] }; fill(m); } open('build'); },
  tgoal(g) { ui.tpl.goal = g; if (!ui.tpl.id && !ui.tpl.own) fill(store.S.bestSet || store.profile.start?.max || 10); draw(); }, tover() { ui.tpl.over = !ui.tpl.over; draw(); }, tadd() { const l = ui.tpl.sets, e = l.at(-1); l.push({ n: e.n, r: e.r || 60 }); if (!e.r) e.r = 60; ui.tpl.own = true; draw(); }, tdel(i) { ui.tpl.sets.splice(+i, 1); ui.tpl.own = true; draw(); },
  tsave() { const t = ui.tpl, list = store.profile.custom || [], old = list.find((x) => x.id === t.id), name = t.name.trim() || T(TPL_GOALS[t.goal].name); if (!isClean(name)) return toast(L('Kies een andere naam.', 'Pick another name.')); if (!old && list.length >= 30) return toast(L('Je hebt al 30 trainingen. Verwijder er eerst een.', 'You already have 30 workouts. Delete one first.')); const same = old && t.was === t.sets.map((x) => x.n).join() + '|' + t.sets.map((x) => x.r).join(); // niets aan de sets veranderd: opbouw loopt gewoon door
    const n = cleanTemplate({ ...t, id: t.id || newId(), name, sets: same ? old.sets : t.sets, u: same ? old.u : Date.now() }); saveProfile({ custom: [...list.filter((x) => x.id !== n.id), n] }); ui.tpl = null; acts.back(); toast(L('Training opgeslagen.', 'Workout saved.')); },
  async tkill() { const id = ui.tpl.id; if (await ask(L('Training verwijderen?', 'Delete this workout?'), L('Wat je ermee hebt gedaan blijft in je geschiedenis.', 'What you did with it stays in your history.'), L('Verwijder', 'Delete'), { danger: true })) { saveProfile({ custom: (store.profile.custom || []).filter((x) => x.id !== id), customGone: { ...(store.profile.customGone || {}), [id]: 1 } }); ui.tpl = null; acts.back(); } },
  tpl(...a) { const t = (store.profile.custom || []).find((x) => x.id === a.join(':')); if (!t) return; const q = templateNow(t, getWs()); start({ mode: 'sets', list: q.list, rests: q.rests, rest: q.rests[0] || 0, tpl: t.id, name: t.name }); },
  planfocus: (k) => focusSheet(k),
  planpick(id) {
    const own = id === 'own', d = PLANS.find((p) => p.id === id), S = store.S, rest = S.now.goals.rest, best = S.bestSet || store.profile.start?.max || 10, free = [1, 2, 3, 4, 5, 6, 0].filter((q) => !rest.includes(q)); let kind = 'max'; const days = spreadDays(3).filter((q) => free.includes(q)); for (const q of free) if (days.length < Math.min(3, free.length) && !days.includes(q)) days.push(q);
    const past = Object.values(S.weeks).slice(-5, -1).map((w) => w.reps), avg = past.length ? past.reduce((a, b) => a + b, 0) / past.length : 0;
    sheet(`<h2>${own ? L('Eigen doel', 'Your own goal') : T(d.name)}</h2>${own ? `<div class="seg" role="group">${[['max', L('Op rij', 'In a row')], ['week', L('Per week', 'Per week')]].map(([k, t]) => `<button type="button" data-k="${k}">${t}</button>`).join('')}</div><div class="row sp" data-goal></div>` : ''}<div class="row sp"><span class="gr"><h3>${L('Mijn maximum nu', 'My max right now')}</h3><span class="mute sm">${L('Schat eerlijk, het plan leert vanzelf bij', 'Be honest, the plan learns along the way')}</span></span>${stepper('pm', Math.max(3, best), 3, 200)}</div><div><h3 style="margin-bottom:10px">${L('Trainingsdagen', 'Training days')}</h3>${dayPicker(days)}</div><p class="note sm" data-est aria-live="polite"></p><button class="btn p" data-s>${L('Maak mijn plan', 'Build my plan')}</button>`, (e) => {
      // Meteen laten zien hoe lang dit duurt. Een te groot doel wordt zo vanzelf zichtbaar, nog voordat je eraan begint.
      const make = () => { const max = +$('#pm', e).textContent, to = own ? +$('#pg', e).textContent : 0; return { id, start: S.today, days: [...days], max, avgWeek: Math.max(Math.round(avg), max * 4), ...(own && { to, type: kind }) }; };
      const guess = () => { const el = $('[data-est]', e), q = make(); if (!q.days.length) return void (el.hidden = true); el.hidden = false; const v = buildPlan(q, S), w = v ? v.weeks.length : 0; el.innerHTML = !v || v.reached ? L('Dit doel heb je al gehaald. Kies iets hogers.', 'You already reached this goal. Pick something higher.') : w >= 60 ? L('Dit duurt langer dan een jaar. Kies liever eerst een kleiner doel, daarna ga je door.', "This takes more than a year. Pick a smaller goal first, then continue.") : `<span>${L(`Ongeveer <b>${w} weken</b>, klaar rond ${fmtDay(v.end, { day: 'numeric', month: 'long' })}.`, `About <b>${w} weeks</b>, done around ${fmtDay(v.end, { day: 'numeric', month: 'long' })}.`)} ${q.days.length < 2 ? L('Met één dag per week gaat het langzaam.', 'One day a week makes it slow.') : w > 20 ? L('Een lange adem dus. Rustig opbouwen houdt je schouders heel.', 'A long haul. Building up steadily keeps your shoulders healthy.') : ''}</span>`; };
      const paint = () => { if (!own) return; e.querySelectorAll('[data-k]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.k === kind)); const b = $('[data-goal]', e); b.innerHTML = `<h3>${L('Mijn doel', 'My goal')}</h3>${kind === 'max' ? stepper('pg', Math.min(200, Math.ceil((best * 1.5) / 5) * 5), 5, 200, 5) : stepper('pg', Math.max(100, Math.ceil((avg * 1.5) / 50) * 50), 50, 5000, 50)}`; bindSteppers(b, guess); };
      bindSteppers(e, guess); paint(); bindDays(e, days, $('[data-s]', e)); guess(); e.addEventListener('click', (x) => { const k = x.target.closest('[data-k]'); if (k) { kind = k.dataset.k; paint(); } if (k || x.target.closest('[data-day]')) guess(); });
      $('[data-s]', e).onclick = () => { const q = make(); if (own && kind === 'max' && q.to <= q.max) return toast(L('Kies een doel dat hoger is dan je maximum.', 'Pick a goal above your current max.')); closeSheet(); saveProfile({ plan: q }); ui.planAll = false; draw(true); toast(L('Je plan staat klaar.', 'Your plan is ready.')); };
    });
  },
  plandays() { const p = store.profile.plan, v = planView(); if (!v) return; const days = [...v.days]; sheet(`<h2>${L('Trainingsdagen', 'Training days')}</h2><p class="mute">${L('Wat je al deed blijft staan, en je niveau ook. Alleen de dagen vanaf nu schuiven.', 'What you already did stays, and so does your level. Only the days from now on move.')}</p>${dayPicker(days)}<button class="btn p" data-s>${L('Opslaan', 'Save')}</button>`, (e) => { bindDays(e, days, $('[data-s]', e)); $('[data-s]', e).onclick = () => { closeSheet(); saveProfile({ plan: moveDays(p, days, store.S.today, !!store.S.now.reps) }); toast(L('Je plan is aangepast.', 'Your plan has been updated.')); draw(); }; }); },
  planall() { ui.planAll = !ui.planAll; draw(); }, planweek(n) { sheet(weekSheet(n)); },
  invite: () => inviteSheet(inviteUrl()),
  import: () => pickFile(landed), copy: (at) => openCopy(+at, landed),
  sounds: (v) => saveSet({ sounds: v }), haptics: (v) => saveSet({ haptics: v }), trysound() { unlock(set()); sfx.rep(); buzz(35, 'rep'); speak(L('Eén', 'One')); setTimeout(() => { sfx.rep(); buzz(35, 'rep'); speak(L('Twee', 'Two')); }, 900); },
  async planstop() { if (await ask(L('Plan stoppen?', 'Stop this plan?'), L('Je trainingen en XP blijven gewoon staan.', 'Your workouts and XP stay.'), L('Stop plan', 'Stop plan'))) saveProfile({ plan: null }); },
  plango() { const s = planView()?.next; if (!s) return; if (s.kind === 'test') start({ mode: 'record', plan: store.profile.plan.id }); else start({ mode: 'sets', list: s.sets, rest: s.rest, plan: store.profile.plan.id }); },
  async friend(id, on) { try { if (on === '0' && !(await ask(L('Weet je het zeker?', 'Are you sure?'), L('Jullie zien elkaars activiteit dan niet meer.', "You'll no longer see each other's activity."), L('Verwijderen', 'Remove')))) return; await setFriend(id, on === '1'); toast(on === '1' ? L('Gelukt.', 'Done.') : L('Verwijderd.', 'Removed.')); } catch (e) { if (/requests closed/.test(e?.message || '')) toast(L('Deze speler ontvangt geen verzoeken van onbekenden.', 'This player does not accept requests from strangers.')); else offline(); } },
  more(id) { const c = card(id) || ui.found?.find((x) => x.id === id); sheet(`<h2>${esc(c?.name || '')}</h2><button class="btn" data-r>${icon('flag')}${L('Melden', 'Report')}</button><button class="btn d" data-b>${icon('shield-alert')}${L('Blokkeren', 'Block')}</button><button class="btn o" data-close>${L('Annuleer', 'Cancel')}</button>`, (e) => { $('[data-r]', e).onclick = () => report(id, 'player', '', c?.name); $('[data-b]', e).onclick = () => block(id, c?.name); }); },
  reportc: (by, id) => report(by, 'comment', id, card(by)?.name),
  async unblock(id) { await setBlock(id, false); toast(L('Gedeblokkeerd.', 'Unblocked.')); },
  mail() { location.href = `mailto:${BRAND.supportEmail}?subject=${encodeURIComponent(BRAND.name + ' ' + BRAND.version)}`; },
  shareapp: () => inviteSheet(inviteUrl()),
  update() { if (store.update && canUpdate()) updateSheet(store.update, notNow); },
  whatsnew() {
    ui.updated = false; kv.set('versie', BRAND.version).catch(() => {});
    sheet(`<h2>${L(`Nieuw in versie ${BRAND.version}`, `New in version ${BRAND.version}`)}</h2><ul class="news">${(NEWS[BRAND.version] || []).map((x) => `<li>${icon('check', 22)}<span>${esc(T(x))}</span></li>`).join('')}</ul><button class="btn p" data-close>${L('Mooi', 'Nice')}</button>`); draw();
  },
  async checkupdate() { toast(L('Even kijken…', 'Checking…')); const u = await lookForUpdate(true); $('.toast')?.remove(); if (u) return acts.update(); toast(u === null ? L('Je hebt de nieuwste versie.', 'You have the latest version.') : L('Geen verbinding met de server. Kijk of je internet hebt.', 'No connection to the server. Check your internet.')); },
  async brag() { const w = ui.summary?.w; if (!w) return; try { if (await shareImage(w)) return; } catch (e) { if (e?.name === 'AbortError') return; } told(await share(L(`Ik deed net ${w.reps} push-ups met REPUP. Level ${store.S.level}, streak ${store.S.streak}. Versla jij me?`, `I just did ${w.reps} push-ups with REPUP. Level ${store.S.level}, streak ${store.S.streak}. Can you beat me?`), BRAND.siteUrl)); },
  hide(id) { saveProfile({ ext: { ...store.profile.ext, hidden: { ...store.profile.ext?.hidden, [id]: 1 } } }); },
  async reply(...a) { const yes = a.pop() === '1'; try { await act('duelReply', a.join(':'), yes); } catch { offline(); } },
  async like(...a) { const ev = a.join(':'), on = store.social.likes.some((l) => l.by === store.uid && l.ev === ev); try { await act('like', ev, !on); } catch { offline(); } },
  talk(...a) { const ev = a.join(':'); sheet(`<h2>${L('Reageer', 'Comment')}</h2><input class="inp" id="msg" maxlength="200" placeholder="${L('Goed bezig!', 'Nice work!')}"><button class="btn p" data-s>${L('Plaatsen', 'Post')}</button>`, (e) => { const i = $('#msg', e), send = async () => { const t = i.value.trim(); if (!t) return i.focus(); if (!isClean(t)) return toast(L('Houd het vriendelijk. Dit bericht kan niet geplaatst worden.', "Keep it friendly. This message can't be posted.")); closeSheet(); try { await act('comment', ev, t); } catch { offline(); } }; i.focus(); i.onkeydown = (k) => k.key === 'Enter' && send(); $('[data-s]', e).onclick = send; }); },
  async untalk(id) { try { await act('uncomment', id); } catch { offline(); } },
  async delw(id) { if (await ask(L('Training verwijderen?', 'Delete this workout?'), L('De push-ups en XP van deze training gaan eraf.', 'Its push-ups and XP will be removed.'), L('Verwijder', 'Delete'), { danger: true })) { removeWorkout(id); acts.back(); } },
  set(k) { saveSet({ [k]: !set()[k] }); if (k === 'tape' && !set().tape) wipeTapes(); }, notif(k) { saveSet({ notif: { ...set().notif, [k]: !set().notif[k] } }); remindAll(); }, perday(k) { saveSet({ perDay: +k }); remindAll(); },
  notecard() { saveProfile({ ext: { ...store.profile.ext, noteCard: 1 } }); open('options', 'notes'); }, async noteson() { saveProfile({ ext: { ...store.profile.ext, askedNotes: 1 } }); const yes = await askNotes(); await remindAll(); toast(yes ? L('Meldingen staan aan.', 'Notifications are on.') : L('Je telefoon laat geen meldingen toe. Je kunt het later nog aanzetten.', "Your phone doesn't allow notifications. You can still turn it on later.")); draw(); },
  async trynote() { await remindAll(); if (!(await tryNote())) toast(L('Dat lukte niet. Kijk of meldingen aan staan op je telefoon.', "That didn't work. Check if notifications are on for your phone.")); }, notesets: () => openNotes(), facing: (v) => saveSet({ facing: v }), theme: (v) => saveSet({ theme: v }), lang: (v) => { saveSet({ lang: v }); try { localStorage.setItem('repup-lang', v); } catch { /* */ } },
  priv(k) { const p = store.profile.privacy || {}; saveProfile({ privacy: { ...p, [k]: p[k] === false } }); }, editme: () => editSheet(),
  measure: () => start({ mode: 'free', measure: 1 }), techpart: (k) => { ui.tp = k; draw(); }, techspan: (k) => { ui.tw = k; draw(); }, yearpick: (y) => { if (stack.at(-1)?.[0] === 'year') { stack.at(-1)[1] = y; draw(); } }, async shareyear(y) { try { await shareYear(yearOf(y)); } catch (e) { if (e?.name !== 'AbortError') toast(L('Delen is niet gelukt.', 'Sharing failed.')); } }, go60: () => start({ mode: 'timed', secs: 60 }), then: (k, i) => { ui.then = { k, i: +i }; draw(); }, telok() { countOk(ui.summary.w); draw(); }, telno: (id) => countNo(id ? live().find((w) => w.id === id) : ui.summary.w), async export(k) { if (k === 'json') { if (await makeFile()) { await loadBk(); if (stack.at(-1)?.[1] === 'data') draw(); toast(L('Reservekopie gemaakt.', 'Backup made.')); } return; } try { await saveFile(`${BRAND.name.toLowerCase()}-${store.S.today}.csv`, exportCsv()); } catch { toast(L('Opslaan is niet gelukt of geannuleerd.', 'Saving failed or was cancelled.')); } },
  async wipe() { if (!(await ask(online() ? L('Account verwijderen?', 'Delete account?') : L('Alles wissen?', 'Erase everything?'), online() ? L('Al je trainingen, levels, badges en je profiel worden definitief gewist, op al je apparaten. Dit kan niet ongedaan worden gemaakt.', 'All your workouts, levels, badges and profile are permanently erased on every device. This cannot be undone.') : L('Al je trainingen, levels, badges en je profiel worden definitief gewist, ook de kopieën die de app zelf maakte. Een bestand dat je zelf hebt bewaard blijft bestaan.', 'All your workouts, levels, badges and profile are permanently erased, including the copies the app made itself. A file you saved yourself stays.'), L('Alles verwijderen', 'Delete everything'), { danger: true }))) return; try { await wipe(); forgetTour(); stack = []; tab = 'home'; draw(true); } catch { toast(L('Verwijderen lukte niet. Controleer je verbinding en probeer het opnieuw.', 'Deleting failed. Check your connection and try again.')); } },
  password() { sheet(`<h2>${L('Wachtwoord wijzigen', 'Change password')}</h2><label class="f">${L('Nieuw wachtwoord', 'New password')}<input class="inp" id="npw" type="password" autocomplete="new-password" minlength="8"></label><button class="btn p" data-s>${L('Opslaan', 'Save')}</button>`, (e) => { $('[data-s]', e).onclick = async () => { const v = $('#npw', e).value; if (v.length < 8) return toast(L('Gebruik minstens 8 tekens.', 'Use at least 8 characters.')); try { await store.adapter.setPassword(v); closeSheet(); toast(L('Wachtwoord gewijzigd.', 'Password changed.')); } catch (x) { toast(x.message); } }; }); },
  async logout() { if (await ask(L('Uitloggen?', 'Log out?'), L('Je trainingen blijven bewaard in je account.', 'Your workouts stay in your account.'), L('Uitloggen', 'Log out'))) { await sync(); await store.adapter.logout(); location.reload(); } },
};
// Alle nagebootste situaties na elkaar, in kleine porties zodat het scherm blijft reageren. Verlaat je het Testlab, dan stopt hij.
async function labAll() {
  const { allCases, runCase } = await import('./vision/lab.js'); const all = [...allCases()], r = (ui.labAll = { n: 0, ok: 0, all: all.length, by: {}, why: {}, done: false }), on = () => stack.at(-1)?.[0] === 'lab' && ui.labAll === r; draw();
  const V = { side: L('van opzij', 'from the side'), diag: L('schuin', 'at an angle'), front: L('van voren', 'from the front') }, miss = {};
  for (let i = 0; i < all.length && on();) {
    const t = performance.now(); do { const c = all[i++], q = runCase(c.move, c.opt), b = (r.by[c.move] ||= [0, 0]); r.n++; b[1]++; if (q.ok) { r.ok++; b[0]++; } else (miss[c.move] ||= []).push([V[c.view] + (c.light === 'dim' ? L(', schemer', ', dim') : ''), q]); } while (i < all.length && performance.now() - t < 40);
    if (i < all.length) { if (r.n % 5 < 3) { const p = $('.view .pb i'), x = $('.view [aria-live]'); if (p) p.style.width = `${(r.n / r.all) * 100}%`; if (x) x.textContent = L(`Bezig: ${num(r.n)} van ${num(r.all)}`, `Working: ${num(r.n)} of ${num(r.all)}`); } await new Promise((ok) => setTimeout(ok, 0)); }
  }
  if (!on()) { ui.labAll = null; return; }
  for (const [k, l] of Object.entries(miss)) { const [v, q] = l[0]; r.why[k] = `${v}: ${q.count ? L('goed geteld, maar zonder aanwijzing', 'counted right, but without a hint') : L(`${q.got} geteld, hoort ${q.want.at(-1)} te zijn`, `counted ${q.got}, should be ${q.want.at(-1)}`)}`; }
  r.done = true; draw();
}
const getWs = () => store.workouts.filter((w) => !store.profile.del?.[w.id]), fill = (m) => { const q = TPL_GOALS[ui.tpl.goal].make(m); ui.tpl.sets = Array.from({ length: q.k }, () => ({ n: q.n, r: q.r })); };
// Na het terugzetten: alles opnieuw tekenen, en meteen naar Home als dit een nieuw toestel was.
const landed = () => { const fresh = !!$('[data-welcome]'); $('[data-welcome]')?.remove(); if (fresh) goTab('home'); else { loadBk().then(() => draw()); draw(true); } remindAll(); };
// Geen profiel, maar wel een kopie op dit toestel? Dan is er waarschijnlijk iets misgegaan met de opslag. Bied hem aan in plaats van stilletjes opnieuw te beginnen.
async function offerCopy() { const c = (await copies())[0]; if (!c || store.profile || !$('[data-welcome]')) return; if (await ask(L('Je trainingen terugzetten?', 'Restore your workouts?'), L(`Er staat nog een kopie op dit toestel met ${num(c.n)} trainingen, level ${c.lv}.`, `There is still a copy on this device with ${num(c.n)} workouts, level ${c.lv}.`), L('Bekijk de kopie', 'View the copy'))) openCopy(c.at, landed); }
const told = (r) => { if (r === 'copied') toast(L('Gekopieerd. Plak het in een bericht.', 'Copied. Paste it into a message.')); };
async function block(id, name) {
  if (!(await ask(L(`${name} blokkeren?`, `Block ${name}?`), L('Je ziet elkaar niet meer in zoeken, vrienden, reacties en ranglijsten.', "You won't see each other in search, friends, comments and leaderboards."), L('Blokkeren', 'Block'), { danger: true }))) return;
  stack = stack.filter((s) => s[0] !== 'user'); await setBlock(id, true, name); toast(L('Geblokkeerd.', 'Blocked.')); draw(true);
}
function report(who, kind, ref, name) {
  const R = [['insult', L('Beledigend of pestend', 'Insulting or bullying')], ['sexual', L('Seksuele inhoud', 'Sexual content')], ['hate', L('Haat of discriminatie', 'Hate or discrimination')], ['cheat', L('Valsspelen', 'Cheating')], ['spam', L('Spam of nep-account', 'Spam or fake account')], ['other', L('Iets anders', 'Something else')]];
  sheet(`<h2>${L('Wat is er mis?', 'What is wrong?')}</h2><div class="col" style="gap:8px">${R.map(([k, t]) => `<button class="btn" data-k="${k}">${t}</button>`).join('')}</div><button class="btn o" data-close>${L('Annuleer', 'Cancel')}</button>`, (e) => { e.onclick = async (x) => {
    const k = x.target.closest('[data-k]')?.dataset.k; if (!k) return; closeSheet();
    try { await act('report', { who, kind, ref, reason: k }); } catch { return offline(); }
    if (await ask(L('Dank je, we kijken ernaar', 'Thank you, we will look into it'), L(`Wil je ${name || 'deze speler'} ook blokkeren?`, `Do you also want to block ${name || 'this player'}?`), L('Blokkeren', 'Block'))) { stack = stack.filter((s) => s[0] !== 'user'); await setBlock(who, true, name); draw(true); }
  }; });
}
const offline = () => toast(L('Dat lukt nu niet. Controleer je verbinding.', "That didn't work. Check your connection."));
document.addEventListener('click', (e) => { const b = e.target.closest('#app [data-a]'); if (!b || b.closest('.wo')) return; const [k, ...a] = b.dataset.a.split(':'); if (b.closest('.sheet') && ['doch', 'mode'].includes(k)) closeSheet(); acts[k]?.(...a); });
document.addEventListener('click', (e) => { const b = e.target.closest('#app [data-plan]'); if (b) b.setAttribute('aria-checked', b.getAttribute('aria-checked') !== 'true'); });
document.addEventListener('keydown', (e) => { if (e.key !== 'Escape' || $('.tour')) return; if ($('.sheet')) closeSheet(); else if (stack.length && !training()) acts.back(); });

// ---- Profiel aanmaken en wijzigen ----
const CC = 'NL BE DE FR GB IE LU AT CH DK SE NO FI IS ES PT IT GR PL CZ SK HU RO BG HR SI RS UA EE LV LT TR MA DZ TN EG ZA NG KE GH SR CW AW US CA MX BR AR CL CO PE AU NZ ID IN PK BD PH TH VN MY SG JP KR CN TW AE SA IL'.split(' ');
const ccOptions = (cur) => `<option value="">${L('Niet tonen', "Don't show")}</option>${CC.map((c) => [c, country(c)]).sort((a, b) => a[1].localeCompare(b[1])).map(([c, n]) => `<option value="${c}" ${c === cur ? 'selected' : ''}>${esc(n)}</option>`).join('')}`;
function nameError(n) { if (n.length < 3) return L('Kies een naam van minstens 3 tekens.', 'Pick a name of at least 3 characters.'); if (!/^[\p{L}\p{N}_. -]{3,20}$/u.test(n)) return L('Gebruik alleen letters, cijfers, punt, streepje of spatie.', 'Use only letters, digits, dot, dash or space.'); if (!isClean(n)) return L('Kies een andere naam.', 'Pick another name.'); if (store.cards.some((c) => c.id !== store.uid && c.name.toLowerCase() === n.toLowerCase())) return L('Deze naam is al bezet.', 'This name is taken.'); return ''; }
function avatarPicker(e, st) {
  const paint = () => { $('[data-av]', e).innerHTML = `<div class="row" style="gap:16px">${avatar({ name: $('#nm', e).value || '?', av: st }, 84)}<div class="gr col" style="gap:8px"><button type="button" class="btn s" data-photo>${icon('camera')}${L('Foto kiezen', 'Choose photo')}</button>${st.img ? `<button type="button" class="btn s o" data-nophoto>${L('Foto weg', 'Remove photo')}</button>` : ''}</div></div>${st.img ? '' : `<div class="chips">${AV_COLORS.map((c, i) => `<button type="button" data-c="${i}" aria-label="${L('Kleur', 'Color')} ${i + 1}" aria-pressed="${st.c === i}" style="width:44px;height:44px;border-radius:14px;background:${c};${st.c === i ? 'box-shadow:0 0 0 3px var(--c1),0 0 0 6px var(--ink)' : ''}"></button>`).join('')}</div><div class="chips">${AV_ICONS.map((i) => `<button type="button" class="chip" style="width:44px;padding:0;display:grid;place-items:center" data-i="${i}" aria-pressed="${st.i === i}" aria-label="${i || L('Letter', 'Letter')}">${i ? icon(i, 20) : 'A'}</button>`).join('')}</div>`}`; };
  e.addEventListener('click', (x) => { const c = x.target.closest('[data-c]'), i = x.target.closest('[data-i]'); if (c) { st.c = +c.dataset.c; paint(); } if (i) { st.i = i.dataset.i; paint(); } if (x.target.closest('[data-nophoto]')) { st.img = ''; paint(); } if (x.target.closest('[data-photo]')) photo().then((d) => { if (d) { st.img = d; paint(); } }); });
  $('#nm', e).addEventListener('input', () => { if (!st.img && !st.i) paint(); }); paint();
}
const photo = () => new Promise((ok) => { const i = document.createElement('input'); i.type = 'file'; i.accept = 'image/*'; i.onchange = async () => { try { const im = new Image(), u = URL.createObjectURL(i.files[0]); im.src = u; await im.decode(); const c = document.createElement('canvas'), s = Math.min(im.width, im.height); c.width = c.height = 128; c.getContext('2d').drawImage(im, (im.width - s) / 2, (im.height - s) / 2, s, s, 0, 0, 128, 128); URL.revokeObjectURL(u); let q = 0.82, d = c.toDataURL('image/jpeg', q); while (d.length > 12000 && q > 0.3) d = c.toDataURL('image/jpeg', (q -= 0.1)); ok(d.length < 20000 ? d : ''); } catch { toast(L('Deze foto kan ik niet openen.', "I can't open this photo.")); ok(''); } }; i.click(); });
function editSheet(note = '') { const p = store.profile, st = { c: 0, i: '', img: '', ...p.av }; sheet(`<h2>${L('Profiel wijzigen', 'Edit profile')}</h2><div data-av class="col"></div><label class="f">${L('Gebruikersnaam', 'Username')}<input class="inp" id="nm" maxlength="20" autocomplete="off" value="${esc(p.name)}"></label><label class="f">${L('Land', 'Country')}<select class="inp" id="cc">${ccOptions(p.cc)}</select></label><p class="red sm" id="er" role="alert">${note}</p><button class="btn p" data-s>${L('Opslaan', 'Save')}</button>`, (e) => { avatarPicker(e, st); $('[data-s]', e).onclick = () => { const n = $('#nm', e).value.trim().replace(/\s+/g, ' '), er = nameError(n); if (er) return ($('#er', e).textContent = er); saveProfile({ name: n, av: st, cc: $('#cc', e).value }); closeSheet(); toast(L('Opgeslagen.', 'Saved.')); }; }); }

// Het allereerste scherm. Met een server komt het vóór het inloggen, en alleen op een telefoon waar nog nooit iemand speelde.
const WEL = 'repup-welkom'; let chose = ''; const chosen = () => { if (chose) return chose; try { return localStorage.getItem(WEL) || ''; } catch { return ''; } }, choose_ = (v) => { chose = v; try { localStorage.setItem(WEL, v); } catch { /* dan alleen nu */ } };
const newHere = () => !chosen() && !store.profile && !known();
// De rondleiding, en wat er daarna komt.
const tourHost = { go([t, id, arg, open = {}]) { Object.assign(ui, open); tab = t; stack = id ? [[id, arg]] : []; move = 'tab'; draw(true); if (id === 'board') refreshBoard(); }, end(k) { ui.ch = 'now'; if (k === 'part') { goTab('profile'); return open('tutorial'); } goTab('home'); if (k === 'done') tourEnd({ home: () => goTab('home'), first: () => open('guide', '0') }); else inviteNow(); } };
// Waar een vriend de app haalt: de website als die er is, anders het bestand dat de server aanbiedt.
const inviteUrl = () => BRAND.siteUrl || store.gate?.apk?.url || '';
const tour = (o) => startTour(tourHost, o);
// De figuur doet de beweging voor, en de regel die er dan toe doet licht op.
function technique(v) {
  const f = $('#gf', v), rows = [...v.querySelectorAll('.cues>div')]; if (!set().motion || matchMedia('(prefers-reduced-motion:reduce)').matches) return moveFigure(f, 1); let t0 = 0, on = -1;
  requestAnimationFrame(function go(t) { t0 ||= t; if (!f.isConnected) return; const [p, i] = techCue((t - t0) / 1000); moveFigure(f, p, 1 - p); if (i !== on) { on = i; rows.forEach((r, j) => r.classList.toggle('on', j === i)); } requestAnimationFrame(go); });
}
function welcome(step = 0, d = { name: '', av: { c: 0, i: '', img: '' }, cc: '', aim: 'max' }) {
  if ($('[data-welcome]') && !step) return; if (!step && !store.needsLogin && (chose || (store.adapter && chosen()))) step = 1; /* koos je al vóór het inloggen, dan meteen door */ app.querySelectorAll('.view,nav,.splash').forEach((n) => n.remove()); shown = '';
  const v = document.createElement('main'); v.className = 'view sub'; v.dataset.welcome = 1; const next = (t) => `<button class="btn p xl" data-n>${t}</button>`, steps = `<div class="steps">${[1, 2, 3].map((i) => `<i class="${i <= step ? 'on' : ''}"></i>`).join('')}</div>`;
  if (step === 0) v.innerHTML = `<div class="row sp"><div class="logo" style="font-size:27px">${esc(BRAND.name)}</div><div style="width:132px">${seg('wl', [['nl', 'NL'], ['en', 'EN']], getLang())}</div></div><section class="hero" style="padding-top:11vh"><b class="big wcnt" aria-hidden="true">0</b>${figure(0.2, { id: 'wf', label: 'push-up', floor: true })}</section><div class="col in" style="--i:1;gap:12px"><h1 style="font-size:38px">${L('Jij drukt op. REPUP telt.', 'You push up. REPUP counts.')}</h1><p class="mute" style="font-size:18px">${L('Word sterker met push-ups. De camera telt ze en let op je houding. Je beelden blijven op je telefoon.', 'Get stronger with push-ups. The camera counts them and watches your form. Your video stays on your phone.')}</p></div><div class="col in" style="--i:2;gap:12px">${next(L('Begin mijn avontuur', 'Begin my adventure'))}<button class="btn o" data-skip>${L('Tutorial overslaan', 'Skip the tutorial')}</button><button class="mute c sm" style="min-height:44px" data-old>${L('Ik heb een reservekopie', 'I have a backup')}</button></div>`;
  if (step === 1) v.innerHTML = `${steps}<h1>${L('Wie ben je?', 'Who are you?')}</h1><label class="f">${L('Gebruikersnaam', 'Username')}<input class="inp" id="nm" maxlength="20" autocomplete="off" value="${esc(d.name)}"></label><div data-av class="col"></div><label class="f">${online() ? L('Land, voor de ranglijst', 'Country, for the leaderboard') : L('Land, onder je naam', 'Country, below your name')}<select class="inp" id="cc">${ccOptions(d.cc || (getLang() === 'nl' ? 'NL' : ''))}</select></label><p class="red sm" id="er" role="alert"></p>${next(L('Verder', 'Next'))}`;
  if (step === 2) v.innerHTML = `${steps}<h1>${L('Wat wil je bereiken?', 'What do you want to achieve?')}</h1><div class="pick">${Object.entries(AIMS).map(([k, x]) => `<button data-aim="${k}" aria-pressed="${k === d.aim}"><span class="ico">${icon(x[0])}</span><span class="gr"><h3>${T(x[1])}</h3><span class="mute sm">${T(x[2])}</span></span></button>`).join('')}</div><section class="card row"><span class="ico">${icon('heart-pulse')}</span><p class="sm mute gr">${L('Heb je klachten aan pols, schouder of hart, of ben je lang niet actief geweest? Overleg eerst met een arts. Stop altijd bij pijn.', "Wrist, shoulder or heart problems, or inactive for a long time? Check with a doctor first. Always stop if it hurts.")}</p></section><label class="row" style="align-items:flex-start;gap:12px"><input type="checkbox" id="okay" style="width:26px;height:26px;flex:none;accent-color:var(--ga)"><span class="sm">${L(`Ik ben ${BRAND.minAge} jaar of ouder en ga akkoord met de`, `I am ${BRAND.minAge} or older and agree to the`)} <button class="g" data-l="terms" style="text-decoration:underline">${L('voorwaarden', 'terms')}</button> ${L('en de', 'and the')} <button class="g" data-l="privacy" style="text-decoration:underline">${L('privacyverklaring', 'privacy policy')}</button>.</span></label><p class="red sm" id="er" role="alert"></p>${next(L('Verder', 'Next'))}`;
  if (!step) v.classList.add('wel'); app.prepend(v);
  if (step === 0) { let t0 = 0, was = 0; const f = $('#wf', v), cnt = $('.wcnt', v); moveFigure(f, 0.5); if (!matchMedia('(prefers-reduced-motion:reduce)').matches) (opening || Promise.resolve()).then(() => requestAnimationFrame(function go(t) { t0 ||= t; if (!f.isConnected) return; const a = (t - t0) / 620, n = Math.floor((a + Math.PI * 1.5) / (Math.PI * 2)); moveFigure(f, 0.5 + 0.5 * Math.sin(a), Math.min(1, n / 10)); if (n !== was) { was = n; cnt.textContent = n; cnt.classList.remove('hit'); void cnt.offsetWidth; cnt.classList.add('hit'); } requestAnimationFrame(go); })); }
  introReady(landing); if (step === 1) avatarPicker(v, d.av);
  v.addEventListener('click', (e) => { const g = e.target.closest('[data-aim]'), l = e.target.closest('[data-a^="wl:"]');
    if (l) { e.stopPropagation(); setLang(l.dataset.a.slice(3)); v.remove(); return welcome(0, d); }
    if (g) { d.aim = g.dataset.aim; v.querySelectorAll('[data-aim]').forEach((b) => b.setAttribute('aria-pressed', b === g)); }
    const doc = e.target.closest('[data-l]')?.dataset.l; if (doc) { e.preventDefault(); return void sheet(`${subs.legal(doc).replace(/<div class="bar">.*?<\/div>/s, `<h2>${legalOf(doc, getLang(), online())[0]}</h2>`)}<button class="btn p" data-close>${L('Sluiten', 'Close')}</button>`); }
    if (e.target.closest('[data-old]')) return pickFile(landed);
    const skip = !!e.target.closest('[data-skip]'); if (!skip && !e.target.closest('[data-n]')) return;
    if (!step) { choose_(skip ? 'skip' : 'tour'); if (store.needsLogin) { v.remove(); return login(); } }
    if (step === 2 && !$('#okay', v).checked) return ($('#er', v).textContent = L('Vink dit aan om verder te gaan.', 'Tick this box to continue.'));
    if (step === 1) { const n = $('#nm', v).value.trim().replace(/\s+/g, ' '), er = nameError(n); if (er) return ($('#er', v).textContent = er); d.name = n; d.cc = $('#cc', v).value; }
    if (step < 2) { if (store.profile) return draw(true); return welcome(step + 1, d); }
    const today = dayKey(Date.now()); if (store.profile) return draw(true);
    saveProfile({ name: d.name, av: d.av, cc: d.cc, agreed: { at: Date.now(), v: BRAND.version }, set: { lang: getLang() }, aim: d.aim, goals: [{ from: today, daily: 20, weekly: 100, monthly: 400, min: 5, rest: [], freeze: true }] }); tab = 'home'; stack = []; const go = chosen() === 'tour'; chose = ''; if (go) return tour(); tourSkipped(); open('first'); });
}
function login() {
  if ($('[data-login]')) return; app.querySelectorAll('.view,nav,.splash').forEach((n) => n.remove());
  app.prepend(loginView({
    enter: async (v) => { v.remove(); store.ready = false; splash(); await attach(store.adapter); setTimeout(() => { store.ready = true; draw(true); }, 1200); },
    guest: async (v) => { v.remove(); splash(); await asGuest(); draw(true); },
  })); introReady(landing);
}

// ---- Opstarten ----
async function launch() {
  try { setLang(localStorage.getItem('repup-lang') || (navigator.language || 'nl').slice(0, 2)); } catch { setLang('nl'); } document.documentElement.dataset.mode = 'dark';
  const want = location.hash.slice(1); if (TABS[want]) tab = want; else if (subs[want] && !['user', 'workout', 'summary', 'build', 'startlevel', 'first', 'guide', 'legal'].includes(want)) stack = [[want]];
  splash(); await storage(); await loadRead(); await loadTour(); let day = dayKey(Date.now());
  const had = await kv.get('versie').catch(() => BRAND.version);
  // Zolang de intro beweegt verversen we niets: dat zou hem laten haperen. Eén keer daarna is genoeg.
  const taken = () => introDone().then(() => { if (!training() && !$('.sheet') && store.profile && badName()) editSheet(store.error === '23505' ? L('Deze naam is al van een andere speler. Kies een andere.', 'Another player already has this name. Pick another one.') : L('Deze naam mag niet. Kies een andere.', "This name isn't allowed. Pick another one.")); });
  // Ligt er een vinger op het scherm, dan verversen we pas als die weer los is. Anders verdwijnt de knop onder je vinger en is je tik weg.
  let finger = 0; const waits = new Set(), touch = (e) => { finger = e.type === 'pointerdown' ? Date.now() : 0; }, held = () => finger && Date.now() - finger < 900; for (const t of ['pointerdown', 'pointerup', 'pointercancel']) addEventListener(t, touch, true);
  const later = () => { if (held()) return void setTimeout(later, 60); const l = [...waits]; waits.clear(); for (const w of l) news(w); };
  let queued = ''; const news = (why) => { if (why === 'naam') return void setTimeout(taken, 300); if (!introPlaying() && ['boot', 'cards', 'status', 'social'].includes(why)) { contest(); setTimeout(inviteNow, 0); } if (introPlaying() && $('.view')) { if (!queued) introDone().then(() => { const w = queued; queued = ''; news(w); }); queued = queued === 'boot' ? queued : why; return; } if (held()) { if (!waits.size) setTimeout(later, 60); waits.add(why); return; } if (training()) return; if (why === 'cards' && stack.at(-1)?.[0] === 'board') refreshBoard(); if (why === 'cards' && tab === 'home') refreshPos(); if ($('[data-welcome]') && !store.profile) return; if ($('.sheet') && why !== 'boot') return; $('[data-welcome]')?.remove(); draw(); }; store.on(news);
  // Weer op de voorgrond. Telefoon en browser melden dit allebei; één keer verversen is genoeg.
  let freshAt = 0; const fresh = () => introDone().then(() => { if (document.hidden || training() || !store.profile || Date.now() - freshAt < 1500) return; freshAt = Date.now(); recompute(); draw(); sync(); remindAll(); store.adapter?.refresh?.(); contest(true); if (canUpdate()) lookForUpdate().catch(() => {}); });
  nativeSetup({ onBack: goBack, onResume() { phoneText(true); fresh(); }, onNote: (g) => { if (!training() && store.profile) { endTour(); acts.note(g); } } });
  await boot(); await link(); loadBk().then(() => store.profile && !stack.length && tab === 'home' && !training() && !introPlaying() && draw()); draw(true); await opening; if (stack[0]?.[0] === 'board') { if (online()) refreshBoard(); else goTab('home'); } if (tab === 'home') refreshPos(); if (tab === 'challenges') refreshWorld();
  // Was er al een speler en draaide hier een andere versie, dan is de app net bijgewerkt. Een nieuwe speler krijgt dit niet.
  if (store.profile && had !== BRAND.version && NEWS[BRAND.version]) { ui.updated = true; if (tab === 'home' && !stack.length) draw(); } else kv.set('versie', BRAND.version).catch(() => {});
  if (store.profile) await recover(); else offerCopy(); contest(); inviteNow(); remindAll(); setTimeout(() => { if (!training()) dailyCopy(); }, 4000);
  setInterval(() => { inviteNow(); const d = dayKey(Date.now()); if (d !== day && !training()) { day = d; recompute(); draw(); sync(); } }, 20000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) fresh(); });
}
launch().catch((e) => { console.error('DOWNRISE openen', e); if (!$('.view')) rescue('fout'); });
addEventListener('hashchange', () => { const h = location.hash.slice(1); if (training() || !store.profile || $('.tour')) return; if (TABS[h] && (h !== tab || stack.length)) goTab(h); });

// App tussendoor afgesloten? Dan is de training tot de laatste push-up bewaard.
async function recover() {
  const w = await getLive(), r = await kv.get('resume');
  if (w?.reps && !store.workouts.some((x) => x.id === w.id)) {
    const keep = await ask(L('Training teruggevonden', 'Workout recovered'), L(`De app sloot tijdens een training met ${w.reps} push-ups. Zal ik die opslaan?`, `The app closed during a workout with ${w.reps} push-ups. Save it?`), L('Opslaan', 'Save'));
    await clearLive(); if (keep) await finished({ w, res: addWorkout(w, { resumed: true }) });
  } else if (w) await clearLive();
  if (r && Date.now() - r.at < 3 * 6e4) { await kv.del('resume'); if (await ask(L('Camera klaar?', 'Camera ready?'), L('Je was net een training aan het starten.', 'You were just starting a workout.'), L('Start training', 'Start workout'))) start(r.cfg); }
}
globalThis.repup = { store, start, goTab, open, ui, celebrate, acts, back: goBack }; // voor de automatische tests
// Gaat er toch iets onverwachts mis, dan blijft de gebruiker nooit met een leeg scherm zitten.
addEventListener('error', () => { if (!$('.view,.halt') && !training()) rescue('fout'); });
