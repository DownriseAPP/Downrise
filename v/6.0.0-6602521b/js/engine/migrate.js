// Veilige overgang van versie 1 naar 2. Oude trainingen worden met de bevroren oude regels doorgerekend; je houdt precies het level dat je had,
// met hetzelfde stuk naar het volgende level. Er wordt niets opgeslagen of geclaimd: de server rekent dit op dezelfde manier uit.
import { compute as oldCompute } from './legacy/compute.js';
import { xpForLevel as oldXp } from './legacy/rules.js';
import { V2_AT, LEVEL_XP } from './rules.js';
import { HOLD } from './anticheat.js';

let last = { key: '', out: null };
export function legacyStanding(workouts, profile = {}) {
  // Trainingen uit een bestand, of die de server nog niet kon controleren, tellen niet voor je beginstand. Anders zou je met verzonnen oude datums een hoog level kunnen halen.
  const fine = (w) => !w.imp && ((w.sv || []).includes('ok') || !(w.sv || []).some((x) => HOLD.has(x) || x === 'rejected'));
  const old = workouts.filter((w) => w.end < V2_AT && fine(w)); if (!old.length) return null;
  const key = old.map((w) => w.id).join() + JSON.stringify([profile.goals, profile.joined]); if (last.key === key) return last.out;
  const day = old.reduce((a, w) => (w.day > a ? w.day : a), ''), S = oldCompute(old, { ...profile, ext: {} }, day, V2_AT);
  const a = oldXp(S.level), b = oldXp(S.level + 1), part = S.level >= 100 ? 0 : Math.min(0.99, (S.xp - a) / (b - a)), lv = LEVEL_XP[S.level - 1];
  const out = { level: S.level, oldXp: S.xp, xp: S.level >= 100 ? lv : Math.round(lv + part * (LEVEL_XP[S.level] - lv)), log: S.events.filter((e) => e.type === 'level').map((e) => ({ level: e.level, ts: e.ts })) };
  last = { key, out }; return out;
}
