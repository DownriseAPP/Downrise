// Home: hoe sta je ervoor, in één blik. Alles komt uit je eigen trainingen.
import { L, T, low, num, pu, esc, clock, dateOf, dateText, fmtDay } from '../../i18n.js';
import { icon } from '../icons.js';
import { set, live, kcalOf, myKg } from '../../data/store.js';
import { feed, online, later } from '../../online/link.js';
import { canUpdate } from '../native.js';
import { BRAND } from '../../brand.js';
import { kv } from '../../data/idb.js';
import { addDays, weekStart, weekday, dayKey, RANKS } from '../../engine/rules.js';
import { REWARDS, ITEMS } from '../../engine/outfit.js';
import { recovery } from '../../engine/planner.js';
import { coachToday } from '../../engine/coach.js';
import { KINDS } from '../../engine/plan.js';
import { setsText, nextLine } from './plan.js';
import { upNext, goals, coachCard } from './next.js';
import { chestLine } from './chests.js';
import { contestLine } from './contest.js';
import { figure, tierBadge, rankEmblem, avatar } from '../art.js';
import { itemArt } from '../dress.js';
import { count } from './collection.js';
import { pbar, delta } from '../parts.js';
import { unread, phone } from '../notes.js';
import { ui, store, today, me, li, go, head, planView, xpPct, xpLine, myRank, myWr, myWear, challenge, dayDiff } from './base.js';
import { feedRow } from './social.js';
import { tourState } from '../tour.js';

