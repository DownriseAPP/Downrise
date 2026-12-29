// De coach op een eigen scherm: het advies van vandaag, je doel voor vier weken, en waaraan hij ziet of je sterker wordt. Alles komt uit je eigen trainingen.
import { L, T, num, fmtDay } from '../../i18n.js';
import { icon } from '../icons.js';
import { recovery } from '../../engine/planner.js';
import { course, aim } from '../../engine/coach.js';
import { LEVELS } from '../../engine/athlete.js';
import { pbar } from '../parts.js';
import { store, bar, li, go, planView } from './base.js';
import { coachCard } from './next.js';
import { coachGoal, mainGoal } from './goal.js';

export const COURSE = { 1: ['trending-up', ['Je wordt sterker', "You're getting stronger"]], 0: ['equal', ['Je zit stabiel', "You're holding steady"]], '-1': ['trending-down', ['Het gaat even wat minder', "It's going a bit slower right now"]] };
const step = (c) => (c.dir > 0 ? L(`Je trainingen worden ${Math.round((c.f - 1) * 100)}% zwaarder.`, `Your workouts get ${Math.round((c.f - 1) * 100)}% harder.`) : c.dir < 0 ? L(`Je trainingen worden ${Math.round((1 - c.f) * 100)}% lichter, tot het weer beter gaat.`, `Your workouts get ${Math.round((1 - c.f) * 100)}% lighter, until it picks up again.`) : L('Je trainingen blijven even zwaar.', 'Your workouts stay the same.'));
const ROW = () => ({ set: ['zap', L('Langste sets', 'Longest sets'), L('gemiddelde van je drie beste dagen', 'average of your three best days'), (n) => num(n, 0)], vol: ['dumbbell', L('Push-ups', 'Push-ups'), L('in twee weken', 'in two weeks'), num], form: ['ruler', L('Techniekscore', 'Technique score'), L('gemiddeld', 'on average'), (n) => num(n, 0)], days: ['calendar-check', L('Trainingsdagen', 'Training days'), L('van de veertien', 'out of fourteen'), num], ch: ['swords', L('Uitdagingen', 'Challenges'), L('gehaald in twee weken', 'completed in two weeks'), num] });
function courseCard(S) {
  const c = course(S); if (!c.known) return `<section class="card row"><span class="ico">${icon('chart-line')}</span><span class="gr"><h3>${L('Word je sterker?', 'Are you getting stronger?')}</h3><span class="mute sm">${L('Dat kan ik na ongeveer vier weken trainen zeggen. Dan leg ik twee weken naast de twee ervoor.', 'I can tell after about four weeks of training. Then I put two weeks next to the two before.')}</span></span></section>`;
  const [ic, t] = COURSE[c.dir], R = ROW(); return `<section class="card col"><div class="row"><span class="ico dir d${c.dir}">${icon(ic, 26)}</span><span class="gr"><h2>${T(t)}</h2><span class="mute sm">${step(c)}</span></span></div>
  <div class="cmp"><div class="hd"><span></span><span class="mute xs">${L('eerst', 'before')}</span><span class="mute xs">${L('nu', 'now')}</span><span></span></div>${c.list.map((x) => { const [i, name, sub, f] = R[x.id]; return `<div><span class="gr"><span class="row t8"><span class="mute">${icon(i, 19)}</span><b>${name}</b></span><span class="mute xs">${sub}</span></span><span class="num mute">${f(x.was)}</span><b class="num">${f(x.now)}</b><span class="dir d${x.v}" role="img" aria-label="${x.v > 0 ? L('beter', 'better') : x.v < 0 ? L('minder', 'less') : L('gelijk', 'same')}">${icon(COURSE[x.v][0], 20)}</span></div>`; }).join('')}</div><p class="mute sm">${L('De laatste twee weken naast de twee weken ervoor. Je langste sets tellen dubbel.', 'The last two weeks next to the two before. Your longest sets count double.')}</p></section>`;
}
// Je doel voor vier weken. Het staat vast vanaf het begin van het blok.
function aimCard(S) {
  const a = aim(S); if (!a) return ''; const p = a.done ? 1 : Math.max(0.03, Math.min(1, a.cur / a.n));
  const why = a.fresh ? L('Een eerste doel, uit je eerste trainingen. Over vier weken maak ik een nieuw.', 'A first goal, from your first workouts. I make a new one in four weeks.') : a.often >= 3 ? L(`Je langste sets zaten rond de ${a.base}. Met jouw ${num(a.often, 0)} trainingen per week is dit haalbaar.`, `Your longest sets were around ${a.base}. With your ${num(a.often, 0)} workouts a week this is within reach.`) : L(`Je langste sets zaten rond de ${a.base}. Je traint nog niet zo vaak, dus de stap is klein.`, `Your longest sets were around ${a.base}. You don't train that often yet, so the step is small.`);
  return `<section class="card col"><div class="row"><span class="ico ${a.done ? 'done' : ''}">${icon(a.done ? 'check' : 'target', 24)}</span><span class="gr"><span class="mute sm">${L('Jouw doel, tot', 'Your goal, until')} ${fmtDay(a.until, { day: 'numeric', month: 'long' })}</span><h2>${L(`${num(a.n)} op rij`, `${num(a.n)} in a row`)}</h2></span><b class="num" style="font-size:28px;color:${a.done ? 'var(--ga)' : 'inherit'}">${num(a.cur)}</b></div>${pbar(p)}<p class="mute">${a.done ? L('Gehaald. Vanaf het volgende blok ligt de lat weer iets hoger.', 'Done. From the next block the bar goes up a little again.') : why}</p></section>`;
}
export const coachSubs = {
  recovery() {
    const S = store.S, r = recovery(S), l = S.recent.slice(-14), max = Math.max(10, ...l), avg = S.avg14, A = S.fit;
    return `${bar('Coach')}${coachCard(S, planView(), true) || `<section class="card col"><h2>${T(r.title)}</h2><p>${T(r.text)}</p></section>`}
    ${S.sessions ? `${mainGoal() ? '' : aimCard(S)}${coachGoal()}${courseCard(S)}` : ''}
    ${l.some((n) => n) ? `<section class="card col"><div class="row sp"><h2>${L('Belasting', 'Load')}</h2><span class="mute sm">${L('laatste 14 dagen', 'last 14 days')}</span></div><div class="ld">${l.map((n) => `<i style="height:${Math.max(3, (n / max) * 100)}%;background:${n > avg * 1.4 && n > 20 ? 'var(--amber)' : n ? 'var(--ga)' : 'var(--c3)'}"></i>`).join('')}</div><p class="mute sm">${L('Oranje dagen liggen ruim boven je gemiddelde. Twee daarvan op rij is een goed moment voor rust.', 'Orange days are well above your average. Two of those in a row is a good moment to rest.')}</p></section>` : ''}
    ${A?.known ? `<div class="list">${li('gauge', L('Jouw niveau', 'Your level'), L(`${T(LEVELS[A.level])}. Normaal ongeveer ${Math.round(A.typ)} op een dag en ${Math.round(A.week)} per week`, `${T(LEVELS[A.level])}. Normally about ${Math.round(A.typ)} a day and ${Math.round(A.week)} a week`), go, 'chfit')}</div>` : ''}
    <section class="col"><h2>${L('Herstellen', 'Recovering')}</h2><div class="list">${li('moon', L('Slaap en eten', 'Sleep and food'), L('Daar herstel je van. Spieren groeien niet tijdens de training.', "That's how you recover. Muscles don't grow while you train."))}${li('wind', L('Beweeg licht door', 'Keep moving lightly'), L('Wandelen of rekken op een rustdag helpt', 'Walking or stretching on a rest day helps'))}${li('shield-alert', L('Pijn is geen spierpijn', 'Pain is not soreness'), L('Stekende pijn in pols, elleboog of schouder? Stop en laat het nakijken als het blijft.', 'Sharp pain in your wrist, elbow or shoulder? Stop, and have it checked if it stays.'))}</div></section>
    <button class="btn" data-a="sub:goals">${L('Vaste rustdagen kiezen', 'Pick fixed rest days')}</button><p class="mute sm">${L('Dit is trainingsadvies uit je eigen cijfers, geen medisch advies.', 'This is training advice from your own numbers, not medical advice.')}</p>`;
  },
};
