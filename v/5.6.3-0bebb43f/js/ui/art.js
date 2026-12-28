// Getekende onderdelen: de push-upfiguur, badges, emblemen en avatars.
import { bodyPose } from '../vision/body.js';
import { litFigure } from './litfigure.js';
import { dressed } from './dress.js';
import { TIERS, RANKS, tierOf } from '../engine/rules.js';
import { readFx } from '../engine/frames.js';
import { frameArt } from './frames.js';
import { icon } from './icons.js';
import { esc, L } from '../i18n.js';

let uid = 0;
const f1 = (n) => n.toFixed(1);
// De figuur: p = 0 borst bij de vloer, 1 = armen gestrekt. Zelfde rekenmodel als de detectie.
export function figureParts(p, bend = 0) {
  const b = bodyPose(p, bend), P = Object.fromEntries(Object.entries(b).map(([k, [x, y]]) => [k, [x * 100, 72 - y * 100]]));
  const along = (a, c, t, off = 0) => { const dx = c[0] - a[0], dy = c[1] - a[1], l = Math.hypot(dx, dy) || 1; return [a[0] + dx * t - (dy / l) * off, a[1] + dy * t + (dx / l) * off]; };
  const m = (q) => q.map(f1).join(' '), { shoulder: s, hip: h, knee: k, ankle: a, elbow: e, wrist: w, head } = P;
  const torso = `M${m(along(h, s, -0.06, -7.5))} C${m(along(h, s, 0.35, -8))} ${m(along(h, s, 0.65, -11.5))} ${m(along(h, s, 1.02, -8.5))} C${m(along(h, s, 1.16, -4))} ${m(along(h, s, 1.13, 5))} ${m(along(h, s, 1, 9.5))} C${m(along(h, s, 0.7, 11.5))} ${m(along(h, s, 0.4, 5.5))} ${m(along(h, s, -0.04, 7.5))} Z`;
  const limb = (p1, p2, r1, r2) => `M${m(along(p1, p2, 0, -r1))} L${m(along(p1, p2, 1, -r2))} A${r2} ${r2} 0 0 1 ${m(along(p1, p2, 1, r2))} L${m(along(p1, p2, 0, r1))} A${r1} ${r1} 0 0 1 ${m(along(p1, p2, 0, -r1))}Z`;
  return { P, cuff: limb(s, [s[0] + (e[0] - s[0]) * 0.42, s[1] + (e[1] - s[1]) * 0.42], 6, 5.6), torso, thigh: limb(h, k, 8.2, 5.4), shin: limb(k, a, 5.3, 3.1), foot: `M${m([a[0] - 3, a[1] - 2.5])} L${m([a[0] + 3, a[1] + 1])} L${m([P.toe[0] + 7, 70.5])} L${m([P.toe[0] - 4, 71])} Z`, upper: limb(s, e, 5.8, 4.2), fore: limb(e, w, 4.3, 2.7), hand: `M${m([w[0] - 3, 70.8])} Q${m([w[0], 66])} ${m([w[0] + 5, 68.2])} L${m([w[0] + 10, 71])} Z`, head: [head[0], head[1], 8.4], neck: limb(along(h, s, 0.96, 0), [head[0] - 2, head[1] + 2], 4.6, 4) };
}
// De vloer onder de figuur is de voortgangsbalk van je dag.
// wr: wat hij aanheeft, zie outfit.js. wide: op een eigen donkere achtergrond, met ruimte voor de gloed.
export function figure(p, { id = '', label = '', floor = false, wr = '', wide = false, fill = p } = {}) {
  const q = figureParts(p), u = 'g' + ++uid, W = wr ? dressed(wr, q) : null, g = (k) => (W ? `<g data-w="${k}">${W[k]}</g>` : '');
  return `<span class="figw${wide ? ' wide' : ''}"${wr ? ` data-wr="${esc(wr)}"` : ''}><svg class="fig" ${id ? `id="${id}"` : ''} viewBox="-10 -2 176 ${floor ? 84 : 78}" ${label ? `role="img" aria-label="${esc(label)}"` : 'aria-hidden="true"'}>
  <defs><linearGradient id="${u}a" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="var(--fig1)"/><stop offset="1" stop-color="var(--fig2)"/></linearGradient>
  <radialGradient id="${u}s"><stop offset="0" stop-color="#000" stop-opacity=".55"/><stop offset="1" stop-color="#000" stop-opacity="0"/></radialGradient><linearGradient id="fl"><stop offset="0" stop-color="#1fce50"/><stop offset="1" stop-color="#5bff84"/></linearGradient></defs>
  ${floor ? `<rect class="floor-t" x="-10" y="72.800" width="176" height="6" rx="3"/><rect class="floor-f" data-floor x="-10" y="72.800" width="${f1(176 * fill)}" height="6" rx="3"/>` : '<path d="M-10 71.6H166" stroke="var(--line2)" stroke-width=".7"/>'}<ellipse cx="72" cy="72.500" rx="80" ry="3" fill="url(#${u}s)"/>
  ${g('back')}<g class="far"><path d="${q.upper}" transform="translate(5 -1)"/><path d="${q.fore}" transform="translate(5 -1)"/></g>
  <g fill="url(#${u}a)"><path data-k="neck" d="${q.neck}"/><circle data-k="head" cx="${f1(q.head[0])}" cy="${f1(q.head[1])}" r="8.4"/><path data-k="shin" d="${q.shin}"/><path data-k="foot" d="${q.foot}"/><path data-k="torso" d="${q.torso}"/></g>
  ${g('body')}<path data-k="thigh" class="shorts" ${W?.pant ? `style="fill:${W.pant}"` : ''} d="${q.thigh}"/>${g('head')}<g class="arm"><path data-k="upper" d="${q.upper}"/><path data-k="fore" d="${q.fore}"/><path data-k="hand" d="${q.hand}"/></g>${g('arm')}</svg></span>`;
}
export function moveFigure(svg, p, bar = p, time = 0) {
  if (!svg) return; const q = figureParts(Math.max(0, p)); svg.querySelector('[data-floor]')?.setAttribute('width', f1(176 * bar)); if (litFigure(svg, p, time)) return; svg.parentElement.classList.remove('lit');
  svg.querySelectorAll('[data-k]').forEach((n) => { const k = n.dataset.k; if (k === 'head') { n.setAttribute('cx', f1(q.head[0])); n.setAttribute('cy', f1(q.head[1])); } else n.setAttribute('d', q[k]); });
  const far = svg.querySelectorAll('.far path'), wr = svg.parentElement.dataset.wr; far[0]?.setAttribute('d', q.upper); far[1]?.setAttribute('d', q.fore);
  if (wr) { const W = dressed(wr, q); svg.querySelectorAll('[data-w]').forEach((n) => { n.innerHTML = W[n.dataset.w]; }); }
}