// Eén kaart bovenaan die past bij waar je nu staat. De eerste regel die klopt wint; staat er niets bijzonders, dan ook geen kaart.
function moment(S, n) {
  const lv = S.levelLog.at(-1), pr = S.prLog.length > 1 ? S.prLog.at(-1) : null, wl = n.goals.weekly - n.week, late = new Date().getHours() >= 18, dc = n.daily.find((c) => !c.done && c.cur / c.n >= 0.4), card = (ic, h, p, act, art = '') => `<button class="card tap row moment" data-a="${act}">${art || `<span class="ico done">${icon(ic)}</span>`}<span class="gr"><h3>${h}</h3><span class="mute sm">${p}</span></span>${go}</button>`;
  if (S.sessions > 1 && lv && dayKey(lv.ts) === S.today) { const got = REWARDS.filter((r) => r.lv === lv.level); return card('star', L(`Vandaag level ${lv.level} gehaald`, `Reached level ${lv.level} today`), got.length ? `${L('Vrijgespeeld', 'Unlocked')}: ${got.map((r) => T(r.name)).join(', ')}` : L('Bekijk je volgende beloning', 'See your next reward'), 'sub:levels', tierBadge(lv.level, 50)); }
  if (pr && pr.day === S.today) return card('trophy', L(`Nieuw record: ${pr.n} op rij`, `New record: ${pr.n} in a row`), L(`Je oude record was ${S.prLog.at(-2).n}`, `Your old record was ${S.prLog.at(-2).n}`), 'sub:records');
  if (late && dc) { return card(dc.icon, L('Missie bijna binnen', 'Mission almost done'), `${T(dc.title)}, ${num(dc.cur)} ${L('van', 'of')} ${num(dc.n)}. ${L('Loopt vannacht af', 'Ends tonight')}`, 'tab:challenges'); }
  if (wl > 0 && wl <= n.goals.weekly * 0.25 && n.week) return card('target', L('Je weekdoel is dichtbij', 'Your weekly goal is close'), L(`Nog ${pu(wl)} deze week`, `${pu(wl)} left this week`), 'sub:goals');
  if (wl <= 0 && weekday(S.today) !== 1) return card('circle-check-big', L('Weekdoel gehaald', 'Weekly goal reached'), L(`${num(n.week)} push-ups in ${n.weekSessions} trainingen`, `${num(n.week)} push-ups in ${n.weekSessions} workouts`), 'tab:stats');
  return '';
}
// Voor wie net begint: drie stappen in plaats van een scherm vol nullen.
function firstSteps() {
  const cal = !!set().calib, step = (i, done, ic, t, d, act) => `<button class="li tap" data-a="${act}"><span class="ico ${done ? 'done' : ''}">${icon(done ? 'check' : ic)}</span><span class="gr"><h3>${i}. ${t}</h3><span class="mute sm">${d}</span></span>${done ? '' : go}</button>`;
  return `<section class="col"><h2>${L('Zo begin je', 'How to begin')}</h2><div class="list">${step(1, false, 'smartphone', L('Zet je telefoon neer', 'Place your phone'), L('Op de vloer, twee meter naast je', 'On the floor, two metres beside you'), 'sub:setup')}${step(2, cal, 'scan-line', L('Stel de camera op je af', 'Tune the camera to you'), cal ? L('Klaar', 'Done') : L('Duurt een halve minuut', 'Takes half a minute'), 'sub:calib')}${step(3, false, 'play', L('Doe je eerste training', 'Do your first workout'), L(`${store.S.now.goals.daily} push-ups is je dagdoel, alles telt`, `${store.S.now.goals.daily} push-ups is your daily goal, everything counts`), 'go:free')}</div></section>`;
}
// Alleen als bewaren echt niet lukt. Eerlijk zeggen, met iets wat je kunt doen.
const unsafe = () => `<button class="note warn" data-a="export:json">${icon('triangle-alert', 22)}<span class="gr"><b>${L('Je trainingen worden nu niet bewaard', "Your workouts aren't being saved")}</b><br><span class="mute sm">${kv.state === 'ok' ? L('Is je telefoon vol? Maak ruimte vrij, dan bewaar ik ze alsnog. Tik hier voor een reservekopie.', 'Is your phone full? Free up some space and I will still save them. Tap here for a backup.') : L('Dit toestel laat bewaren niet toe. Tik hier voor een reservekopie.', "This device doesn't allow saving. Tap here for a backup.")}</span></span></button>`;
// Je level: badge, balk en wat de volgende stap je oplevert.
function level(S) {
  const nx = REWARDS.find((r) => r.lv > S.level);
  return `<button class="card tap row lvc" data-a="sub:levels">${tierBadge(S.level, 72)}<span class="gr col" style="gap:9px"><span class="row sp"><h2>Level ${S.level}</h2><span class="mute sm nw">${num(S.xp)} XP</span></span>${pbar(xpPct(S))}<span class="mute sm">${xpLine(S)}${nx ? `<br>${L(`Op level ${nx.lv}`, `At level ${nx.lv}`)}: ${low(T(nx.name))}` : ''}</span></span></button>`;
}
// Alles bij elkaar, als één blad met lijnen.
function numbers(S) {
  const rk = myRank(S), pr = S.prLog.at(-1), at = pr && dayDiff(pr.day), c = (act, v, t, d) => `<button class="stat tap" data-a="${act}"><b>${v}</b><span>${t}</span><span class="xs">${d}</span></button>`;
  return `<section class="sheetn">${c('tab:stats', num(S.total), L('push-ups in totaal', 'push-ups in total'), S.sessions === 1 ? L('In 1 training', 'In 1 workout') : L(`In ${num(S.sessions)} trainingen`, `In ${num(S.sessions)} workouts`))}${c('sub:records', num(S.bestSet), L('record op rij', 'record in a row'), !pr ? '' : at === 0 ? L('Vandaag gehaald', 'Set today') : L(`Sinds ${fmtDay(pr.day)}`, `Since ${fmtDay(pr.day)}`))}${c('sub:streak', num(S.streak), S.streak === 1 ? L('dag streak', 'day streak') : L('dagen streak', 'day streak'), S.streakBest > S.streak ? L(`Langste ooit: ${S.streakBest}`, `Longest ever: ${S.streakBest}`) : L('Je langste ooit', 'Your longest ever'))}${c('sub:ranks', `<span class="rkl">${rankEmblem(S.rank, 34, rk.div)}${num(S.rp)}</span>`, rk.name, RANKS[S.rank + 1] ? L(`Nog ${num(rk.next)} tot ${RANKS[S.rank + 1].name}`, `${num(rk.next)} to ${RANKS[S.rank + 1].name}`) : L('Hoogste rank', 'Top rank'))}</section>`;
}
// Je trainingsdoel: hoe ver je bent, en wat er als volgende op het programma staat. Zonder plan een voorstel dat bij je past.
function goalCard(S, plan, rec) {
  if (!plan || plan.reached) return upNext(S, plan, rec);
  const s = plan.next, wk = plan.def.type === 'week', len = plan.def.type === 'weeks', from = len ? 0 : store.profile.plan[wk ? 'avgWeek' : 'max'] || 0, p = plan.goal > from ? Math.max(0.02, (plan.now - from) / (plan.goal - from)) : 1, soon = s && s.date !== today(), late = plan.today?.state === 'done';
  return `<button class="card tap col gcard" data-a="sub:plan"><span class="row sp"><h2>${T(plan.def.name)}</h2>${go}</span>${pbar(p)}<span class="row sp sm"><span class="mute">${len ? L(`${plan.now} ${plan.now === 1 ? 'week' : 'weken'} volgehouden`, `${plan.now} ${plan.now === 1 ? 'week' : 'weeks'} kept up`) : wk ? L(`${num(plan.now)} deze week`, `${num(plan.now)} this week`) : L(`Je zit op ${num(plan.now)} op rij`, `You're at ${num(plan.now)} in a row`)}</span><span class="mute nw">${L('doel', 'goal')} ${num(plan.goal)}</span></span>${s && (soon || late) ? `<span class="row nx"><span class="ico ${s.kind === 'test' ? 'gold' : ''}">${icon(KINDS[s.kind].icon)}</span><span class="gr"><span class="mute sm">${L('Volgende training', 'Next workout')}</span><h3>${nextLine(s)}</h3><span class="mute sm">${s.kind === 'test' ? L('Kijken hoe ver je bent', 'See how far you have come') : `${setsText(s.sets)}, ${s.total} push-ups`}</span></span></span>` : ''}</button>`;
}
// De week in één kaart: elke dag een balk, met een streepje op je dagdoel en een stip op dagen waarop je plan een training heeft.
function week(S, plan) {
  const n = S.now, g = n.goals, ws = weekStart(today()), wk = Array.from({ length: 7 }, (_, i) => { const d = addDays(ws, i), q = S.byDay[d]?.reps || 0; return { d, q, ok: !!S.goalDays[d], rest: g.rest.includes(weekday(d)) && !q, due: d >= today() && !q && plan?.weeks.find((w) => w.from === ws)?.sessions.some((s) => s.date === d) }; }), max = Math.max(g.daily * 1.15, ...wk.map((x) => x.q)), line = Math.min(96, (g.daily / max) * 100);
  const prev = Array.from({ length: (weekday(today()) + 6) % 7 + 1 }, (_, i) => S.byDay[addDays(ws, i - 7)]?.reps || 0).reduce((a, b) => a + b, 0), left = g.weekly - n.week;
  return `<section class="col">${head(L('Deze week', 'This week'), 'tab:stats', L('Statistieken', 'Statistics'))}<div class="card col" style="gap:16px"><div class="row sp" style="align-items:flex-end"><span class="nw"><b class="num" style="font-size:34px">${num(n.week)}</b> <span class="mute">push-ups</span></span>${prev ? `<span class="sm r">${delta(n.week, prev)}<br><span class="mute xs">${L('dan vorige week', 'vs last week')}</span></span>` : ''}</div>
  <div class="week" style="--goal:${line.toFixed(1)}%">${wk.map((x) => `<button data-a="tab:stats" class="${x.ok ? 'ok' : ''} ${x.d === today() ? 'now' : ''} ${x.rest ? 'rest' : ''} ${x.due ? 'due' : ''}" aria-label="${dateText(dateOf(x.d), { weekday: 'long' })}: ${x.q}${x.due ? `, ${L('training gepland', 'workout planned')}` : ''}"><span class="t"><i style="height:${x.q ? Math.max(9, (x.q / max) * 100) : 0}%"></i></span>${dateText(dateOf(x.d), { weekday: 'short' }).slice(0, 2)}<b>${x.q || ''}</b></button>`).join('')}</div>
  <button class="col" style="gap:9px" data-a="sub:goals">${pbar(n.week / g.weekly)}<span class="row sp sm"><span class="mute">${left > 0 ? L(`Nog ${num(left)} tot je weekdoel van ${num(g.weekly)}`, `${num(left)} to your weekly goal of ${num(g.weekly)}`) : L(`Weekdoel van ${num(g.weekly)} gehaald`, `Weekly goal of ${num(g.weekly)} reached`)}</span><span class="mute nw">${n.weekSessions === 1 ? L('1 training', '1 workout') : L(`${n.weekSessions} trainingen`, `${n.weekSessions} workouts`)}</span></span></button></div></section>`;
}
// Net bijgewerkt: zeg dat het gelukt is. Weg zodra je erop tikt.
const updated = () => (ui.updated ? `<button class="card tap row moment" data-a="whatsnew"><span class="ico done">${icon('check')}</span><span class="gr"><h3>${L(`Je hebt nu versie ${BRAND.version}`, `You now have version ${BRAND.version}`)}</h3><span class="mute sm">${L('Tik om te zien wat er nieuw is', 'Tap to see what is new')}</span></span>${go}</button>` : '');
// De app sloot midden in de tutorial: verder waar je was.
function tourCard() { const t = tourState(); return t.left ? `<button class="card tap row moment" data-a="tour:resume"><span class="ico">${icon('compass')}</span><span class="gr"><h3>${L('Verder met de tutorial', 'Continue the tutorial')}</h3><span class="mute sm">${L(`Je was bij deel ${t.at.i + 1} van ${t.at.of}: ${low(T(t.at.part.name))}`, `You were at part ${t.at.i + 1} of ${t.at.of}: ${low(T(t.at.part.name))}`)}</span></span>${go}</button>` : ''; }
// Een nieuwe versie van de app. Zeg je later, dan zien we je over twee dagen weer.
function updateCard() {
  const u = canUpdate() && store.update; if (!u || (later.v === u.v && later.until > Date.now())) return '';
  return `<button class="card tap row moment" data-a="update"><span class="ico">${icon('download')}</span><span class="gr"><h3>${L('Er is een nieuwe versie', 'There is a new version')}</h3><span class="mute sm">${L(`Versie ${u.v}. Tik om bij te werken`, `Version ${u.v}. Tap to update`)}</span></span>${go}</button>`;
}
// Wat het eerst binnen is: eigen doelen, badges en het volgende record. Hooguit drie, dichtstbijzijnde bovenaan.
export function home() {
  const S = store.S, n = S.now, g = n.goals, kc = myKg() ? live().filter((w) => w.day === S.today && !S.verdict[w.id]?.void).reduce((a, w) => a + (kcalOf(w) || 0), 0) : null, p = Math.min(1, n.reps / g.daily), h = new Date().getHours(), rec = recovery(S), plan = planView(), f = online() ? feed().filter((e) => e.by !== store.uid).slice(0, 2) : [], u = unread(), fresh = !S.sessions, dc = n.daily.find((c) => !c.done) || n.daily[0], pos = ui.pos, left = g.daily - n.reps;
  const hi = h < 6 ? L('Nog wakker', 'Still up') : h < 12 ? L('Goedemorgen', 'Good morning') : h < 18 ? L('Goedemiddag', 'Good afternoon') : L('Goedenavond', 'Good evening'), promo = S.promo && { left: dayDiff(S.promo.until), ...S.promo }, mo = fresh ? '' : moment(S, n);
  const cap = n.goalMet ? L('Dagdoel gehaald. Sterk werk.', 'Daily goal reached. Strong work.') : n.reps ? L(`Nog ${pu(left)} tot je dagdoel`, `${pu(left)} to your daily goal`) : n.rest ? L('Vandaag is een rustdag. Je streak is veilig.', 'Today is a rest day. Your streak is safe.') : L(`${pu(left)} is je dagdoel, alles telt`, `${pu(left)} is your daily goal, everything counts`);
  return `<header class="row"><button data-a="tab:profile" aria-label="${L('Profiel', 'Profile')}">${avatar(me(), 54)}</button><div class="gr"><span class="mute sm">${hi}</span><h2 class="cut">${esc(store.profile.name)}</h2></div><button class="ib" data-a="sub:notes" aria-label="${L('Meldingen', 'Notifications')}">${icon('bell', 24)}${u ? `<span class="dot">${u > 9 ? '9+' : u}</span>` : ''}</button></header>
  ${updateCard() || updated()}${tourCard()}
  ${store.unsaved && !(store.adapter && store.status === 'synced') ? unsafe() : ''}
  <section class="hero"><div class="cnt${n.reps > 999 ? ' xl' : n.reps > 99 ? ' lg' : ''}"><b class="big" id="heroN">${num(n.reps)}</b><span>${L('vandaag', 'today')}</span></div>${figure(p, { id: 'heroFig', floor: true, wr: myWr(), label: L(`Dagdoel ${Math.round(p * 100)} procent`, `Daily goal ${Math.round(p * 100)} percent`) })}<p class="mute" style="margin:6px 0 ${n.reps ? 14 : 0}px">${cap}</p>
  ${n.reps ? `<div class="trio${kc == null ? '' : ' four'}"><span><b class="num">${n.sessions}</b> <span class="mute sm">${n.sessions === 1 ? L('training', 'workout') : L('trainingen', 'workouts')}</span></span><span><b class="num">${clock(n.secs)}</b> <span class="mute sm">${L('actief', 'active')}</span></span>${kc == null ? '' : `<span><b class="num">±${num(kc, kc < 10 ? 1 : 0)}</b> <span class="mute sm">kcal</span></span>`}<span><b class="num">+${num(n.xp)}</b> <span class="mute sm">XP</span></span></div>` : ''}</section>
  ${fresh ? `<button class="btn p xl" data-a="guide:0">${icon('play', 24)}<span>${L('Start je eerste training', 'Start your first workout')}</span></button>${firstSteps()}` : `${coachCard(S, plan)}${chestLine()}${contestLine()}${plan ? goalCard(S, plan, rec) : ''}`}
  ${phone.state === 'prompt' && !fresh && !store.profile.ext?.noteCard ? `<button class="card tap row moment" data-a="notecard"><span class="ico">${icon('bell')}</span><span class="gr"><h3>${L('Nieuw: meldingen op je telefoon', 'New: notifications on your phone')}</h3><span class="mute sm">${L('Voor je dagdoel, je streak en je week', 'For your daily goal, your streak and your week')}</span></span>${go}</button>` : fresh || store.profile.ext?.av52 ? '' : `<button class="card tap row moment" data-a="look"><span class="itm">${itemArt(ITEMS.find((x) => x.id === myWear().kit), 50)}</span><span class="gr"><h3>${L('Nieuw: kleed je avatar aan', 'New: dress your avatar')}</h3><span class="mute sm">${L(`Je hebt al ${count('avatar')[0]} dingen vrijgespeeld`, `You already unlocked ${count('avatar')[0]} things`)}</span></span>${go}</button>`}
  ${mo}
  ${S.held ? `<button class="note warn" data-a="sub:history">${icon('shield-alert', 22)}<span class="gr"><b>${S.held === 1 ? L('Eén training wacht op controle', 'One workout is waiting for review') : L(`${S.held} trainingen wachten op controle`, `${S.held} workouts are waiting for review`)}</b><br><span class="mute sm">${L('Bekijk waarom en wat je kunt doen', 'See why and what you can do')}</span></span></button>` : ''}
  ${promo ? `<button class="card tap row" data-a="sub:ranks"><span class="ico gold">${icon('ticket')}</span><span class="gr"><h3>${L('Promotiewedstrijd', 'Promotion match')}</h3><span class="mute sm">${L(`${promo.wins} van ${promo.need} wedstrijddagen, nog ${promo.left + 1} ${promo.left ? 'dagen' : 'dag'}`, `${promo.wins} of ${promo.need} match days, ${promo.left + 1} ${promo.left ? 'days' : 'day'} left`)}</span></span>${go}</button>` : ''}
  ${fresh ? '' : week(S, plan)}
  ${fresh ? '' : level(S)}
  ${fresh ? '' : numbers(S)}
  ${mo.includes('"tab:challenges"') ? '' : `<section class="col">${head(L('Uitdaging van vandaag', "Today's challenge"), 'tab:challenges')}<div class="list">${challenge(dc, true)}</div></section>`}
  ${fresh ? `${goalCard(S, plan, rec)}${level(S)}` : goals(S)}
  <div class="list">${online() ? li('trophy', pos && pos.val ? L(`Plek ${pos.pos} op de wereldranglijst`, `Number ${pos.pos} in the world`) : L('Wereldranglijst', 'World leaderboard'), pos && !pos.val ? L('Train deze week om erop te komen', 'Train this week to get on it') : pos ? L(`Deze week, van ${num(pos.count)} ${pos.count === 1 ? 'speler' : 'spelers'}`, `This week, of ${num(pos.count)} ${pos.count === 1 ? 'player' : 'players'}`) : L('Bekijk je plek van deze week', 'See your place this week'), go, 'sub:board') : ''}
  ${plan || fresh ? '' : li('calendar-range', L('Maak een trainingsplan', 'Make a training plan'), L('Op jouw niveau en op jouw dagen', 'At your level and on your days'), go, 'sub:plan')}${coachToday(S, plan) ? '' : li(rec.id === 'ready' ? 'heart-pulse' : 'bed', T(rec.title), rec.id === 'ready' ? L('Je belasting van de laatste 14 dagen', 'Your load over the past 14 days') : L('Bekijk waarom', 'See why'), go, 'sub:recovery')}</div>
  ${f.length ? `<section class="col">${head(L('Vrienden', 'Friends'), 'sub:friends')}<div class="list">${f.map((e) => feedRow(e, false)).join('')}</div></section>` : ''}`;
}
