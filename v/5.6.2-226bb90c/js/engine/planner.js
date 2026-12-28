// Trainingsplanner. Werkt altijd onder je maximum, bouwt rustig op en plant rust en lichte weken in.
import { dayNum } from './rules.js';

export const PLANS = [
  { id: 'm25', type: 'max', from: 10, to: 25, name: ['Van 10 naar 25', 'From 10 to 25'] },
  { id: 'm50', type: 'max', from: 25, to: 50, name: ['Van 25 naar 50', 'From 25 to 50'] },
  { id: 'm100', type: 'max', from: 50, to: 100, name: ['Van 50 naar 100', 'From 50 to 100'] },
  { id: 'v500', type: 'week', to: 500, name: ['500 per week', '500 per week'] },
  { id: 'v1000', type: 'week', to: 1000, name: ['1.000 per week', '1,000 per week'] },
];
export const spreadDays = (n) => ({ 2: [1, 4], 3: [1, 3, 5], 4: [1, 2, 4, 6], 5: [1, 2, 3, 5, 6] }[n] || [1, 3, 5]);
const sum = (a) => a.reduce((x, y) => x + y, 0);

// Hersteladvies op basis van de belasting van de afgelopen dagen.
// recent: push-ups per dag, de laatste is vandaag. Geeft 'rest', 'easy', 'done' of 'ready'.
function loadOf(recent) {
  const r = recent.slice(), today = r.pop() || 0, last = r.slice(-7), avg = sum(r) / Math.max(7, r.length); let row = 0; for (let k = r.length - 1; k >= 0 && r[k] > 0; k--) row++;
  const load = sum(last) / 7, ratio = avg > 0 ? load / avg : 1, heavy = last.slice(-2).every((n) => n > Math.max(30, avg * 1.4)) && last.length > 1;
  return { row, id: heavy || (row >= 6 && load >= 30) ? 'rest' : ratio > 1.5 && load > 20 ? 'easy' : today > 0 && today >= Math.max(40, avg * 2) ? 'done' : 'ready' };
}
export const strain = (recent) => loadOf(recent).id;
export function recovery(S) {
  const { id, row } = loadOf(S.recent);
  if (id === 'rest') return { id: 'rest', row, title: ['Neem vandaag rust', 'Take a rest day'], text: ['Je hebt een paar zware dagen achter elkaar gehad. Spieren worden sterker tijdens rust, niet tijdens de training. Lekker wandelen of stretchen is genoeg.', "You've had several hard days in a row. Muscles grow while you rest, not while you train. A walk or some stretching is plenty."] };
  if (id === 'easy') return { id: 'easy', row, title: ['Doe het rustig aan', 'Take it easy'], text: ['Je doet deze week flink meer dan normaal. Blijf vandaag op ongeveer de helft van je maximum per set.', "You're doing a lot more than usual this week. Stay around half of your max per set today."] };
  if (id === 'done') return { id: 'done', row, title: ['Mooi geweest voor vandaag', "That's enough for today"], text: ['Je zit ver boven je gemiddelde. Drink wat, eet goed en laat je borst en triceps herstellen.', "You're well above your average. Drink, eat well and let your chest and triceps recover."] };
  return { id: 'ready', row, title: ['Klaar om te trainen', 'Ready to train'], text: ['Stop elke set 1 tot 3 herhalingen voordat je echt niet meer kunt. Zo word je sterker zonder jezelf op te branden.', 'End each set 1 to 3 reps before you truly fail. You get stronger that way without burning out.'] };
}

