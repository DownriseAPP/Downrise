// De boog achter je avatar op je profiel. Hij hoort bij de rand die je om je foto draagt: hoe zeldzamer, hoe meer er gebeurt.
// En de binnenkomst: wat er gebeurt als iemand je profiel opent. Alles is CSS op transform en opacity, dus een gewone telefoon merkt er niets van.
import { TIERS, RANKS } from '../engine/rules.js';
import { SPECIALS } from '../engine/frames.js';
const f = (n) => +n.toFixed(1), CX = 160, CY = 124; // het midden van de boog
const pt = (a, r) => { const q = ((a - 90) * Math.PI) / 180; return [f(CX + r * Math.cos(q)), f(CY + r * Math.sin(q))]; }, HALF = 122;
const arc = (r, a = HALF) => { const [x, y] = pt(-a, r), [z, w] = pt(a, r); return `M${x} ${y}A${r} ${r} 0 1 1 ${z} ${w}`; };
const line = (r, w, c, x = '') => `<path d="${arc(r)}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" ${x}/>`;
const each = (n, fn, a = HALF) => Array.from({ length: n }, (_, i) => fn(-a + (2 * a * i) / (n - 1), i)).join('');
const gem = (a, r, s, c) => { const [x, y] = pt(a, r); return `<path transform="translate(${x} ${y}) rotate(${f(a)})" d="M0 ${-s * 1.35}L${s} 0 0 ${s * 1.35}L${-s} 0Z" fill="${c}" stroke="#fff" stroke-opacity=".65"/>`; };
const grad = (id, l) => `<linearGradient id="${id}" x1="0" y1="0" x2="1" y2="1">${l.map((c, i) => `<stop offset="${f(i / (l.length - 1))}" stop-color="${c}"/>`).join('')}</linearGradient>`;
// c: hoofdkleur. Zwaardere bogen krijgen een brede, doorzichtige lijn eronder als gloed; een echt filter is op een telefoon te duur.
const plain = (c, gems = 0) => (id) => `<defs>${grad(id, [c, '#ffffff', c])}</defs>${line(118, 10, c, 'opacity=".13"')}${line(118, 2.6, `url(#${id})`)}${gems ? gem(0, 118, 5 + gems, c) : ''}${gems > 1 ? gem(-HALF, 118, 5, c) + gem(HALF, 118, 5, c) : ''}`;
const ART = {
  chalk: () => line(118, 3, '#eef3f0', 'stroke-dasharray="46 6 90 4 18 7" opacity=".85"') + line(112, 1.4, '#c9d3cd', 'stroke-dasharray="70 9 30 5" opacity=".5"'),
  neon: () => line(120, 13, '#2ad4ff', 'opacity=".16"') + line(108, 11, '#ff3fb4', 'opacity=".16"') + `<g class="hneon">${line(120, 3.4, '#8fecff')}${line(108, 2.6, '#ff8fd6')}</g>`,
  crystal: (id) => `<defs>${grad(id, ['#eafaff', '#5fc3f2', '#eafaff'])}</defs>${line(114, 14, '#5fc3f2', 'opacity=".14"')}${line(114, 3, `url(#${id})`)}${each(25, (a, i) => { const h = [22, 9, 15, 7, 18, 11][i % 6], [x, y] = pt(a, 114), [z, w] = pt(a + (i % 2 ? 1.6 : -1.6), 114 + h), [p, q] = pt(a - 2.2, 114), [s, t] = pt(a + 2.2, 114); return `<path d="M${p} ${q}L${z} ${w}L${x} ${y}Z" fill="#eafaff" opacity=".95"/><path d="M${s} ${t}L${z} ${w}L${x} ${y}Z" fill="#6fcdf6" opacity=".95"/>`; })}`,
  dragon: (id) => `<defs>${grad(id, ['#ff6a3c', '#c41e2a', '#ffc53d'])}</defs>${line(114, 16, '#ff3b2e', 'opacity=".16"')}${line(114, 9, '#3a080a')}${each(46, (a, i) => { const [x, y] = pt(a, 114); return `<path transform="translate(${x} ${y}) rotate(${f(a)})" d="M-4.600 3.600Q-5-3.400 0-6 5-3.400 4.600 3.600Z" fill="${i % 3 ? '#b3171f' : '#e8402f'}" stroke="#2a0608" stroke-width=".7"/>`; })}${each(11, (a) => { const [x, y] = pt(a, 119); return `<path transform="translate(${x} ${y}) rotate(${f(a)})" d="M-4 0 0-13 4 0Z" fill="url(#${id})"/>`; }, 112)}`,
  sun: (id) => `<defs>${grad(id, ['#ff4d6d', '#ffb347', '#c06bff'])}</defs>${line(114, 18, '#ffb347', 'opacity=".2"')}${line(114, 6, `url(#${id})`)}${line(105, 1.6, '#ffe7b0', 'opacity=".9"')}${gem(0, 114, 9, '#ffe08a')}${gem(-HALF, 114, 7, '#ffb347')}${gem(HALF, 114, 7, '#c06bff')}`,
};
// Wat draait staat in een eigen tekening. Zo draait de telefoon een plaatje rond in plaats van alles elke keer opnieuw te tekenen.
const SPIN = { sun: () => `${Array.from({ length: 30 }, (_, i) => { const a = i * 12, r = i % 2 ? 142 : 160, [x, y] = pt(a, r), [p, q] = pt(a - 2.4, 122), [s, t] = pt(a + 2.4, 122); return `<path d="M${p} ${q}L${x} ${y}L${s} ${t}Z" fill="${i % 3 === 0 ? '#ff4d6d' : i % 3 === 1 ? '#ffb347' : '#c06bff'}" opacity=".78"/>`; }).join('')}` };
const TINT = { season: '#8fd6ff', fifty: '#f0b429', streak: '#ff6a1f', total: '#aab6bb', pure: '#39e6a0', days: '#ffc53d', forge: '#ff7a2e', ult: '#bfe3ff' };
let uid = 0;
// fr: levelrand als getal, fx: bijzondere rand als 'soort:trap:getal'. Zonder rand geen boog.
export function halo(fr, fx) {
  const [id, k] = String(fx || '').split(':'), own = Object.hasOwn(SPECIALS, id) ? id : ''; if (!own && !(fr > 0)) return '';
  const make = ART[own] || (own ? plain(own === 'rank' ? RANKS[Math.min(9, +k || 0)].color : TINT[own] || '#39ff6a', own === 'ult' || own === 'days' || own === 'forge' ? 2 : 1) : plain(TIERS[fr].color, fr > 8 ? 2 : fr > 4 ? 1 : 0));
  const svg = (c, x) => `<svg${c} viewBox="0 0 320 ${CY + 84}">${x}</svg>`; return `<span class="halo h-${own || 'lv'}" aria-hidden="true">${SPIN[own] ? svg(' class="hspin"', SPIN[own]()) : ''}${svg('', make('hl' + ++uid))}</span>`;
}
// Binnenkomst. n losse deeltjes met een vaste plek, dus elke keer hetzelfde beeld.
const rnd = (s) => () => (s = (s * 16807) % 2147483647) / 2147483647;
const bits = (n, s, fn) => { const r = rnd(s); return Array.from({ length: n }, () => fn(r)).join(''); };
const SHOW = {
  sparks: () => bits(18, 11, (r) => { const a = r() * 6.283, d = 60 + r() * 120; return `<i style="--x:${f(Math.cos(a) * d)}px;--y:${f(Math.sin(a) * d - 30)}px;animation-delay:${f(r() * 0.25)}s"></i>`; }),
  snow: () => bits(26, 23, (r) => `<i style="left:${f(r() * 100)}%;--s:${f(3 + r() * 5)}px;--dx:${f(r() * 60 - 30)}px;animation-duration:${f(5 + r() * 5)}s;animation-delay:-${f(r() * 9)}s"></i>`),
  bolt: () => '<b></b><svg viewBox="0 0 390 300" preserveAspectRatio="none"><path d="M92-6 118 58 96 66 134 142 112 150 158 236"/><path d="M308-6 276 70 300 78 262 158 282 166 246 240"/></svg>',
  solar: () => `<b></b>${bits(22, 37, (r) => `<i style="left:${f(r() * 100)}%;--s:${f(3 + r() * 6)}px;--dx:${f(r() * 80 - 40)}px;animation-duration:${f(4 + r() * 4)}s;animation-delay:-${f(r() * 8)}s"></i>`)}`,
};
export const showFx = (id) => (SHOW[id] ? `<span class="pfx x-${id}" aria-hidden="true">${SHOW[id]()}</span>` : '');
