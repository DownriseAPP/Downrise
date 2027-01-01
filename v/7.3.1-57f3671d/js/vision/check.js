// Staat je telefoon goed? Vier controles vóór het begin: zie ik je, klopt de afstand, is er genoeg licht en blijft er ruimte over voor de beweging.
// Puur rekenwerk op de lichaamspunten, zodat elke situatie te testen is.
import { readPose } from './counter.js';
const at = (lm, i, aspect) => { const p = lm[i], a = Array.isArray(p); return { x: (a ? p[0] : p.x) * aspect, y: a ? p[1] : p.y, v: a ? p[3] ?? 1 : p.visibility ?? 1 }; };
export const DARK = 7; // gemiddelde helderheid (0 tot 255) waaronder ook de donkerstand je niet meer goed volgt, zie night.js
// Geeft per onderdeel true, false of null (nog niet te zeggen), met bij afstand de richting.
export function checkSetup(lm, world, aspect = 1, light = 255) {
  const bright = light >= DARK, r = { seen: false, distance: null, light: bright, room: null, why: '' }; if (!lm || !world) return { ...r, ok: false, why: bright ? 'seen' : 'light' };
  const P = (i) => at(lm, i, aspect), need = [11, 12, 23, 24].map(P), arm = [[13, 15], [14, 16]].map((k) => Math.min(...k.map((i) => P(i).v))), pose = readPose(lm, world, aspect);
  r.seen = Math.max(need[0].v, need[1].v) > 0.5 && Math.max(need[2].v, need[3].v) > 0.45 && Math.max(...arm) > 0.45; if (r.seen) r.light = true; // ziet het model je goed, dan is er genoeg licht, hoe donker het ook lijkt
  // Romp in beeld: schouder tot heup, ten opzichte van de korte kant van het beeld.
  const torso = Math.hypot((need[0].x + need[1].x - need[2].x - need[3].x) / 2, (need[0].y + need[1].y - need[2].y - need[3].y) / 2), wide = Math.hypot(need[0].x - need[1].x, need[0].y - need[1].y), size = Math.max(torso, wide) / Math.min(1, aspect);
  r.distance = pose.why === 'close' || size > 0.72 ? 'near' : pose.why === 'far' || size < 0.1 ? 'far' : 'ok'; r.size = size;
  // Bij een push-up beweegt je hoofd zo'n 30 cm. Boven je hoofd en onder je handen moet dus wat over zijn.
  const pts = [0, 11, 12, 13, 14, 15, 16, 23, 24].map(P).filter((p) => p.v > 0.45), top = Math.min(...pts.map((p) => p.y)), low = Math.max(...pts.map((p) => p.y)), l = Math.min(...pts.map((p) => p.x)), q = Math.max(...pts.map((p) => p.x)); r.room = pts.length > 5 && top > 0.02 && low < 0.985 && l > 0.012 * aspect && q < 0.988 * aspect;
  r.ok = r.seen && r.distance === 'ok' && r.light && r.room; r.why = !r.light ? 'light' : r.distance === 'near' ? 'back' : r.distance === 'far' ? 'closer' : !r.seen ? 'seen' : !r.room ? 'room' : ''; return r;
}