const poly = (n, r, cx = 50, cy = 50, rot = -90, inner = 0) => Array.from({ length: inner ? n * 2 : n }, (_, i) => { const a = ((rot + (i * 360) / (inner ? n * 2 : n)) * Math.PI) / 180, q = inner && i % 2 ? r * inner : r; return `${f1(cx + q * Math.cos(a))},${f1(cy + q * Math.sin(a))}`; }).join(' ');

const mix = (c, k, o) => `color-mix(in srgb,${c} ${k}%,${o})`;
// Metaal: rand met lichtval van linksboven, donkere schaal met een gloed van de kleur, en een glans bovenin.
function metal(id, c) {
  return `<defs><linearGradient id="${id}r" x1=".15" y1="0" x2=".85" y2="1"><stop offset="0" style="stop-color:${mix(c, 45, '#fff')}"/><stop offset=".42" style="stop-color:${c}"/><stop offset="1" style="stop-color:${mix(c, 38, '#000')}"/></linearGradient><radialGradient id="${id}f" cx=".5" cy=".3" r=".8"><stop offset="0" style="stop-color:${mix(c, 48, '#0b0e0d')}"/><stop offset="1" style="stop-color:${mix(c, 9, '#080a09')}"/></radialGradient><linearGradient id="${id}g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".26"/><stop offset=".5" stop-color="#fff" stop-opacity="0"/></linearGradient></defs>`;
}
// Elk level heeft een eigen badge: vorm en kleur volgen de titel, de lampjes onderaan je plek binnen die titel. Level 100 heeft een kroon en stralen.
export function tierBadge(level, size = 56) {
  const i = tierOf(level), t = TIERS[i], n = t.sides, u = 't' + ++uid, star = i >= 6 ? 0.88 : 0, top = level >= 100, from = t.from, len = (TIERS[i + 1]?.from || level + 1) - from, on = level - from + 1, R = 43, cy = n === 3 ? 53 : 48;
  const rays = i >= 8 ? Array.from({ length: n * 2 }, (_, k) => `<path d="M50 ${top ? -1 : 1}v${k % 2 ? 5 : 8}" transform="rotate(${(k * 180) / n} 50 48)" style="stroke:${t.color}" stroke-width="2" stroke-linecap="round" opacity="${k % 2 ? 0.5 : 0.95}"/>`).join('') : '';
  const r = i >= 8 ? 35 : R, pips = len > 1 && size >= 44 ? Array.from({ length: len }, (_, k) => { const a = ((90 - (k - (len - 1) / 2) * (len > 5 ? 10.5 : 14)) * Math.PI) / 180, q = 48.5; return `<circle cx="${f1(50 + q * Math.cos(a))}" cy="${f1(48 + q * Math.sin(a))}" r="2.100" style="fill:${k < on ? t.color : 'var(--c3)'}"/>`; }).join('') : '';
  return `<svg class="tier" width="${size}" height="${size}" viewBox="-3 -5 106 106" role="img" aria-label="Level ${level}, ${t.name}">${metal(u, t.color)}${rays}
  <polygon points="${poly(n, r, 50, cy, -90, star)}" fill="url(#${u}r)" stroke-linejoin="round" stroke="url(#${u}r)" stroke-width="5"/><polygon points="${poly(n, r - 5.5, 50, cy, -90, star)}" fill="url(#${u}f)" stroke="#000" stroke-opacity=".55" stroke-width="1.6" stroke-linejoin="round"/>
  ${i >= 2 ? `<polygon points="${poly(n, r - 9.5, 50, cy, -90, star)}" fill="none" style="stroke:${t.color}" stroke-opacity=".42" stroke-width="1.3" stroke-linejoin="round"/>` : ''}<polygon points="${poly(n, r - 6, 50, cy, -90, star)}" fill="url(#${u}g)" opacity=".7"/>
  ${top ? `<path d="M37 27 40.500 14l9.500 8 9.500-8L63 27z" fill="url(#${u}r)"/>` : ''}<text x="50" y="${n === 3 ? 66 : top ? 60 : 57.500}" text-anchor="middle" fill="#fff" class="tn" font-size="${level > 99 ? 21 : r < 40 ? 24 : 27}">${level}</text>${pips}</svg>`;
}
export function rankEmblem(r, size = 56, div = 0) {
  const k = RANKS[r], c = k.color, u = 'r' + ++uid, n = div ? 4 - div : 0, light = mix(c, 28, '#fff'), metalic = `fill="url(#${u}r)" stroke="#000" stroke-opacity=".45"`;
  // De pijlen zijn je stap binnen de rank: I is er één, III zijn er drie. Een hele rank, zoals op een medaille, heeft een ster.
  const gap = 15.5, y0 = 52 + ((n - 1) * gap) / 2 - (n > 2 ? 1.5 : 0), arrows = Array.from({ length: n }, (_, i) => `<path d="M35.500 ${(y0 - i * gap).toFixed(1)}l14.500-10.500 14.500 10.500" fill="none" style="stroke:${i === n - 1 && n > 1 ? light : c}" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/>`).join('');
  const star = `<path d="M50 27.500l6.200 12.800 14 2-10.200 9.900 2.400 14L50 59.600 37.600 66.200l2.400-14-10.200-9.900 14-2z" style="fill:${c}" stroke="${light}" stroke-width="1.600" stroke-linejoin="round"/>`;
  // Hoe hoger de rank, hoe rijker de rand: klinknagels, een balk, lauwer, een steen, vleugels, punten, een kroon en stralen.
  const both = (p) => p + `<g transform="matrix(-1 0 0 1 100 0)">${p}</g>`, on = (...l) => l.includes(r);
  const deco = (on(9) ? Array.from({ length: 12 }, (_, i) => `<path d="M50-1v${i % 2 ? 5 : 9}" transform="rotate(${i * 30} 50 48)" style="stroke:${c}" stroke-width="2.600" stroke-linecap="round" opacity="${i % 2 ? 0.55 : 1}"/>`).join('') : '')
    + (on(5) ? both(`<path d="M21 34C9 32 4 41 2 52c8-3 13-1 17 2 0-7 0-14 2-20z" ${metalic}/>`) : '')
    + (on(6, 7, 8, 9) ? both(`<path d="M22 26C7 25 2 36 0 49c8-3 13-1 17 2-6 0-10 4-12 11 7-3 12-1 16 3z" ${metalic}/>`) : '')
    + (on(3) ? both([[17, 70, 38], [11.500, 57, 18], [10.500, 43, -4]].map(([x, y, a]) => `<ellipse cx="${x}" cy="${y}" rx="4.400" ry="8.400" transform="rotate(${-a} ${x} ${y})" ${metalic}/>`).join('')) : '')
    + (on(7) ? `<path d="M34 12 39-1l6 9 5-11 5 11 6-9 5 13z" ${metalic}/>` : on(8, 9) ? `<path d="M31 13 34-3l9 8 7-10 7 10 9-8 3 16z" ${metalic}/><g style="fill:${light}"><circle cx="34" cy="-2.500" r="2.200"/><circle cx="50" cy="-4.500" r="2.600"/><circle cx="66" cy="-2.500" r="2.200"/></g>` : '');
  const front = (on(1) ? [[50, 9.500], [22, 22], [78, 22], [21.500, 50], [78.500, 50], [50, 90]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="2.500" style="fill:${light}" stroke="#000" stroke-opacity=".4" stroke-width=".7"/>`).join('') : '')
    + (on(4, 5, 6) ? `<path d="M50-1.500l8.500 8-8.500 11-8.500-11z" style="fill:${light}" stroke="#000" stroke-opacity=".5"/><path d="M50-1.500V17.500l8.500-11z" style="fill:${c}" opacity=".75"/>` : '');
  return `<svg class="rank" width="${size}" height="${size}" viewBox="-2 -8 104 106" role="img" aria-label="${k.name}${n ? ' ' + 'I'.repeat(n) : ''}">${metal(u, c)}${deco}
  <path d="M50 5 82 18V49C82 70 69 84 50 94 31 84 18 70 18 49V18Z" fill="url(#${u}r)"/><path d="M50 12.500 75.500 23V49.500C75.500 66 65.500 78 50 86 34.500 78 24.500 66 24.500 49.500V23Z" fill="url(#${u}f)" stroke="#000" stroke-opacity=".55" stroke-width="1.600"/>
  <path d="M50 12.500V86C34.500 78 24.500 66 24.500 49.500V23Z" fill="#fff" opacity=".055"/><path d="M50 14 74 24V40C60 44 40 44 26 40V24Z" fill="url(#${u}g)" opacity=".55"/>${on(2) ? `<path d="M50 17 71.500 26V49.500C71.500 63.500 63 74 50 81 37 74 28.500 63.500 28.500 49.500V26Z" fill="none" style="stroke:${c}" stroke-width="1.700" opacity=".45"/>` : ''}${n ? arrows : star}${front}</svg>`;
}
export { achBadge, lockBadge, RARE, RARES, rareName } from './badges.js';
export const AV_COLORS = ['#39ff6a', '#4ba3ff', '#ff7a45', '#b57bff', '#ffc53d', '#ff4d6d', '#5fd6c4', '#ff5edb', '#c3ccd1', '#a5e03d', '#7c8cff', '#f2f7f4'];
export const AV_ICONS = ['', 'dumbbell', 'flame', 'zap', 'rocket', 'mountain', 'swords', 'crown', 'anvil', 'sun', 'moon-star', 'biceps-flexed', 'gem', 'volcano'];
export function avatar(c, size = 44) {
  const a = c?.av || {}, col = AV_COLORS[a.c | 0] || AV_COLORS[0], fx = readFx(c?.fx), fr = fx ? fx.id : c?.fr | 0, s = fr ? Math.round(size * 0.785) : size, lo = size < 56;
  const inner = a.img ? `<img src="${esc(a.img)}" alt="" width="${s}" height="${s}">` : a.i && AV_ICONS.includes(a.i) ? icon(a.i, s * 0.52, 2.2) : `<b style="font-size:${s * 0.42}px">${esc((c?.name || '?').trim().slice(0, 1).toUpperCase())}</b>`;
  const av = `<span class="av" style="width:${s}px;height:${s}px;background:${col}">${inner}</span>`; if (!fr) return av;
  // Een klein embleem of getal bij de randen die met je meegroeien.
  const tag = fx?.id === 'rank' ? `<span class="fe">${rankEmblem(fx.k, Math.round(size * (lo ? 0.42 : 0.36)))}</span>` : fx?.id === 'streak' && fx.n && !lo ? `<span class="fe fn" style="font-size:${Math.max(12, Math.round(size * 0.125))}px">${fx.n}</span>` : '';
  return `<span class="fr${size >= 72 ? ' mv' : ''}" style="width:${size}px;height:${size}px">${av}${frameArt(fr, fx?.k || 0, lo)}${tag}</span>`;
}
// Uitleg: waar zet je je telefoon neer.
export function setupArt(kind) {
  const q = figureParts(0.96), phone = (x, y, r) => `<g transform="translate(${x} ${y}) rotate(${r})"><rect x="-5" y="-18" width="10" height="19" rx="2" fill="var(--g)"/><rect x="-3.700" y="-16.300" width="7.400" height="14" rx=".8" fill="var(--gink)"/><circle cx="0" cy="-14" r="1" fill="var(--g)"/></g>`;
  const man = `<g fill="var(--fig2)"><path d="${q.neck}"/><circle cx="${f1(q.head[0])}" cy="${f1(q.head[1])}" r="8.4"/><path d="${q.shin}"/><path d="${q.foot}"/><path d="${q.torso}"/></g><path class="shorts" d="${q.thigh}"/><g class="arm"><path d="${q.upper}"/><path d="${q.fore}"/><path d="${q.hand}"/></g>`;
  if (kind === 'side') return `<svg class="setup" viewBox="0 0 320 150" role="img" aria-label="${L('Telefoon op de vloer, van opzij', 'Phone on the floor, from the side')}"><path d="M0 118H320" stroke="var(--line2)"/><path d="M160 146 40 44H280Z" fill="var(--g)" opacity=".1"/><g transform="translate(82 47)">${man}</g><g transform="translate(160 147) scale(1.5)">${phone(0, 0, 0)}</g></svg>`;
  return `<svg class="setup" viewBox="0 0 320 150" role="img" aria-label="${L('Telefoon schuin van voren', 'Phone at an angle from the front')}"><path d="M0 118H320" stroke="var(--line2)"/><path d="M290 112 60 30V118Z" fill="var(--g)" opacity=".1"/><g transform="translate(58 47)">${man}</g><g transform="translate(290 120) scale(1.3)">${phone(0, 0, 9)}</g></svg>`;
}
