// Grafieken als SVG, met aanraken voor de exacte waarde.
import { esc, num } from '../i18n.js';
let n = 0;
const nice = (m) => { if (m <= 5) return 5; const p = 10 ** Math.floor(Math.log10(m)), k = m / p; return (k <= 1 ? 1 : k <= 1.5 ? 1.5 : k <= 2 ? 2 : k <= 2.5 ? 2.5 : k <= 5 ? 5 : 10) * p; };
// d: [{label, tip, v, hot}]
export function bars(d, { h = 178, goal = 0, every = 1, name = '', top: cap = 0 } = {}) {
  const W = 340, top = 14, bot = 20, max = cap || nice(Math.max(goal, ...d.map((x) => Math.max(x.v, x.old || 0)), 1)), L = max >= 1000 ? 40 : 30, H = h - top - bot, w = (W - L) / d.length, y = (v) => top + H - (v / max) * H, bw = Math.min(26, Math.max(2, w * 0.68));
  return `<div class="chart" data-chart>${tipEl()}<svg viewBox="0 0 ${W} ${h}" role="img" aria-label="${esc(name)}">${grid(max, y, L, W)}
  ${goal ? `<path d="M${L} ${y(goal)}H${W}" stroke="var(--ga)" stroke-width="1.2" stroke-dasharray="3 4"/>` : ''}
  ${d.map((x, i) => { const cx = L + w * i + w / 2, yy = y(x.v); return `<g class="hit" tabindex="-1" data-tip="${esc(x.tip)}" data-x="${(cx / W) * 100}"><rect x="${L + w * i}" y="0" width="${w}" height="${h}" fill="transparent"/>${x.old ? `<rect x="${(cx - bw / 2 - 1.5).toFixed(1)}" y="${y(x.old).toFixed(1)}" width="${bw + 3}" height="${(top + H - y(x.old)).toFixed(1)}" rx="${Math.min(4, bw / 2)}" fill="var(--c3)" stroke="var(--line2)" stroke-width="1"/>` : ''}${x.v ? `<path d="M${cx - bw / 2} ${top + H}V${yy + Math.min(4, bw / 2)}q0 ${-Math.min(4, bw / 2)} ${Math.min(4, bw / 2)} ${-Math.min(4, bw / 2)}h${bw - 2 * Math.min(4, bw / 2)}q${Math.min(4, bw / 2)} 0 ${Math.min(4, bw / 2)} ${Math.min(4, bw / 2)}V${top + H}z" fill="${x.hot ? 'var(--ga)' : x.dim ? 'var(--c3)' : 'var(--bar)'}"/>` : `<rect x="${cx - bw / 2}" y="${top + H - 2}" width="${bw}" height="2" fill="var(--line2)"/>`}${i % every === 0 ? `<text x="${cx}" y="${h - 5}" text-anchor="middle">${esc(x.label)}</text>` : ''}</g>`; }).join('')}</svg></div>`;
}
// fit: de as begint net onder je laagste waarde. Handig bij een totaal of level, waar anders alleen een vlakke lijn bovenin te zien is.
export function line(d, { h = 178, every = 1, name = '', step = false, top: cap = 0, fit = false } = {}) {
  d = d.filter((q) => q.v != null); if (!d.length) return '';
  const W = 340, top = 16, bot = 20, all = d.flatMap((q) => (q.old == null ? [q.v] : [q.v, q.old])), hi = Math.max(...all, 1), lo = Math.min(...all), wide = fit && lo > hi * 0.3, st = nice((hi - lo) / 2 || 1), min = wide ? Math.max(0, Math.floor(lo / st) * st) : 0, max = cap || (wide ? min + Math.max(2, Math.ceil((hi - min) / st)) * st : nice(hi)), L = max >= 10000 ? 46 : max >= 1000 ? 40 : 30, H = h - top - bot, x = (i) => L + 8 + ((W - L - 20) * i) / Math.max(1, d.length - 1), y = (v) => top + H - ((v - min) / (max - min || 1)) * H, id = 'ln' + ++n;
  let p = ''; d.forEach((q, i) => { p += i ? (step ? `H${x(i).toFixed(1)}V${y(q.v).toFixed(1)}` : `L${x(i).toFixed(1)} ${y(q.v).toFixed(1)}`) : `M${x(0)} ${y(q.v).toFixed(1)}`; });
  let g = ''; d.forEach((q, i) => { if (q.old != null) g += `${g ? 'L' : 'M'}${x(i).toFixed(1)} ${y(q.old).toFixed(1)}`; });
  const e = d.length - 1;
  return `<div class="chart" data-chart>${tipEl()}<svg viewBox="0 0 ${W} ${h}" role="img" aria-label="${esc(name)}"><defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="var(--ga)" stop-opacity=".32"/><stop offset="1" stop-color="var(--ga)" stop-opacity="0"/></linearGradient></defs>${grid(max, y, L, W, min)}
  ${g ? `<path d="${g}" fill="none" stroke="var(--mute)" stroke-width="1.8" stroke-dasharray="3 5" stroke-linecap="round"/>` : ''}<path d="${p}V${top + H}H${x(0)}z" fill="url(#${id})"/><path d="${p}" fill="none" stroke="var(--ga)" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round"/><circle cx="${x(e)}" cy="${y(d[e].v)}" r="4.5" fill="var(--ga)" stroke="var(--c1)" stroke-width="2"/>
  ${d.map((q, i) => `<g class="hit" data-tip="${esc(q.tip)}" data-x="${(x(i) / W) * 100}"><rect x="${x(i) - (W - L) / d.length / 2}" y="0" width="${(W - L) / d.length}" height="${h}" fill="transparent"/>${i % every === 0 ? `<text x="${i === e && e ? W : x(i)}" y="${h - 5}" text-anchor="${i === e && e ? 'end' : i ? 'middle' : 'start'}">${esc(q.label)}</text>` : ''}</g>`).join('')}</svg></div>`;
}
const tipEl = () => '<div class="tip" hidden></div>';
const grid = (max, y, L, W, min = 0) => [0, 0.5, 1].map((k) => min + (max - min) * k).map((v) => `<path d="M${L} ${y(v)}H${W}" stroke="var(--line)" stroke-width="1"/><text x="${L - 6}" y="${y(v) + 3.5}" text-anchor="end">${num(v, 1)}</text>`).join('');
export function bindCharts(root) {
  root.querySelectorAll('[data-chart]').forEach((c) => {
    const tip = c.querySelector('.tip'), show = (e) => { const p = e.touches?.[0] || e, g = document.elementFromPoint(p.clientX, p.clientY)?.closest?.('.hit'); if (!g || !c.contains(g)) return; c.querySelectorAll('.hit.on').forEach((q) => q.classList.remove('on')); g.classList.add('on'); tip.textContent = g.dataset.tip; tip.hidden = false; tip.style.left = Math.max(16, Math.min(84, +g.dataset.x)) + '%'; };
    c.addEventListener('pointermove', show); c.addEventListener('pointerdown', show);
    c.addEventListener('pointerleave', () => { tip.hidden = true; c.querySelectorAll('.hit.on').forEach((q) => q.classList.remove('on')); });
  });
}

