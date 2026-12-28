// Je eigen doelen, van een week tot negentig dagen. Bij een lang doel zie je de lijn waarlangs je groeit, en doet de coach een voorstel dat past bij wat je nu kunt.
import { L, T, num, esc, fmtDay } from '../../i18n.js';
import { icon } from '../icons.js';
import { TARGETS, LENGTHS, LONG, OF, cleanTarget, targetState, trace, wanted, propose, tooMuch, isLong, lenOf } from '../../engine/targets.js';
import { addDays, dayNum } from '../../engine/rules.js';
import { track } from '../charts.js';
import { $, pbar, sheet, closeSheet, stepper, bindSteppers, toast } from '../parts.js';
import { store, today, bar, go, days, emptyBox } from './base.js';
import { newId, saveProfile } from '../../data/store.js';

const mine = () => store.profile.targets || [], show = (k, v) => num(v, k === 'score' ? 1 : 0), name = (t) => `${num(t.n)} ${T(TARGETS[t.kind].unit)}`;
const goalStates = () => mine().map((t) => targetState(t, store.S)).sort((a, b) => !!a.done - !!b.done || a.failed - b.failed || (a.until < b.until ? -1 : 1));
// Je belangrijkste lange doel: het eerste dat nog loopt. Daar houdt de coach rekening mee.
export const mainGoal = () => goalStates().find((t) => isLong(t) && !t.done && !t.failed) || null;
const status = (t) => (t.done ? ['circle-check-big', L(`Gehaald op ${fmtDay(t.done, { day: 'numeric', month: 'long' })}`, `Reached on ${fmtDay(t.done, { day: 'numeric', month: 'long' })}`), 'g'] : t.failed ? ['x', L('Niet gehaald', 'Missed'), 'mute'] : t.ahead ? ['trending-up', L('Je loopt voor', "You're ahead"), 'g'] : t.onTrack ? ['check', L('Op schema', 'On track'), 'g'] : ['hourglass', L('Iets achter', 'A bit behind'), 'amber']);
// Wat helpt nu? Alleen iets dat uit de cijfers volgt.
function tip(t) {
  if (t.done || t.failed) return ''; const left = L(`nog ${days(t.left)}`, `${days(t.left)} left`), more = Math.max(1, Math.ceil(t.n - t.cur));
  if (t.kind === 'total' || t.kind === 'days') { if (t.kind === 'days') return t.need > 1 ? L('Dit is niet meer te halen. Kies gerust een nieuw doel.', "This can't be reached any more. Feel free to pick a new goal.") : L(`Nog ${more} keer trainen, ${left}.`, `${more} more ${more === 1 ? 'workout day' : 'workout days'}, ${left}.`); return L(`Nog ${num(more)}. Dat is ongeveer ${num(t.need)} per dag.`, `${num(more)} to go. That's about ${num(t.need)} a day.`); }
  if (t.kind === 'set') return t.onTrack ? L(`Nog ${more} erbij, ${left}. Twee zware trainingen per week helpen het meest.`, `${more} more, ${left}. Two heavy workouts a week help the most.`) : L(`Nog ${more} erbij, ${left}. Een record groeit in sprongen: neem rust en doe daarna een recordpoging.`, `${more} more, ${left}. A record grows in leaps: rest first, then go for a record.`);
  if (t.kind === 'week') return L(`Nog ${more} meer in een week, ${left}. Een extra training werkt beter dan langere.`, `${more} more in a week, ${left}. One extra workout works better than longer ones.`);
  return t.trained < OF ? L(`Na ${OF} trainingsdagen weet ik je gemiddelde.`, `After ${OF} training days I know your average.`) : L(`Nog ${more} ${more === 1 ? 'punt' : 'punten'}, ${left}. Minder push-ups, wel dieper en rustiger.`, `${more} more ${more === 1 ? 'point' : 'points'}, ${left}. Fewer push-ups, but deeper and slower.`);
}
function graph(t) {
  const len = lenOf(t), at = (d) => Math.max(0, Math.min(1, (dayNum(d) - dayNum(t.from)) / Math.max(1, len - 1))), b = ['total', 'days'].includes(t.kind) ? 0 : t.base || 0, l = trace(t, store.S), stop = t.done || (t.until < today() ? t.until : today()), real = [[0, l[0]?.[0] === t.from ? l[0][1] : b, `${fmtDay(t.from)}: ${show(t.kind, b)}`], ...l.filter(([d]) => d > t.from && d <= stop).map(([d, v]) => [at(d), v, `${fmtDay(d)}: ${show(t.kind, v)}`])]; if (real.at(-1)[0] < at(stop)) real.push([at(stop), real.at(-1)[1], '']);
  return track({ real, path: [[0, b], [1, t.n]], goal: t.n, from: fmtDay(t.from), until: fmtDay(t.until), now: L('nu', 'now'), done: !!t.done, name: L(`Van ${show(t.kind, b)} naar ${num(t.n)}`, `From ${show(t.kind, b)} to ${num(t.n)}`), fmt: (v) => show(t.kind, v) });
}
// Eén kaart voor in een lijst. Tikken opent de grafiek.
function goalCard(t) {
  const [ic, s, c] = status(t), K = TARGETS[t.kind];
  return `<button class="card col tap goalc" data-a="open:goal:${esc(t.id)}"><span class="row"><span class="ico ${t.done ? 'done' : t.failed ? 'off' : ''}">${icon(t.done ? 'check' : t.failed ? 'x' : K.icon)}</span><span class="gr"><h3>${name(t)}</h3><span class="mute sm">${t.done || t.failed ? s : L(`Tot en met ${fmtDay(t.until, { day: 'numeric', month: 'long' })}`, `Until ${fmtDay(t.until, { day: 'numeric', month: 'long' })}`)}</span></span>${go}</span>${pbar(t.done ? 1 : t.p)}<span class="row sp sm"><span class="mute">${show(t.kind, t.cur)} ${L('van', 'of')} ${num(t.n)}</span>${t.done || t.failed ? '' : `<span class="b ${c}" ${c === 'amber' ? 'style="color:var(--amber)"' : ''}>${s}</span>`}</span></button>`;
}
export const ownGoals = () => { const l = goalStates(); return `${l.length ? `<div class="col">${l.map(goalCard).join('')}</div>` : emptyBox('goal', L('Stel je eigen doel', 'Set your own goal'), L('Bijvoorbeeld 30 op rij binnen 60 dagen. De coach stelt iets voor dat bij je past.', 'For example 30 in a row within 60 days. The coach suggests something that fits you.'))}<button class="btn p" data-a="newtarget">${icon('plus')}${L('Nieuw doel', 'New goal')}</button><p class="mute sm">${L('Eigen doelen geven geen XP, want je kiest ze zelf. De push-ups die je ervoor doet tellen gewoon mee.', 'Your own goals give no XP, because you pick them yourself. The push-ups you do for them count as usual.')}</p>`; };
// Op het scherm van de coach: je lange doel met de lijn, of de vraag of je er een wilt.
export function coachGoal() {
  const t = mainGoal(); if (!t) return `<button class="card tap row" data-a="newtarget:30"><span class="ico">${icon('flag')}</span><span class="gr"><h3>${L('Een doel voor 30, 60 of 90 dagen', 'A goal for 30, 60 or 90 days')}</h3><span class="mute sm">${L('Ik doe een voorstel uit je eigen trainingen', "I'll suggest one from your own workouts")}</span></span>${go}</button>`;
  const [ic, s, c] = status(t); return `<button class="card col tap goalc" data-a="open:goal:${esc(t.id)}"><span class="row"><span class="ico">${icon(TARGETS[t.kind].icon, 24)}</span><span class="gr"><span class="mute sm">${L(`Jouw doel in ${lenOf(t)} dagen`, `Your goal in ${lenOf(t)} days`)}</span><h2>${name(t)}</h2></span>${go}</span>${graph(t)}<span class="row sp sm"><span class="row t8 b ${c}" ${c === 'amber' ? 'style="color:var(--amber)"' : ''}>${icon(ic, 18)}${s}</span><span class="mute">${L(`nog ${days(t.left)}`, `${days(t.left)} left`)}</span></span></button>`;
}
// Een nieuw doel: hoe lang, wat, en hoeveel. Vanaf dertig dagen staat erbij waarom het voorstel zo is.
export function newGoal(first = 30) {
  if (mine().length >= 12) return toast(L('Je hebt al 12 doelen. Verwijder er eerst een.', 'You already have 12 goals. Delete one first.'));
  let len = LENGTHS.includes(+first) ? +first : 30, kind = 'set', q = null; const S = store.S;
  sheet(`<h2>${L('Nieuw doel', 'New goal')}</h2><div class="chips slide" role="group" aria-label="${L('Hoe lang', 'How long')}">${LENGTHS.map((d) => `<button class="chip" data-len="${d}">${d} ${L('dagen', 'days')}</button>`).join('')}</div><div class="pick" data-kinds></div><div class="card col" style="background:var(--c2)" data-st></div><button class="btn p" data-s>${L('Doel starten', 'Start goal')}</button>`, (e) => {
    const note = () => { const n = +$('#tn', e).textContent.replace(/\D/g, ''), x = tooMuch(q, n); $('[data-why]', e).textContent = x === 'hard' ? L(`Dit is flink zwaarder dan ik zou kiezen. Bouw rustig op, anders ligt een blessure op de loer. Mijn voorstel was ${num(q.n)}.`, `This is a lot harder than I would pick. Build up slowly, or you risk an injury. My suggestion was ${num(q.n)}.`) : x === 'easy' && q.base ? L(`Dit kun je nu al: je zit op ${num(q.base)}.`, `You can already do this: you're at ${num(q.base)}.`) : T(q.why); };
    const paint = () => {
      if (len < LONG && TARGETS[kind].long) kind = 'set'; q = propose(S, kind, len); e.querySelectorAll('[data-len]').forEach((b) => b.setAttribute('aria-pressed', +b.dataset.len === len));
      $('[data-kinds]', e).innerHTML = Object.entries(TARGETS).filter(([, t]) => len >= LONG || !t.long).sort(([a], [b]) => ['set', 'week', 'score', 'days', 'total'].indexOf(a) - ['set', 'week', 'score', 'days', 'total'].indexOf(b)).map(([k, t]) => `<button data-k="${k}" aria-pressed="${k === kind}"><span class="ico">${icon(t.icon)}</span><span class="gr"><h3>${T(t.name)}</h3></span><span class="mute sm nw">${num(propose(S, k, len).n)}</span></button>`).join('');
      const t = TARGETS[kind], unit = T(t.unit); $('[data-st]', e).innerHTML = `<div class="row sp"><h3>${unit[0].toUpperCase() + unit.slice(1)}</h3>${stepper('tn', q.n, t.min, kind === 'days' ? len : t.max, kind === 'total' && len < LONG ? 10 : t.step)}</div><p class="mute sm" data-why aria-live="polite"></p>`; bindSteppers($('[data-st]', e), note); note();
    }; paint();
    e.addEventListener('click', (x) => { const k = x.target.closest('[data-k]'), d = x.target.closest('[data-len]'); if (k) kind = k.dataset.k; if (d) len = +d.dataset.len; if (k || d) paint(); if (x.target.closest('[data-s]')) { const n = +$('#tn', e).textContent.replace(/\D/g, ''); closeSheet(); saveProfile({ targets: [...mine(), cleanTarget({ id: newId(), kind, n, from: S.today, until: addDays(S.today, len - 1), ...(len >= LONG && { base: q.base }) })] }); toast(L('Doel gestart. Succes!', 'Goal started. Good luck!')); document.dispatchEvent(new Event('telling')); } });
  });
}
export const goalSubs = {
  goal(id) {
    const t = goalStates().find((x) => x.id === id); if (!t) return bar(L('Doel', 'Goal')); const [ic, s, c] = status(t), l = trace(t, store.S), q = wanted(t, today()), sum = ['total', 'days'].includes(t.kind);
    return `${bar(name(t))}<section class="card col"><div class="row sp"><span class="row t8 b ${c}" ${c === 'amber' ? 'style="color:var(--amber)"' : ''}>${icon(ic, 20)}${s}</span><span class="mute sm">${t.done || t.failed ? L(`${lenOf(t)} dagen`, `${lenOf(t)} days`) : L(`nog ${days(t.left)}`, `${days(t.left)} left`)}</span></div><div class="row wrap" style="align-items:flex-end;gap:6px 14px"><b class="big num" style="font-size:72px">${show(t.kind, t.cur)}</b><span style="padding-bottom:5px"><h3 class="nw">${L('van', 'of')} ${num(t.n)}</h3><span class="mute sm">${T(TARGETS[t.kind].unit)}</span></span></div>${graph(t)}
      <div class="row wrap sm mute" style="gap:16px"><span class="row t8"><i class="lgn on"></i>${L('Jij', 'You')}</span><span class="row t8"><i class="lgn"></i>${L('Op schema', 'On track')}</span></div></section>
    ${tip(t) ? `<p>${tip(t)}</p>` : ''}${t.done || t.failed ? '' : `<section class="sheetn three"><div class="stat"><b>${sum || t.base == null ? 0 : show(t.kind, t.base)}</b><span>${L('begin', 'start')}</span></div><div class="stat"><b>${show(t.kind, Math.floor(Math.min(q, t.n)))}</b><span>${L('schema vandaag', 'plan today')}</span></div><div class="stat"><b>${num(l.length)}</b><span>${L('trainingsdagen', 'training days')}</span></div></section>`}
    ${t.kind === 'score' ? `<p class="mute sm">${L(`Je cijfer is het gemiddelde van je laatste ${OF} trainingsdagen. Zo telt één goede training niet te zwaar.`, `Your score is the average of your last ${OF} training days. That way one good workout doesn't count too much.`)}</p>` : ''}
    ${t.done || t.failed ? `<button class="btn p" data-a="newtarget:${lenOf(t)}">${icon('plus')}${L('Volgend doel', 'Next goal')}</button>` : t.kind === 'set' ? `<button class="btn" data-a="mode:record">${icon('trophy')}${L('Recordpoging', 'Go for a record')}</button>` : ''}<button class="btn o d" data-a="deltarget:${esc(t.id)}">${icon('trash-2')}${L('Doel verwijderen', 'Delete goal')}</button>`;
  },
};
