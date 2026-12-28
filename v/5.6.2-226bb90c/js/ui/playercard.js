// Je spelerskaart: een plaatje van je profiel om te delen. Wordt op je telefoon getekend; er gaat niets naar een server.
import { L, T, num, esc } from '../i18n.js';
import { BRAND } from '../brand.js';
import { store } from '../data/store.js';
import { RANKS } from '../engine/rules.js';
import { BACKS, owns, drawOf } from '../engine/outfit.js';
import { TITLES } from '../engine/cosmetics.js';
import { figure, tierBadge, rankEmblem, achBadge, RARE, rareName } from './art.js';
import { badgeDefs } from './badges.js';
import { sceneFile } from './scenes.js';
import { sharedStage } from './introstage.js';
import { litBase } from './litfigure.js';
import { icon } from './icons.js';
import { $, sheet, toast } from './parts.js';
import { shareFile } from './native.js';
import { myWr, myBack, myTitle, myRank, titleOf, bestAch, xpPct } from './screens/base.js';
const W = 1080, SIZE = { post: 1350, story: 1920 };
const load = (src) => new Promise((ok) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = src; });
// Een tekening uit de app als los plaatje. Daarin gelden de kleuren en het lettertype van de pagina niet, dus die gaan mee.
let font = null;
const fontCss = async () => (font ??= await fetch(new URL('../../vendor/fonts/archivo.woff2', import.meta.url)).then((r) => (r.ok ? r.arrayBuffer() : null)).then((b) => { if (!b) return ''; let s = ''; const u = new Uint8Array(b); for (let i = 0; i < u.length; i += 8192) s += String.fromCharCode(...u.subarray(i, i + 8192)); return `@font-face{font-family:Archivo;src:url(data:font/woff2;base64,${btoa(s)}) format('woff2');font-weight:100 900;font-stretch:62% 125%}`; }).catch(() => ''));
const VARS = '--g:#39ff6a;--ga:#39ff6a;--c3:rgba(255,255,255,.28);--c2:#1a1e1c;--line2:#59645e;--ink:#f5f8f6;--fig1:#f5f8f6;--fig2:#8b9b93';
export async function art(html, w, h = w, extra = '') {
  const [, tag, body] = html.match(/<svg([^>]*)>([\s\S]*)<\/svg>/), box = tag.match(/viewBox="([^"]+)"/)[1];
  return load('data:image/svg+xml,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="${box}" width="${w}" height="${h}" style="${VARS}"><style>${await fontCss()}.tn{font-family:Archivo,system-ui,sans-serif;font-weight:850;font-stretch:120%}</style>${extra}${body}</svg>`));
}
// De figuur met zijn kleding, op elke maat scherp. Met licht als dat kan, anders als tekening.
export async function drawAthlete(x, px, py, width, wr, fill = 0) {
  const S = width / 176, st = sharedStage(); x.save(); x.fillStyle = 'rgba(255,255,255,.24)'; const by = py + 74.8 * S, bar = (w, c) => { x.fillStyle = c; x.beginPath(); x.roundRect(px, by, w, 6 * S, 3 * S); x.fill(); };
  if (fill) { bar(width, 'rgba(255,255,255,.24)'); const g = x.createLinearGradient(px, 0, px + width, 0); g.addColorStop(0, '#1fce50'); g.addColorStop(1, '#5bff84'); bar(Math.max(6 * S, width * fill), g); }
  try {
    if (st && !st.owner && st.ready(true)) { const cv = st.cv, w = Math.round(176 * S * 1.32), h = Math.round(84 * S * 1.44), was = [cv.width, cv.height]; cv.width = w; cv.height = h; st.draw({ ...litBase, p: 0.97, S, time: 1.4, wear: drawOf(wr), org: [(10 + 176 * 0.16) * S, (2 + 84 * 0.36) * S] }); x.drawImage(cv, px - 176 * 0.16 * S, py - 84 * 0.36 * S); [cv.width, cv.height] = was; x.restore(); return true; }
  } catch { /* dan de tekening */ }
  const i = await art(figure(0.97, { wr }).replace(/<path d="M-10 71\.6H166"[^>]*>/, ''), 1760, 780, '<style>.shorts{fill:#262e2a}.arm path{fill:#39ff6a}.far path{fill:#333d38}</style>'); if (i) x.drawImage(i, px, py, width, (78 / 176) * width); x.restore(); return false;
}
export async function drawCard({ format = 'post', back = myBack() } = {}) {
  const S = store.S, p = store.profile, H = SIZE[format], story = format === 'story', c = document.createElement('canvas'), x = c.getContext('2d'), rk = myRank(S), ti = myTitle(), best = bestAch(S)[0]; c.width = W; c.height = H;
  await Promise.all(['900 100px Archivo', '600 40px Archivo'].map((f) => document.fonts?.load?.(f).catch(() => 0)));
  const put = (size, wt, wide) => { x.font = `${wt} ${wide ? 'expanded ' : ''}${size}px Archivo, system-ui, sans-serif`; };
  const txt = (t, px, py, size, { w = 900, wide = true, col = '#f5f8f6', al = 'left', max } = {}) => { put(size, w, wide); x.textAlign = al; x.fillStyle = col; while (max && size > 20 && x.measureText(t).width > max) { size -= 3; put(size, w, wide); } x.fillText(t, px, py); return x.measureText(t).width; };
  const up = story ? 266 : 85; // zo ligt de vloer van de achtergrond onder zijn handen
  const [bg, tier, emblem, badge] = await Promise.all([load('data:image/svg+xml,' + encodeURIComponent(sceneFile(back, S.banner?.rank ?? S.rank, W, H + up))), best ? null : art(tierBadge(S.level, 240), 240), art(rankEmblem(S.rank, 240, rk.div), 240), best ? art(achBadge(best, true, 260), 260, 260, badgeDefs()) : null]);
  // Achtergrond, naar onderen donkerder zodat de cijfers altijd leesbaar zijn.
  x.fillStyle = '#07090b'; x.fillRect(0, 0, W, H); if (bg) x.drawImage(bg, 0, -up, W, H + up); const floor = story ? 1180 : 868, g = x.createLinearGradient(0, floor - 60, 0, floor + 240); g.addColorStop(0, 'rgba(4,6,6,0)'); g.addColorStop(1, 'rgba(4,6,6,.86)'); x.fillStyle = g; x.fillRect(0, floor - 60, W, H);
  const t = x.createLinearGradient(0, 0, 0, story ? 620 : 430); t.addColorStop(0, 'rgba(4,6,6,.62)'); t.addColorStop(1, 'rgba(4,6,6,0)'); x.fillStyle = t; x.fillRect(0, 0, W, 640);
  const M = 72, top = story ? 250 : 116; txt(BRAND.name, M, top, 46); if (emblem) x.drawImage(emblem, W - M - 92, top - 72, 92, 92); txt(rk.name, W - M - 108, top - 6, 40, { al: 'right', w: 750, wide: false, col: RANKS[S.rank].color });
  txt(p.name, M - 5, top + 168, 128, { max: W - 2 * M }); txt(titleOf(S.level, ti), M, top + 234, 46, { w: 700, wide: false, max: 900, col: ti ? RARE[TITLES.find((q) => q.id === ti).rarity] : '#d3dcd7' });
  await drawAthlete(x, M, floor - ((W - 2 * M) / 176) * 74.8, W - 2 * M, myWr(), Math.max(0.03, xpPct(S)));
  // Drie cijfers die je zelf hebt verdiend, en je zeldzaamste badge.
  const y = floor + (story ? 190 : 176), cell = (W - 2 * M) / 3; [[num(S.total), 'push-ups'], [num(S.bestSet), L('op rij', 'in a row')], [num(S.level), 'level']].forEach(([v, n], i) => { const px = M + [0, 1.46, 2.28][i] * cell; txt(v, px - 3, y, 96, { max: [cell * 1.34, cell * 0.72, cell * 0.72][i] }); txt(n, px, y + 48, 36, { w: 600, wide: false, col: '#c3cec8' }); });
  if (badge) { const by = y + (story ? 118 : 86); x.drawImage(badge, M - 10, by, 156, 156); txt(best.name, M + 172, by + 72, 46, { w: 800, max: W - 2 * M - 180 }); txt(`${L('Zeldzaamste badge', 'Rarest badge')}, ${rareName(best.rarity)}`, M + 172, by + 122, 34, { w: 600, wide: false, col: RARE[best.rarity], max: W - 2 * M - 180 }); } else if (tier) x.drawImage(tier, M, y + 80, 150, 150);
  return c;
}
// Kiezen hoe hij eruitziet, en delen. Je kunt elke achtergrond nemen die je hebt vrijgespeeld.
export function cardSheet() {
  const S = store.S, mine = [...(S.banner && store.profile.look?.theme === 'rank' ? [{ id: 'rank', c: [RANKS[S.banner.rank].color, '#0b0d0c'], name: [L('Rankbanner', 'Rank banner'), 'Rank banner'] }] : []), ...BACKS.filter((b) => owns(b, S.level, S.ach, S.box))]; let format = 'post', back = myBack(), now = null, turn = 0;
  sheet(`<h2>${L('Je spelerskaart', 'Your player card')}</h2><div class="pcard" data-c aria-busy="true"></div><div class="seg" role="group" aria-label="${L('Formaat', 'Format')}"><button data-f="post">${L('Bericht', 'Post')}</button><button data-f="story">${L('Verhaal', 'Story')}</button></div>
  ${mine.length > 1 ? `<div class="chips slide dots" role="group" aria-label="${L('Achtergrond', 'Background')}">${mine.map((b) => `<button data-b="${b.id}" aria-label="${esc(T(b.name))}" style="background:linear-gradient(145deg,${b.c[0]},${b.c[1]})"></button>`).join('')}</div>` : ''}<div class="stick"><button class="btn p" data-s disabled>${icon('share-2')}${L('Deel mijn profiel', 'Share my profile')}</button></div>`, (e) => {
    const paint = async () => {
      const k = ++turn, box = $('[data-c]', e), s = $('[data-s]', e); s.disabled = true; e.querySelectorAll('[data-f]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.f === format)); e.querySelectorAll('[data-b]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.b === back));
      let c = null; try { c = await drawCard({ format, back }); } catch (x) { console.warn('kaart', x?.message); } if (k !== turn || !box.isConnected) return; now = c; box.removeAttribute('aria-busy'); if (!c) return void (box.innerHTML = `<p class="mute">${L('De kaart kan ik nu niet maken.', "I can't make the card right now.")}</p>`); c.setAttribute('role', 'img'); c.setAttribute('aria-label', L('Je spelerskaart', 'Your player card')); box.replaceChildren(c); s.disabled = false;
    }; paint();
    e.addEventListener('click', async (x) => {
      const f = x.target.closest('[data-f]'), b = x.target.closest('[data-b]'); if (f && f.dataset.f !== format) { format = f.dataset.f; paint(); } if (b && b.dataset.b !== back) { back = b.dataset.b; paint(); }
      if (!x.target.closest('[data-s]') || !now) return; const s = $('[data-s]', e); s.disabled = true;
      try { const blob = await new Promise((r) => now.toBlob(r, 'image/png')); if (!blob || !(await shareFile(`${BRAND.name.toLowerCase()}-profiel.png`, blob, L(`Mijn profiel op ${BRAND.name}`, `My profile on ${BRAND.name}`)))) throw 0; } catch (q) { if (q?.name !== 'AbortError') toast(L('Delen is niet gelukt of geannuleerd.', 'Sharing failed or was cancelled.')); } s.disabled = false;
    });
  });
}
