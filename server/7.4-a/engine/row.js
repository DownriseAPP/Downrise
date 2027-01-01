// Achter elkaar: wanneer hoort een push-up nog bij dezelfde reeks? Doe je GAP ms niets, dan begint een nieuwe. We kijken naar push-ups, niet naar stilliggen: tijdens een pauze beweegt iedereen, en tot 7.4.2 liep de reeks dan gewoon door.
// Van de 1.638 keer dat er in een echte training een push-up op een andere volgde, zat er 90% van de keren hooguit 5 seconden tussen. Zes seconden is ook vanaf wanneer je na een training "rust" ziet staan.
export const GAP = 6000;
// Een poging die niet telde houdt je reeks wel bezig, want je was aan het drukken. Op je knieën, nog aan het klaarleggen, of alleen een wiebel (nog geen half stuk gezakt) niet.
export const isTry = (r) => r.ok || !(r.reason === 'knees' || r.reason === 'start' || (r.reason === 'depth' && (r.how | 0) < 50));
// Bij interval bepaalt het tempo hoeveel er tussen twee push-ups zit. Dan mag het anderhalf keer zo lang duren.
export const gapFor = (pace) => (pace ? Math.max(GAP, 90000 / pace) : GAP);

// Tot dit moment (1 januari 2027, 20:30) liep een reeks door als je tijdens je pauze bewoog. Records van daarvoor rekenen we eerlijk na uit de tijden van elke push-up. De XP en punten van toen houd je. Een badge voor een record dat niet klopte gaat eraf, zie compute.js.
export const FAIR_AT = Date.UTC(2027, 0, 1, 19, 30), FAIR_DAY = '2027-01-02';
const memo = new WeakMap(), SLACK = 100; // tijden zijn op een tiende seconde bewaard, dus een randgeval telt in je voordeel
// De reeksen in een training, uit de bewaarde push-ups: [tijd in tienden, duur in honderdsten, diepste hoek, telde hij, score, onderdelen, reden, hoeveel scheelde het].
// Van voor 7.3.1 weten we dat de app soms ten onrechte knieën zag. Daar houdt zo'n poging je reeks dus wel bezig.
function rowsOf(w) {
  const out = []; let run = 0, at = null; const strict = !!w.app, end = () => { if (run) out.push(run); run = 0; };
  for (const r of w.r) {
    const ok = !!r[3], t = r[0] * 100, go = ok || !((r[6] === 6 && strict) || r[6] === 8 || (r[6] === 1 && r[7] != null && r[7] < 50));
    if (at != null && t - r[1] * 10 - at >= GAP + SLACK) end(); if (go) at = t; if (ok) run++;
  }
  end(); return out;
}
// Het record op rij van een training. Nooit meer dan de push-ups zelf laten zien. Mist er iets van de training, of bepaalt het tempo de pauzes (interval), dan geldt wat er stond.
export function bestOf(w) {
  const b = w?.best | 0; if (!b || w.mode === 'interval' || !Array.isArray(w.r) || !w.r.length) return b; if (memo.has(w)) return memo.get(w);
  const n = w.r.reduce((a, r) => a + (r?.[3] ? 1 : 0), 0), v = n === (w.reps | 0) ? Math.min(b, Math.max(...rowsOf(w))) : b; memo.set(w, v); return v;
}
// Waar je toen voor beloond werd.
export const paidBest = (w) => (w.end < FAIR_AT ? w.best | 0 : bestOf(w));
// De sets zoals je ze deed. Liep een oude training door je pauzes heen, dan laten we de echte reeksen zien. Bij vaste sets en interval blijft het zoals je ze koos.
export const setsOf = (w) => (w.mode !== 'sets' && bestOf(w) < (w.best | 0) ? rowsOf(w) : w.sets || []);