// ---- Zelfgemaakte trainingen met geleidelijke opbouw ----
// tpl: {id, name, sets: [{n, r}], over, goal, u}. De opbouw volgt uit wat je echt deed: gehaald = een beetje erbij, twee keer niet gehaald = 10% terug.
export function templateNow(tpl, workouts) {
  let sets = tpl.sets.map((x) => x.n), last = null, fails = 0, ups = 0, done = 0; const start = sum(sets), log = [{ day: null, total: start }];
  for (const w of workouts.filter((x) => x.cfg?.tpl === tpl.id && x.start >= (tpl.u || 0)).sort((a, b) => a.start - b.start)) {
    const plan = sets, total = sum(plan), ok = w.done && (w.sets || []).length >= plan.length && plan.every((n, i) => w.sets[i] >= n);
    if (ok) { done++; fails = 0;
      // Hooguit om de twee dagen omhoog, met ongeveer 2,5% van het totaal: rustig genoeg voor pezen en gewrichten.
      if (tpl.over && (last == null || dayNum(w.day) - last >= 2)) { sets = plan.slice(); for (let k = Math.max(1, Math.round(total * 0.025)); k > 0; k--) { const i = sets.indexOf(Math.min(...sets)); sets[i]++; } last = dayNum(w.day); ups++; log.push({ day: w.day, total: sum(sets) }); }
    } else if (tpl.over && w.reps < total * 0.9 && ++fails >= 2) { sets = plan.map((n) => Math.max(1, Math.round(n * 0.9))); fails = 0; last = dayNum(w.day); log.push({ day: w.day, total: sum(sets) }); }
  }
  return { list: sets, rests: tpl.sets.map((x) => x.r), total: sum(sets), start, ups, done, log };
}
export const cleanTemplate = (t) => ({ id: String(t.id).slice(0, 40), name: String(t.name || '').slice(0, 30), goal: ['power', 'volume', 'endurance', 'technique'].includes(t.goal) ? t.goal : 'volume', over: !!t.over, u: +t.u || 0, sets: (t.sets || []).slice(0, 20).map((x) => ({ n: Math.max(1, Math.min(200, x.n | 0)), r: Math.max(0, Math.min(600, x.r | 0)) })) });
export const TPL_GOALS = {
  power: { icon: 'anvil', name: ['Kracht', 'Strength'], text: ['Weinig herhalingen, lange rust', 'Few reps, long rest'], make: (m) => ({ k: 5, n: Math.max(3, Math.round(m * 0.7)), r: 150 }) },
  volume: { icon: 'mountain', name: ['Volume', 'Volume'], text: ['Veel sets op ongeveer de helft', 'Many sets at about half'], make: (m) => ({ k: 6, n: Math.max(3, Math.round(m * 0.5)), r: 75 }) },
  endurance: { icon: 'wind', name: ['Uithouding', 'Endurance'], text: ['Lichte sets, korte rust', 'Light sets, short rest'], make: (m) => ({ k: 8, n: Math.max(3, Math.round(m * 0.35)), r: 30 }) },
  technique: { icon: 'ruler', name: ['Techniek', 'Technique'], text: ['Rustig en perfect', 'Slow and perfect'], make: (m) => ({ k: 4, n: Math.max(3, Math.round(m * 0.35)), r: 90 }) },
};

// Persoonlijk startniveau na de eerste push-uptest, met een passend voorstel.
export const START_LEVELS = [
  { max: 4, name: ['Eerste stappen', 'First steps'], daily: 10, plan: null, text: ['Je begint met kleine sets. Is een hele push-up nog te zwaar? Oefen dan op je knieën of tegen een bank. Dat telt nog niet mee, maar je wordt er wel sterker van.', 'You start with small sets. Is a full push-up still too hard? Practise on your knees or against a bench. That does not count yet, but it does make you stronger.'] },
  { max: 11, name: ['Basis', 'Foundation'], daily: 20, plan: 'm25', text: ['Een goede basis. Met drie dagen per week ga je snel vooruit.', 'A good base. Three days a week will take you forward fast.'] },
  { max: 24, name: ['Sterk', 'Strong'], daily: 40, plan: 'm25', text: ['Je zit boven het gemiddelde. Nu gaat het om volume en rust.', "You're above average. Now it's about volume and rest."] },
  { max: 44, name: ['Gevorderd', 'Advanced'], daily: 60, plan: 'm50', text: ['Knap. Vanaf hier groei je vooral door slim te variëren.', 'Impressive. From here you grow mostly through smart variation.'] },
  { max: 1e9, name: ['Elite', 'Elite'], daily: 100, plan: 'm100', text: ['Dit halen maar weinig mensen. Techniek en herstel maken nu het verschil.', 'Few people get here. Technique and recovery make the difference now.'] },
];
export const startLevel = (max) => START_LEVELS.findIndex((x) => max <= x.max);
