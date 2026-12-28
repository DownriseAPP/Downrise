// Eén rekenmodel van een lichaam in push-uphouding (zijaanzicht, meters, y omhoog).
// Gebruikt voor de figuur in de app, de demomodus en de automatische tests.
const L = { shin: 0.42, thigh: 0.43, torso: 0.5, up: 0.3, fore: 0.27, neck: 0.13, foot: 0.1 };
const BODY = L.shin + L.thigh + L.torso;
export const TOP = 0.586, FLOOR = 0.3;

// Wat géén push-up is, met gebogen armen die er wel op lijken. p: 1 = armen gestrekt, 0 = hoofd en schouders beneden.
// kneel: op handen en knieën alleen je hoofd en schouders omlaag. heels: zittend op je hielen naar voren buigen. knees: push-up met je knieën op de vloer.
export function kneelPose(p, kind = 'kneel') {
  const q = 1 - p, wrist = [0.95, 0.02], mix = (a, b) => [a[0] + (b[0] - a[0]) * q, a[1] + (b[1] - a[1]) * q]; let shoulder, hip, knee, ankle, toe;
  if (kind === 'knees') { knee = [0.28, 0.05]; ankle = [0.0, 0.3]; toe = [-0.03, 0.4]; const R = L.thigh + L.torso, y = 0.57 - 0.3 * q, x = Math.sqrt(R * R - (y - knee[1]) ** 2), u = [x / R, (y - knee[1]) / R]; shoulder = [knee[0] + u[0] * R, y]; hip = [knee[0] + u[0] * L.thigh, knee[1] + u[1] * L.thigh]; wrist[0] = knee[0] + Math.sqrt(R * R - 0.52 ** 2) + 0.03; }
  else if (kind === 'heels') { knee = [0.45, 0.05]; ankle = [0.03, 0.06]; toe = [-0.05, 0.02]; shoulder = mix([0.62, 0.52], [0.72, 0.24]); hip = mix([0.16, 0.3], [0.2, 0.33]); }
  else { knee = [0.44, 0.05]; ankle = [0.02, 0.06]; toe = [-0.06, 0.02]; shoulder = mix([0.93, 0.575], [0.99, 0.24]); hip = mix([0.45, 0.48], [0.43, 0.49]); }
  const v = [shoulder[0] - hip[0], shoulder[1] - hip[1]], d = Math.hypot(...v) || 1; return { ankle, toe, knee, hip, shoulder, wrist, head: [shoulder[0] + (v[0] / d) * L.neck + 0.02, shoulder[1] + (v[1] / d) * L.neck + 0.03] };
}
// p: 0 = borst bij de vloer, 1 = armen gestrekt. bend: heup zakt door (+) of staat te hoog (-).
export function bodyPose(p, bend = 0) {
  const h = FLOOR + (TOP - FLOOR) * p;
  const ankle = [0, 0.09], sx = Math.sqrt(BODY ** 2 - (h - ankle[1]) ** 2), s = [sx, h];
  const at = (d, off = 0) => { const u = [(s[0] - ankle[0]) / BODY, (s[1] - ankle[1]) / BODY]; return [ankle[0] + u[0] * d - u[1] * off, ankle[1] + u[1] * d - u[0] * off]; };
  const knee = at(L.shin, bend * 0.05), hip = at(L.shin + L.thigh, bend * 0.13);
  const wrist = [Math.sqrt(BODY ** 2 - (TOP - ankle[1]) ** 2) + 0.03, 0.02];
  const dx = wrist[0] - s[0], dy = wrist[1] - s[1], d = Math.min(L.up + L.fore - 0.0005, Math.hypot(dx, dy));
  const a = (L.up ** 2 - L.fore ** 2 + d * d) / (2 * d), k = Math.sqrt(Math.max(0, L.up ** 2 - a * a));
  const ux = dx / Math.hypot(dx, dy), uy = dy / Math.hypot(dx, dy);
  const elbow = [s[0] + ux * a + uy * k, s[1] + uy * a - ux * k];
  const head = [s[0] + (s[0] / BODY) * L.neck + 0.02, s[1] + 0.075];
  return { ankle, toe: [-0.02, 0.01], knee, hip, shoulder: s, elbow, wrist, head, hand: [wrist[0] + 0.07, 0.012] };
}