// Cirkel met een waarde in het midden, voor de techniekscore.
export const ring = (v, size, inner, color = 'var(--ga)') => { const r = 44, c = 2 * Math.PI * r; return `<div class="ring" style="width:${size}px;height:${size}px"><svg viewBox="0 0 100 100" width="${size}" height="${size}" aria-hidden="true"><circle cx="50" cy="50" r="${r}" fill="none" stroke="var(--c3)" stroke-width="8"/><circle cx="50" cy="50" r="${r}" fill="none" style="stroke:${color}" stroke-width="8" stroke-linecap="round" stroke-dasharray="${((v / 100) * c).toFixed(1)} ${c.toFixed(1)}" transform="rotate(-90 50 50)"/></svg><div class="v">${inner}</div></div>`; };
// Een doel met een einddatum. Gestippeld: waar je zou moeten zitten. Groen: waar je bent. Oranje streep: je einddoel.
// real en path: [[plek 0 tot 1, waarde, tekst]], tekst alleen bij real.
export function track({ real, path, goal, from, until, now, name = '', done = false, fmt = num }) {
  const W = 340, H = 190, top = 20, bot = 22, all = [goal, ...real.map((q) => q[1]), ...path.map((q) => q[1])], hi = Math.max(...all), lo = Math.min(...all), pad = Math.max(1, (hi - lo) * 0.12), min = Math.max(0, lo - pad), max = hi + pad, X = max >= 10000 ? 46 : max >= 1000 ? 40 : 32, x = (k) => X + (W - X - 12) * k, y = (v) => top + (H - top - bot) * (1 - (v - min) / (max - min || 1)), id = 'tr' + ++n, line = (l) => l.map(([k, v], i) => `${i ? 'L' : 'M'}${x(k).toFixed(1)} ${y(v).toFixed(1)}`).join(''), e = real.at(-1);
  let p = ''; real.forEach(([k, v], i) => { p += i ? `H${x(k).toFixed(1)}V${y(v).toFixed(1)}` : `M${x(k).toFixed(1)} ${y(v).toFixed(1)}`; });
  return `<div class="chart" data-chart>${tipEl()}<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(name)}"><defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="var(--ga)" stop-opacity=".3"/><stop offset="1" stop-color="var(--ga)" stop-opacity="0"/></linearGradient></defs>
  <path d="M${X} ${H - bot}H${W}" stroke="var(--line)" stroke-width="1"/><path d="M${X} ${y(goal)}H${W}" stroke="var(--amber)" stroke-width="1.5" stroke-dasharray="2 5"/><text x="${X - 6}" y="${y(goal) + 4}" text-anchor="end">${fmt(goal)}</text>${y(path[0][1]) - y(goal) > 18 ? `<text x="${X - 6}" y="${y(path[0][1]) + 4}" text-anchor="end">${fmt(path[0][1])}</text>` : ''}
  <path d="${line(path)}" fill="none" stroke="var(--mute)" stroke-width="2" stroke-dasharray="4 6" stroke-linecap="round" opacity=".75"/><path d="${p}V${H - bot}H${x(real[0][0])}z" fill="url(#${id})"/><path d="${p}" fill="none" stroke="var(--ga)" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"/><circle cx="${x(e[0])}" cy="${y(e[1])}" r="5.5" fill="${done ? 'var(--amber)' : 'var(--ga)'}" stroke="var(--c1)" stroke-width="2"/>
  <text x="${X}" y="${H - 5}">${esc(from)}</text>${e[0] > 0.2 && e[0] < 0.8 ? `<text x="${x(e[0])}" y="${H - 5}" text-anchor="middle">${esc(now)}</text>` : ''}<text x="${W}" y="${H - 5}" text-anchor="end">${esc(until)}</text>
  ${real.map(([k, , t], i) => { const a = i ? (x(real[i - 1][0]) + x(k)) / 2 : X, b = i < real.length - 1 ? (x(k) + x(real[i + 1][0])) / 2 : x(k) + 14; return t ? `<g class="hit" data-tip="${esc(t)}" data-x="${(x(k) / W) * 100}"><rect x="${a}" y="0" width="${Math.max(2, b - a)}" height="${H}" fill="transparent"/></g>` : ''; }).join('')}</svg></div>`;
}
