// De intro zonder WebGL, voor telefoons waar dat ontbreekt, wegvalt of te langzaam is. Zelfde lichaam, zelfde bewegingen, zelfde maten.
// De vorm komt van bones() uit introstage.js. Het licht ontstaat door dezelfde vorm een paar keer iets lager in schaduw te tekenen: zo blijft de bovenkant licht.
import { CAP, LETTERS } from './wordmark.js';
import { bones, joints, FLOOR, ROW, DOWN_W, BIG, FAR, BODY } from './introstage.js';
const PAD = 3, INK = '#f5f8f6', G = '57,255,106', far = (l) => l.slice(0, FAR), body = (l) => l.slice(FAR, FAR + BODY), arm = (l) => l.slice(FAR + BODY), lim = (v) => Math.max(0, Math.min(1, v));
// Alle kegels als één omtrek, elk in dezelfde draairichting zodat overlap geen gaten geeft. grow maakt ze dikker of dunner.
function shape(c, list, dx, dy, grow = 0) {
  c.beginPath(); for (const [[ax, ay], [bx, by], ra, rb] of list) {
    const r = Math.max(0.2, ra + grow), q = Math.max(0.2, rb + grow), x = ax + dx, y = ay + dy, u = bx + dx, v = by + dy, l = Math.hypot(u - x, v - y); c.moveTo(x + r, y); c.arc(x, y, r, 0, 6.2832); c.closePath(); if (l < 0.01) continue;
    const k = Math.max(-1, Math.min(1, (r - q) / l)), a = Math.atan2(v - y, u - x), b = Math.acos(k); c.moveTo(u + q, v); c.arc(u, v, q, 0, 6.2832); c.closePath(); // de raaklijnen langs beide cirkels
    c.moveTo(x + Math.cos(a - b) * r, y + Math.sin(a - b) * r); c.lineTo(u + Math.cos(a - b) * q, v + Math.sin(a - b) * q); c.lineTo(u + Math.cos(a + b) * q, v + Math.sin(a + b) * q); c.lineTo(x + Math.cos(a + b) * r, y + Math.sin(a + b) * r); c.closePath();
  }
}
// Schaduwlagen: [hoeveel lager, hoe donker]. Veel dunne lagen, zodat je geen randen ziet. Op een trage telefoon minder lagen.
const layers = (n, step, a) => Array.from({ length: n }, (_, i) => [0.9 + i * step, a * (0.55 + (0.9 * i) / n)]), FINE = { res: 0.4, far: [[2.4, 0.6]], body: layers(9, 1.28, 0.148), arm: layers(6, 1, 0.15) }, PLAIN = { ...FINE, res: 0.22, body: layers(7, 1.65, 0.185), arm: layers(4, 1.5, 0.21) };
export function flatStage(cv) {
  const x = cv.getContext('2d'); if (!x) throw new Error('geen canvas'); const part = document.createElement('canvas'), c = part.getContext('2d'), sheet = document.createElement('canvas'), w = sheet.getContext('2d'), dusk = document.createElement('canvas'), k2 = dusk.getContext('2d'); let made = 0, P = 0, kit = FINE;
  const words = (from, to) => new Path2D(LETTERS.slice(from, to).map((l) => l[3]).join('')), letter = LETTERS.map((l) => [l[1], l[2]]);
  // Vlakken met een eigen maat: DOWN groot, DOWN gewoon, RISE en de gloed van RISE. Eén keer gemaakt, daarna alleen verschoven.
  const row = [0, 0, 0, 0, 0].map(() => [0, 0, 0, 0]), GLOW = 14;
  const type = (S) => {
    if (!(S > 0) || Math.abs(made - S) < 0.001) return; made = S; const big = S * BIG, W = 176 + PAD * 2, H = CAP + PAD * 2; sheet.width = Math.ceil(Math.max((DOWN_W + PAD * 2) * big, W * S)) + 2; sheet.height = Math.ceil(H * big) + Math.ceil(H * S) * 3 + Math.ceil(GLOW * 2 * S) + 10; let y = 0;
    const put = (i, s, from, to, fill, glow) => { row[i] = [y, s, from ? W : DOWN_W + PAD * 2, H]; w.save(); w.beginPath(); w.rect(0, y, sheet.width, Math.ceil(H * s)); w.clip(); if (glow) { w.shadowColor = `rgb(${G})`; w.shadowBlur = 4.5 * s; w.shadowOffsetX = sheet.width * 2; w.translate(-sheet.width * 2, 0); } w.translate(PAD * s, y + PAD * s); w.scale(s, s); w.fillStyle = fill; w.fill(words(from, to)); w.restore(); y += Math.ceil(H * s) + 2; };
    const white = w.createLinearGradient(0, 0, 0, CAP); white.addColorStop(0.35, INK); white.addColorStop(1, '#c9cfcc'); put(0, big, 0, 4, white); put(1, S, 0, 4, white); put(2, S, 4, 8, `rgb(${G})`); put(3, S, 4, 8, `rgb(${G})`, true);
    w.save(); w.beginPath(); w.rect(0, y, sheet.width, Math.ceil(GLOW * 2 * S)); w.clip(); w.shadowColor = `rgb(${G})`; w.shadowBlur = 11 * S; w.shadowOffsetX = sheet.width * 2; w.fillStyle = `rgb(${G})`; w.fillRect(PAD * S - sheet.width * 2, y + (GLOW - 1.5) * S, 176 * S, 3 * S); w.restore(); row[4] = [y, S]; // de gloed langs de vloerlijn
  };
  const stamp = (i, X, Y, s, a = 0, L = 0, R = row[i][2]) => { const [y, k, , H] = row[i]; x.save(); x.translate(X, Y); if (a) x.rotate(a); x.drawImage(sheet, L * k, y, (R - L) * k, H * k, (L - PAD) * s, -PAD * s, (R - L) * s, H * s); x.restore(); };
  // Eén deel van het lichaam met licht van boven, op een eigen vlak zodat de schaduw binnen de vorm blijft.
  const FX = -14, FY = -14, FW = 192, FH = 96;
  const limb = (s, list, tone, o) => {
    c.setTransform(1, 0, 0, 1, 0, 0); c.globalCompositeOperation = 'source-over'; c.clearRect(0, 0, part.width, part.height); c.setTransform(P, 0, 0, P, -FX * P, -FY * P); c.fillStyle = tone; shape(c, list, 0, 0); c.fill(); c.globalCompositeOperation = 'source-atop';
    if (o.shorts) { const j = joints(s.p, s.bend), l = Math.hypot(j.hip[0] - j.knee[0], j.hip[1] - j.knee[1]), d = [(j.hip[0] - j.knee[0]) / l, (j.hip[1] - j.knee[1]) / l], at = (t, v) => [j.hip[0] + d[0] * t + d[1] * v, j.hip[1] + d[1] * t - d[0] * v]; c.fillStyle = '#39413d'; c.beginPath(); for (const [t, v] of [[7.6, 14], [5.4, -14], [-22, -14], [-28, 14]]) c.lineTo(...at(t, v)); c.closePath(); c.fill(); }
    if (o.tint > 0) { c.fillStyle = `rgba(${G},${0.9 * o.tint})`; c.fillRect(FX, FY, FW, FH); }
    // De schaduw is zacht, dus die mag grof getekend worden: op een deel van de maat, en dan binnen de scherpe vorm geplakt.
    k2.setTransform(1, 0, 0, 1, 0, 0); k2.clearRect(0, 0, dusk.width, dusk.height); k2.setTransform(P * kit.res, 0, 0, P * kit.res, -FX * P * kit.res, -FY * P * kit.res); for (const [dy, a] of o.dim) { k2.fillStyle = `rgba(0,8,4,${a})`; shape(k2, list, 0.9 + dy * 0.12, dy, -0.2); k2.fill(); } c.drawImage(dusk, FX, FY, dusk.width / (P * kit.res), dusk.height / (P * kit.res));
    if (s.key < 1) { c.fillStyle = `rgba(0,0,0,${(1 - s.key) * 0.8})`; c.fillRect(FX, FY, FW, FH); }
    if (s.green > 0.02) { const g = c.createLinearGradient(0, FLOOR - 34, 0, FLOOR); g.addColorStop(0, `rgba(${G},0)`); g.addColorStop(1, `rgba(${G},${0.42 * lim(s.green)})`); c.fillStyle = g; c.fillRect(FX, FY, FW, FH); }
    if (s.dark < 1 && s.sweep < 190) { const g = c.createLinearGradient(s.sweep - 26, 0, s.sweep - 3, 0); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, `rgba(0,0,0,${1 - s.dark})`); c.fillStyle = g; c.fillRect(FX, FY, FW, FH); }
    x.save(); x.globalAlpha *= o.alpha ?? 1; x.drawImage(part, 0, 0, Math.round(FW * P), Math.round(FH * P), FX, FY, Math.round(FW * P) / P, Math.round(FH * P) / P); x.restore();
  };
  const bar = (a, b, y, h, color) => { if (b - a < 0.05) return; x.strokeStyle = color; x.lineWidth = h; x.lineCap = 'round'; const r = Math.min(h / 2, (b - a) / 2); x.beginPath(); x.moveTo(a + r, y + h / 2); x.lineTo(b - r + 0.01, y + h / 2); x.stroke(); };
  return {
    kind: '2d', cv, type, failed: () => false, lost: () => false, rest() {}, plain(on) { kit = on ? PLAIN : FINE; P = 0; },
    cost(s) { const time = () => { const t = performance.now(); this.draw(s); x.getImageData(0, 0, 1, 1); return performance.now() - t; }; time(); return Math.max(0.1, time()); }, // echt getekend, dus inclusief het vullen van de pixels
    close() { cv.width = cv.height = dusk.width = dusk.height = part.width = part.height = sheet.width = sheet.height = 0; },
    draw(s) {
      x.setTransform(1, 0, 0, 1, 0, 0); x.globalAlpha = 1; const top = s.solid ? Math.max(0, Math.floor(s.org[1] - 150 * s.S)) : 0, low = s.solid ? Math.min(cv.height, Math.ceil(s.org[1] + 112 * s.S)) : cv.height; x.clearRect(0, top, cv.width, low - top); if (s.bg > 0 && !s.solid) { x.fillStyle = `rgba(0,0,0,${s.bg})`; x.fillRect(0, 0, cv.width, cv.height); } x.setTransform(s.S, 0, 0, s.S, s.org[0], s.org[1]);
      if (Math.abs(P - s.S) > 0.001) { P = s.S; const a = Math.ceil(FW * P), b = Math.ceil(FH * P); if (part.width !== a || part.height !== b || dusk.width !== Math.ceil(a * kit.res)) { part.width = a; part.height = b; dusk.width = Math.ceil(a * kit.res); dusk.height = Math.ceil(b * kit.res); } }
      if (s.green * s.bg > 0.02) { x.save(); x.globalAlpha = lim(s.green * s.bg); x.translate(s.warm, FLOOR + 1.5); x.scale(1, 0.3); const g = x.createRadialGradient(0, 0, 0, 0, 0, 104); g.addColorStop(0, `rgba(${G},.2)`); g.addColorStop(0.45, `rgba(${G},.07)`); g.addColorStop(1, `rgba(${G},0)`); x.fillStyle = g; x.fillRect(-104, -104, 208, 208); x.restore(); }
      if (s.down.o > 0.004) { // snel vallen laat een spoor na, net als bij een camera
        const v = Math.hypot(s.down.vx, s.down.vy), n = Math.max(1, Math.min(6, Math.round(v * 1.6))), big = s.down.s > 1.12 ? 0 : 1; for (let i = 0; i < n; i++) { const f = n > 1 ? i / (n - 1) - 0.5 : 0; x.save(); x.globalAlpha = lim(s.down.o) / (i + 1); x.translate(s.down.x + s.down.vx * f, s.down.y + s.down.vy * f); x.rotate(s.down.a); stamp(big, (-DOWN_W / 2) * s.down.s, (-CAP / 2) * s.down.s, s.down.s); x.restore(); }
      }
      if (s.word > 0.004) {
        x.save(); x.globalAlpha = lim(s.word * s.glow * s.bg * 1.4); if (x.globalAlpha > 0.01) stamp(3, -10, ROW, 1); x.restore();
        x.save(); x.globalAlpha = lim(s.word); x.beginPath(); x.rect(-20, ROW - 2, 200, CAP + 2.5); x.clip(); for (let i = 0; i < 4; i++) { const L = i ? (letter[3 + i][1] + letter[4 + i][0]) / 2 + PAD : letter[4][0] + PAD - 1, R = i < 3 ? (letter[4 + i][1] + letter[5 + i][0]) / 2 + PAD : 176 + PAD * 2; stamp(2, -10, ROW + s.rise[i], 1, 0, L, R); } x.restore();
      }
      if (s.sheenK && s.sheen > -30) { x.save(); x.globalCompositeOperation = 'source-atop'; x.beginPath(); x.rect(-10, ROW - 0.5, 176, CAP + 1); x.clip(); x.transform(1, 0, -0.35, 1, 0.35 * ROW, 0); const g = x.createLinearGradient(s.sheen - 16, 0, s.sheen + 16, 0); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.5, 'rgba(255,255,255,.4)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; if (s.bg >= 1) x.globalCompositeOperation = 'overlay'; x.fillRect(s.sheen - 16, ROW - 2, 32, CAP + 4); x.restore(); }
      if (s.lineO > 0.004) {
        const [a, b, y, h] = s.line, k = lim(s.white), t = (d) => Math.round(255 * lim(d + 0.55 * k)); x.save(); x.globalAlpha = lim(s.lineO); bar(a, b, y, h, `rgb(${t(0.149)},${t(0.173)},${t(0.161)})`);
        const u = Math.max(a, s.fill[0]), v = Math.min(b, s.fill[1]); if (v > u) { if (s.green > 0.02 && s.bg > 0) { const [r, k] = row[4], L = Math.max(0, u + 10), R = Math.min(176, v + 10); if (R > L) { x.save(); x.globalAlpha *= lim(0.75 * s.green * s.bg); x.drawImage(sheet, (L + PAD) * k, r, (R - L) * k, GLOW * 2 * k, L - 10, y + h / 2 - GLOW, R - L, GLOW * 2); x.restore(); } } bar(u, v, y, h, `rgb(${G})`); }
        if (s.shine > 0.03) { const g = x.createLinearGradient(s.glint - 20, 0, s.glint + 20, 0); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.5, `rgba(255,255,255,${lim(s.shine * 0.75)})`); g.addColorStop(1, 'rgba(255,255,255,0)'); bar(a, b, y, h, g); } x.restore();
      }
      if (s.fig > 0.004) {
        const l = bones(s.p, s.bend); x.save(); x.globalAlpha = lim(s.fig); limb(s, far(l), '#59635e', { dim: kit.far }); limb(s, body(l), '#eef2ef', { shorts: true, dim: kit.body }); limb(s, arm(l), '#e6ebe8', { tint: s.arm, dim: kit.arm }); x.restore();
      }
    },
  };
}
