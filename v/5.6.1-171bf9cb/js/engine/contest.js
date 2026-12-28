// De weekstrijd op eigen niveau: hoeveel procent van je gewone week je al deed. De server bepaalt wat je gewone week is en wie er wint; hier staat alleen de volgorde.
const FULL = 150;                                                  // boven anderhalve gewone week telt niet verder: zoveel meer dan normaal doen is niet verstandig
export const share = (n, base) => (base > 0 ? Math.floor((n * 100) / base) : null);
// Rijen met een gewone week, de hoogste bovenaan. Wie er nog geen heeft, staat apart: die doet vanaf maandag mee.
export function byLevel(rows, base) {
  const l = rows.map((r) => ({ ...r, base: base?.[r.id] || 0, pct: share(r.n, base?.[r.id]) })), pts = (r) => Math.min(FULL, r.pct);
  return { rows: l.filter((r) => r.pct != null).sort((a, b) => pts(b) - pts(a) || b.n - a.n || (a.id < b.id ? -1 : 1)), wait: l.filter((r) => r.pct == null) };
}
// Samen: jullie push-ups van deze week naast jullie gewone weken bij elkaar.
export const together = (rows) => ({ n: rows.reduce((a, r) => a + r.n, 0), base: rows.reduce((a, r) => a + r.base, 0) });
