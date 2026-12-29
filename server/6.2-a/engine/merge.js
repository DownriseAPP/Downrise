// Voegt twee versies van hetzelfde profiel samen, bijvoorbeeld na een tijdje offline op twee toestellen.
// Losse onderdelen (naam, avatar, instellingen...) : de nieuwste wint per onderdeel. Lijsten: alles van beide blijft bestaan.
const byKey = (a = [], b = [], key, newer) => { const m = new Map(); for (const x of [...(newer === 'b' ? a : b), ...(newer === 'b' ? b : a)]) if (x) m.set(key(x), { ...m.get(key(x)), ...x }); return [...m.values()]; };
// Zijn twee profielen hetzelfde, ook als de regels in een andere volgorde staan? De server bewaart ze in zijn eigen volgorde.
const sorted = (x) => (Array.isArray(x) ? x.map(sorted) : x && typeof x === 'object' ? Object.fromEntries(Object.keys(x).filter((k) => x[k] !== undefined).sort().map((k) => [k, sorted(x[k])])) : x);
export const alike = (a, b) => a === b || JSON.stringify(sorted(a)) === JSON.stringify(sorted(b));
export function mergeProfile(a, b) {
  const out = {}, at = {}, A = a.at || {}, B = b.at || {}, ta = (k) => A[k] ?? a.u ?? 0, tb = (k) => B[k] ?? b.u ?? 0;
  for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) { if (['at', 'u', 'prov'].includes(k)) continue; const nb = tb(k) >= ta(k); out[k] = nb ? (k in b ? b[k] : a[k]) : k in a ? a[k] : b[k]; if (k in A || k in B) at[k] = Math.max(A[k] || 0, B[k] || 0); }
  const n = (k) => (tb(k) >= ta(k) ? 'b' : 'a');
  out.goals = byKey(a.goals, b.goals, (x) => x.from, n('goals')).sort((x, y) => (x.from < y.from ? -1 : 1));
  out.joined = byKey(a.joined, b.joined, (x) => x.id + x.start, n('joined')).sort((x, y) => (x.start + x.id < y.start + y.id ? -1 : 1));
  if (a.kept || b.kept) out.kept = n('kept') === 'b' ? { ...b.kept, ...a.kept } : { ...a.kept, ...b.kept };              // een vastgelegd doel blijft zoals het het eerst stond
  if (a.box || b.box) out.box = { ...b.box, ...a.box, ...(n('box') === 'b' ? b.box : {}) };                                  // wat al uit een kist kwam, blijft
  const gone = { ...(a.customGone || {}), ...(b.customGone || {}) };
  if (a.custom || b.custom) out.custom = byKey(a.custom, b.custom, (x) => x.id, n('custom')).filter((x) => !gone[x.id]).sort((x, y) => (x.id < y.id ? -1 : 1));
  if (a.targets || b.targets) out.targets = byKey(a.targets, b.targets, (x) => x.id, n('targets')).filter((x) => !gone[x.id]).sort((x, y) => (x.id < y.id ? -1 : 1));
  if (Object.keys(gone).length) out.customGone = gone;
  out.del = { ...(a.del || {}), ...(b.del || {}) };                       // verwijderd is verwijderd, op elk toestel
  out.created = Math.min(a.created || Infinity, b.created || Infinity); if (!Number.isFinite(out.created)) delete out.created;
  if (Object.keys(at).length) out.at = at; out.u = Math.max(a.u || 0, b.u || 0); return out;
}
