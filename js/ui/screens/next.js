// Wat er hierna komt: je volgende training en de doelen waar je het dichtst bij zit. Gebruikt op Home en in de uitslag.
import { L, T, num, esc } from '../../i18n.js';
import { icon } from '../icons.js';
import { KINDS } from '../../engine/plan.js';
import { TARGETS, targetState } from '../../engine/targets.js';
import { achBadge } from '../art.js';
import { pbar } from '../parts.js';
import { store, today, go, head, reachable } from './base.js';
import { setsText, nextLine } from './plan.js';
import { coachToday } from '../../engine/coach.js';
import { mainGoal } from './goal.js';

export function goals(S, max = 3) {
  const own = (store.profile.targets || []).map((t) => targetState(t, S)).filter((t) => !t.done && !t.failed).map((t) => ({ p: t.p, row: goalRow(TARGETS[t.kind].icon, `${num(t.n)} ${T(TARGETS[t.kind].unit)}`, t.cur, t.n, `open:goal:${esc(t.id)}`, L('Eigen doel', 'Your goal')) })), ach = S.nextAch.filter((x) => x.pct > 0 && reachable(x.a) && !['level', 'rankBest'].includes(x.a.metric)).slice(0, 3).map((x) => ({ p: x.pct, row: goalRow(null, esc(x.a.name), x.cur, x.a.n, `ach:${x.a.id}`, T(x.a.desc), achBadge(x.a, false, 48, x.pct)) }));
  const l = [...own.sort((a, b) => b.p - a.p).slice(0, 2), ...ach].sort((a, b) => b.p - a.p).slice(0, max); return l.length ? `<section class="col">${head(L('Bijna binnen', 'Almost there'), 'sub:achievements', 'Achievements')}<div class="list">${l.map((x) => x.row).join('')}</div></section>` : '';
}
const goalRow = (ic, t, cur, n, act, sub, art = '') => `<button class="li tap" data-a="${act}">${art || `<span class="ico">${icon(ic)}</span>`}<span class="gr col" style="gap:7px"><span class="row sp"><h3 class="cut">${t}</h3><span class="xs mute nw">${num(cur, 1)} / ${num(n)}</span></span>${pbar(cur / n, 'thin')}<span class="mute xs">${sub}</span></span></button>`;
// Eén regel met wat er hierna op het programma staat. Zonder plan: een voorstel dat bij je past.
export function upNext(S, plan, rec) {
  const row = (ic, k, t, d, act, cls = '') => `<button class="card tap row" data-a="${act}"><span class="ico ${cls}">${icon(ic)}</span><span class="gr"><span class="mute xs">${k}</span><h3>${t}</h3><span class="mute sm">${d}</span></span>${go}</button>`;
  if (plan && !plan.reached && plan.next) { const s = plan.next, K = KINDS[s.kind]; if (s.date === today()) return ''; return row(K.icon, L('Volgende training', 'Next workout'), nextLine(s), s.kind === 'test' ? L('Kijken hoe ver je bent', 'See how far you have come') : `${setsText(s.sets)}, ${s.total} push-ups`, 'sub:plan', s.kind === 'test' ? 'gold' : ''); }
  if (plan?.reached) return row('trophy', L('Plan gehaald', 'Plan completed'), T(plan.def.name), L('Kies je volgende doel', 'Pick your next goal'), 'sub:plan', 'gold');
  return row('calendar-range', L('Volgende training', 'Next workout'), L('Maak een trainingsplan', 'Make a training plan'), L('Op jouw niveau en op jouw dagen', 'At your level and on your days'), 'sub:plan');
}

// De coach: wat vandaag slim is, waarom, en een training die je meteen kunt starten. Op een rustdag staat er geen grote knop; dan is niets doen het advies.
// here: op het scherm van de coach zelf; dan leidt de kop nergens heen.
export function coachCard(S, plan, here = false) {
  const c = coachToday(S, plan, mainGoal()); if (!c) return ''; const calm = c.id === 'rest' || c.id === 'done', test = c.act && !c.sets;
  const label = c.id === 'record' ? L(`Start, op naar ${num(c.goal)}`, `Start, going for ${num(c.goal)}`) : test ? L('Start je test', 'Start your test') : c.total ? L(`Start, ${num(c.total)} push-ups`, `Start, ${num(c.total)} push-ups`) : L('Start training', 'Start workout');
  return `<section class="card col coach c-${c.id}">${here ? `<div class="row"><span class="ico">${icon(c.icon, 24)}</span><span class="gr"><span class="mute sm">${L('Vandaag', 'Today')}</span><h2>${T(c.title)}</h2></span></div>` : `<button class="row" data-a="sub:recovery" aria-label="${L('Coach', 'Coach')}: ${esc(T(c.title))}. ${L('Bekijk waarom', 'See why')}"><span class="ico">${icon(c.icon, 24)}</span><span class="gr"><span class="mute sm">Coach${c.course?.dir ? `<span class="dir d${c.course.dir}">${icon(c.course.dir > 0 ? 'trending-up' : 'trending-down', 17)}${c.course.dir > 0 ? L('je wordt sterker', 'getting stronger') : L('iets lichter nu', 'a bit lighter now')}</span>` : ''}</span><h2>${T(c.title)}</h2></span>${go}</button>`}<p>${T(c.text)}</p>
  ${c.sets && !calm ? `<div class="sets" aria-label="${L(`${c.sets.length} sets, met ${c.rest} seconden rust`, `${c.sets.length} sets, with ${c.rest} seconds of rest`)}">${c.sets.map((n) => `<b class="num">${n}</b>`).join('')}</div>` : ''}
  ${calm ? `<div class="grid2">${c.id === 'rest' && c.start ? `<button class="btn" data-a="coach">${L('Toch licht trainen', 'Train lightly anyway')}</button>` : ''}<button class="btn" data-a="tab:train">${c.id === 'done' ? L('Toch nog trainen', 'Train some more') : L('Zelf kiezen', 'Pick my own')}</button></div>` : `<button class="btn p xl" data-a="coach">${icon(c.id === 'record' || test ? 'trophy' : 'play', 24)}<span>${label}${c.sets ? `<small class="lo">${setsText(c.sets)}</small>` : ''}</span></button><button class="alt" data-a="tab:train">${L('Zelf een training kiezen', 'Pick my own workout')}</button>`}</section>`;
}
