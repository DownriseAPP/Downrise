// Verbrande kcal: een schatting uit gemeten tijd en je gewicht. Geen XP, geen doel en geen ranglijst, alleen ter informatie.
// Rekenwaarden uit het 2024 Adult Compendium of Physical Activities: push-ups met volle inzet 7,5 (code 02020), stil in plank of tussendoor 2,8 (code 02024).
// 1 MET is 1 kcal per kilo per uur.
const PUSH = 7.5, HOLD = 2.8;
export const KG = { min: 30, max: 250 };
export const validKg = (n) => Number.isFinite(n) && n >= KG.min && n <= KG.max;
// Welk gewicht gold op die dag? Zo verandert een oude training niet als je later een nieuw gewicht invult.
export function kgOn(log, day) { let kg = null; for (const x of log || []) { if (kg == null || x.day <= day) kg = x.kg; } return kg; }
// secs: actieve tijd. rows: alle pogingen met hun gemeten duur, ook de afgekeurde, want die kosten net zo goed kracht.
export function burn(kg, secs, rows, reps = 0) {
  if (!validKg(kg)) return null; const push = rows?.length ? rows.reduce((a, r) => a + r[1], 0) / 100 : reps * 2, total = Math.max(secs || 0, push);
  return (kg * (PUSH * push + HOLD * (total - push))) / 3600;
}
export const burned = (w, log) => burn(kgOn(log, w.day), w.secs, w.r, w.reps);
// Een nieuw gewicht op dezelfde dag vervangt het vorige.
export const addKg = (log, day, kg) => [...(log || []).filter((x) => x.day < day), { day, kg: Math.round(kg * 10) / 10 }].slice(-60);
// Hoe zeker is dat getal? Niet erg: onderzoek geeft voor push-ups uiteenlopende waarden, en ieder lichaam verschilt. Daarom tonen we bij een training een kwart eronder tot een kwart erboven.
export const kcalRange = (n) => [Math.floor(n * 0.75), Math.max(1, Math.ceil(n * 1.25))];
// Eenheden: bewaren doen we altijd in kilo, tonen in wat je kiest.
const LB = 2.2046226;
export const toUnit = (kg, u) => (u === 'lb' ? Math.round(kg * LB * 10) / 10 : kg);
export const fromUnit = (n, u) => (u === 'lb' ? n / LB : n);
