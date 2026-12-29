// Na het aanmelden: eerste test, startniveau en een voorstel op maat.
import { L, T, num } from '../../i18n.js';
import { icon } from '../icons.js';
import { START_LEVELS, startLevel, PLANS } from '../../engine/planner.js';
import { setupArt, figure } from '../art.js';
import { stepper } from '../parts.js';
import { store, li, bar } from './base.js';

export const AIMS = {
  max: ['trending-up', ['Meer op rij', 'More in a row'], ['Stap voor stap naar een hoger maximum', 'Step by step to a higher max']],
  volume: ['biceps-flexed', ['Sterker en voller', 'Stronger and fuller'], ['Meer push-ups per week, met genoeg rust', 'More push-ups a week, with enough rest']],
  habit: ['calendar-check', ['Een vaste gewoonte', 'A steady habit'], ['Klein beginnen en elke dag volhouden', 'Start small and keep it up every day']],
  compete: ['trophy', ['Meedoen en winnen', 'Compete and win'], ['Ranks, seizoenen en uitdagingen', 'Ranks, seasons and challenges']],
};
// Voorstel: dagdoel en plan, op basis van de test en je doel.
function proposal(max, aim) {
  const i = startLevel(max), l = START_LEVELS[i], daily = aim === 'habit' ? Math.max(5, Math.round(l.daily / 2 / 5) * 5) : l.daily, plan = aim === 'habit' || aim === 'compete' ? null : aim === 'volume' ? (l.daily >= 60 ? 'v1000' : max >= 12 ? 'v500' : l.plan) : l.plan;
  return { i, level: l, daily, plan: plan && !(plan === 'm50' && max >= 50) && !(plan === 'm25' && max >= 25) ? plan : null };
}
// De beweging in stukken: stand van de figuur, en welke regel er dan toe doet. Eén push-up duurt vier tellen.
export const techCue = (t) => { const k = t % 5; return k < 1.4 ? [1, k < 0.7 ? 0 : 1] : k < 2.8 ? [1 - ease((k - 1.4) / 1.4) * 0.98, 2] : k < 3.1 ? [0.02, 2] : k < 4.3 ? [0.02 + ease((k - 3.1) / 1.2) * 0.98, 3] : [1, 3]; };
const ease = (x) => 0.5 - 0.5 * Math.cos(Math.PI * Math.min(1, x));
const dots = (n) => `<div class="steps" role="img" aria-label="${n} ${L('van', 'of')} 3">${[1, 2, 3].map((i) => `<i class="${i <= n ? 'on' : ''}"></i>`).join('')}</div>`;
// Je eerste training, met begeleiding: neerzetten, techniek, en dan een klein aantal. Of je goed in beeld ligt controleert de camera zelf voor het aftellen.
const GUIDE = [
  () => `${bar(L('Je telefoon neerzetten', 'Placing your phone'))}${dots(1)}${setupArt('side')}<div class="list">${li('smartphone', L('Op de vloer, tegen iets stevigs', 'On the floor, against something solid'), L('Ongeveer twee meter naast je, ter hoogte van je borst', 'About two metres beside you, level with your chest'))}${li('sun', L('Met licht op je lichaam', 'With light on your body'), L('Liever geen fel raam achter je', 'Preferably no bright window behind you'))}${li('maximize-2', L('Met ruimte om je heen', 'With room around you'), L('Van je hoofd tot je voeten in beeld', 'In view from head to feet'))}</div><button class="btn p xl" data-a="guide:1">${L('Hij staat goed', 'It is in place')}</button>`,
  () => `${bar(L('Zo doe je een push-up', 'How to do a push-up'))}${dots(2)}<section class="hero">${figure(1, { id: 'gf', floor: true, fill: 0 })}</section><div class="cues">${[['hand', L('Handen onder je schouders', 'Hands under your shoulders')], ['ruler', L('Maak van hoofd tot hielen één lijn', 'Make one line from head to heels')], ['arrow-down-to-line', L('Zak tot je ellebogen 90 graden zijn', 'Lower until your elbows are at 90 degrees')], ['arrow-up-to-line', L('Druk op tot je armen gestrekt zijn', 'Push up until your arms are straight')]].map(([i, t]) => `<div><span class="ico">${icon(i)}</span><h3 class="gr">${t}</h3></div>`).join('')}</div><p class="mute sm">${L('Op je knieën telt niet. Lukt een hele push-up nog niet, dan is één al een goed begin.', 'On your knees does not count. If a full push-up is still hard, one is already a good start.')}</p><button class="btn p xl" data-a="guide:2">${L('Begrepen', 'Got it')}</button>`,
  () => `${bar(L('Een kleine eerste set', 'A small first set'))}${dots(3)}<h1>${L('Hoeveel wil je er doen?', 'How many do you want to do?')}</h1><div class="pick">${[[3, L('Rustig beginnen', 'Start gently')], [5, L('Goed voor de meeste mensen', 'Good for most people')], [10, L('Je doet het vaker', 'You have done this before')]].map(([n, t]) => `<button data-a="guidego:${n}"><span class="ico"><b class="num" style="font-size:21px">${n}</b></span><span class="gr"><h3>${n} push-ups</h3><span class="mute sm">${t}</span></span>${icon('play', 20)}</button>`).join('')}</div><div class="list">${li('scan-line', L('Ik kijk eerst of je goed in beeld ligt', 'First I check that you are in view'), L('Daarna tel ik af, en bij je aantal stopt het vanzelf', 'Then I count down, and it stops by itself at your number'))}${li('heart-pulse', L('Stop altijd bij pijn', 'Always stop if it hurts'), L('Eerder ophouden mag, alles wat telde blijft staan', 'You may stop early, everything that counted stays'))}</div><button class="btn o" data-a="open:first">${L('Liever meteen mijn maximum testen', 'I would rather test my max right away')}</button>`,
];
export const startSubs = {
  guide: (n) => (GUIDE[+n] || GUIDE[0])(),
  first() {
    return `<div class="steps"><i class="on"></i><i class="on"></i><i class="on"></i></div><h1>${L('Wat is je startniveau?', 'What is your starting level?')}</h1><p>${L('Doe één set push-ups, zoveel als je netjes kunt. De camera leert meteen jouw lichaam kennen, en ik maak er een voorstel van.', 'Do one set of push-ups, as many as you can with good form. The camera gets to know your body right away, and I turn it into a suggestion.')}</p>${setupArt('side')}
    <div class="list">${li('smartphone', L('Zet je telefoon naast je', 'Put your phone beside you'), L('Op de vloer, 2 meter weg, op borsthoogte', 'On the floor, 2 metres away, level with your chest'))}${li('scan-line', L('Kalibreren gaat vanzelf', 'Calibration happens by itself'), L('Twee tellen stilliggen en twee rustige push-ups', 'Hold still for two seconds and do two slow push-ups'))}${li('hand', L('Stop op tijd', 'Stop in time'), L('Zakt je rug in of doet er iets pijn, dan ben je klaar', 'If your back sags or something hurts, you are done'))}</div>
    <button class="btn p xl" data-a="firsttest">${icon('camera', 24)}${L('Start de test', 'Start the test')}</button><button class="btn" data-a="firstguess">${L('Ik weet mijn maximum al', 'I already know my max')}</button><button class="btn o" data-a="firstskip">${L('Later doen', 'Do this later')}</button>`;
  },
  startlevel(arg) {
    const max = Math.max(0, +arg || 0), p = proposal(max, store.profile.aim), d = PLANS.find((x) => x.id === p.plan);
    return `<section class="c col" style="justify-items:center;padding-top:4vh"><span class="mute">${L('Jouw startniveau', 'Your starting level')}</span><h1 style="font-size:44px">${T(p.level.name)}</h1><div class="steps" style="width:240px">${START_LEVELS.map((_, i) => `<i class="${i <= p.i ? 'on' : ''}" style="height:9px"></i>`).join('')}</div><p class="mute">${L(`${num(max)} op rij. ${T(p.level.text)}`, `${num(max)} in a row. ${T(p.level.text)}`)}</p></section>
    <section class="card col"><h2>${L('Mijn voorstel', 'My suggestion')}</h2><div class="row sp"><div class="gr"><h3>${L('Dagdoel', 'Daily goal')}</h3><span class="mute sm">${L('Verdeel het gerust over de dag', 'Feel free to spread it over the day')}</span></div>${stepper('sg', p.daily, 5, 500, 5)}</div>${d ? `<div class="row" style="padding-top:12px;border-top:1px solid var(--line)"><span class="ico">${icon('calendar-range')}</span><div class="gr"><h3>${L('Plan', 'Plan')}: ${T(d.name)}</h3><span class="mute sm">${L('Drie dagen per week, met rustdagen', 'Three days a week, with rest days')}</span></div><button class="sw" role="switch" aria-checked="true" aria-label="${L('Plan volgen', 'Follow plan')}" data-plan="${d.id}"></button></div>` : ''}</section>
    <button class="btn p xl" data-a="startdone:${max}">${L('Zo wil ik het', 'Looks good')}</button><p class="mute sm c">${L('Je kunt alles later aanpassen.', 'You can change everything later.')}</p>`;
  },
};
