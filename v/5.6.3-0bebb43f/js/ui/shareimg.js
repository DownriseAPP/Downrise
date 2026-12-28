// Je resultaat als plaatje om te delen. Wordt op je telefoon getekend; er gaat niets naar een server.
import { L, T, num, esc, dateText } from '../i18n.js';
import { BRAND } from '../brand.js';
import { store } from '../data/store.js';
import { avgScore } from '../engine/compute.js';
import { RANKS } from '../engine/rules.js';
import { readFx } from '../engine/frames.js';
import { AV_COLORS } from './art.js';
import { drawAthlete, art } from './playercard.js';
import { achBadge, RARE, rareName, badgeDefs } from './badges.js';
import { frameArt } from './frames.js';
import { me, myRank, myWr, titleOf } from './screens/base.js';
import { shareFile, share } from './native.js';
import { playerCode } from '../engine/cosmetics.js';
import { icon } from './icons.js';
import { $, sheet as popup, toast } from './parts.js';
const W = 1080, H = 1350, load = (src) => new Promise((ok) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = src; });
// De basis van elk plaatje: zwart met een gloed, je foto met rand, je naam en je titel.
async function sheet(sub = null, [gx, gy, gr, col, a] = [W * 0.62, 830, 760, '#39ff6a', '3d']) {
  const c = document.createElement('canvas'), x = c.getContext('2d'), S = store.S, M = me(); c.width = W; c.height = H;
  await Promise.all(['900 100px Archivo', '600 40px Archivo'].map((f) => document.fonts?.load?.(f).catch(() => 0)));
  const txt = (t, px, py, size, { w: wt = 900, wide = true, col = '#f5f8f6', al = 'left', max } = {}) => { x.font = `${wt} ${wide ? 'expanded ' : ''}${size}px Archivo, system-ui, sans-serif`; x.textAlign = al; x.fillStyle = col; while (max && size > 20 && x.measureText(t).width > max) { size -= 4; x.font = `${wt} ${wide ? 'expanded ' : ''}${size}px Archivo, system-ui, sans-serif`; } x.fillText(t, px, py); return x.measureText(t).width; };
  x.fillStyle = '#000'; x.fillRect(0, 0, W, H); const g = x.createRadialGradient(gx, gy, 40, gx, gy, gr); g.addColorStop(0, col + a); g.addColorStop(1, col + '00'); x.fillStyle = g; x.fillRect(0, 0, W, H);
  // Wie: foto met rand en naam.
  const A = 176, ax = 72, ay = 92, s = A * 0.785, o = (A - s) / 2, av = M.av || {}, fx = readFx(M.fx), fr = fx ? fx.id : M.fr; x.save(); x.beginPath(); x.roundRect(ax + o, ay + o, s, s, s * 0.32); x.clip(); const im = av.img && (await load(av.img));
  if (im) x.drawImage(im, ax + o, ay + o, s, s); else { x.fillStyle = AV_COLORS[av.c | 0] || AV_COLORS[0]; x.fillRect(ax + o, ay + o, s, s); txt((M.name || '?').slice(0, 1).toUpperCase(), ax + A / 2, ay + A / 2 + 24, 68, { al: 'center', col: '#07110b' }); } x.restore();
  if (fr) { const P = 30, f = await load('data:image/svg+xml,' + encodeURIComponent(frameArt(fr, fx?.k || 0).replace('<svg class="fa" viewBox="0 0 100 100"', `<svg xmlns="http://www.w3.org/2000/svg" width="${A * 1.6}" height="${A * 1.6}" viewBox="${-P} ${-P} ${100 + 2 * P} ${100 + 2 * P}"`).replace('<defs>', '<style>.runner{stroke-dasharray:.01 99.99;stroke-dashoffset:-14}.trail,.pulse{opacity:0}</style><defs>'))); if (f) x.drawImage(f, ax - A * 0.3, ay - A * 0.3, A * 1.6, A * 1.6); }
  txt(M.name, 292, 172, 60, { max: 700 }); txt(sub || titleOf(S.level), 292, 228, 36, { w: 600, wide: false, col: '#9ba8a1' });
  return { c, x, txt, S };
}
export async function drawResult(w) {
  const { c, x, txt, S } = await sheet(), rk = myRank(S), sc = Math.round(avgScore(w));
  // Wat: het aantal, zo groot als het past.
  txt(String(w.reps), 62, 640, 400, { max: 940 }); txt(w.reps === 1 ? L('geldige push-up', 'valid push-up') : L('geldige push-ups', 'valid push-ups'), 72, 712, 46, { w: 650, wide: false, col: '#f5f8f6' });
  // Je avatar bovenin zijn push-up, op de groene lijn.
  await drawAthlete(x, 72, 1062 - ((W - 144) / 176) * 74.8, W - 144, myWr(), 1);
  // Drie cijfers die ertoe doen.
  [[sc || '-', L('techniek', 'technique'), '#f5f8f6'], [`${S.level}`, 'level', '#f5f8f6'], [rk.name, 'rank', RANKS[S.rank].color]].forEach(([v, t, col], i) => { const px = [72, 342, 592][i]; txt(String(v), px, 1186, 62, { col, max: i === 2 ? 420 : 230 }); txt(t, px, 1234, 32, { w: 600, wide: false, col: '#9ba8a1' }); });
  txt(BRAND.name, W - 72, 1316, 34, { al: 'right' }); if (S.streak > 1) txt(L(`${num(S.streak)} dagen streak`, `${num(S.streak)} day streak`), 72, 1316, 32, { w: 600, wide: false, col: '#9ba8a1' });
  return c;
}
export async function shareImage(w) { const c = await drawResult(w), b = await new Promise((r) => c.toBlob(r, 'image/png')); if (!b) return false; return shareFile(`${BRAND.name.toLowerCase()}-${w.reps}-push-ups.png`, b, L(`${w.reps} push-ups met ${BRAND.name}`, `${w.reps} push-ups with ${BRAND.name}`)); }
const send = async (c, file, title) => { const b = await new Promise((r) => c.toBlob(r, 'image/png')); return b ? shareFile(file, b, title) : false; }, grey = { w: 600, wide: false, col: '#9ba8a1' };
// Je jaar op één plaatje: het totaal, de maanden als balken en vier cijfers.
async function drawYear(Y) {
  const { c, x, txt } = await sheet(L(`Mijn ${Y.y}${Y.open ? ' tot nu toe' : ''}`, `My ${Y.y}${Y.open ? ' so far' : ''}`)); txt(num(Y.q.reps), 62, 560, 290, { max: 950 }); txt('push-ups', 72, 632, 46, { w: 650, wide: false });
  const top = Math.max(1, ...Y.months.map((m) => m[1])), w = (W - 144) / 12; Y.months.forEach(([, v], i) => { const h = Math.max(6, (v / top) * 250); x.fillStyle = v === top ? '#39ff6a' : v ? '#2a7d43' : '#1d2321'; x.beginPath(); x.roundRect(72 + i * w + 7, 960 - h, w - 14, h, Math.min(12, h / 2)); x.fill(); txt(L('JFMAMJJASOND', 'JFMAMJJASOND')[i], 72 + i * w + w / 2, 1004, 28, { ...grey, al: 'center' }); });
  [[Y.q.active, L('dagen getraind', 'days trained')], [Y.top, L('beste set', 'best set')], [Y.rec, L('records', 'records')], [Y.ach.length, 'badges']].forEach(([v, t], i) => { const px = 72 + i * 246; txt(num(v), px, 1150, 72, { max: 220 }); txt(t, px, 1196, 28, { ...grey, max: 230 }); }); txt(BRAND.name, W - 72, 1316, 34, { al: 'right' }); return c;
}
export const shareYear = async (Y) => send(await drawYear(Y), `${BRAND.name.toLowerCase()}-${Y.y}.png`, L(`${num(Y.q.reps)} push-ups in ${Y.y}`, `${num(Y.q.reps)} push-ups in ${Y.y}`));
// Een badge op een plaatje: groot, met wat je ervoor deed en wanneer. De gloed heeft de kleur van de zeldzaamheid.
async function drawBadge(a, ts) {
  const col = RARE[a.rarity], { c, x, txt } = await sheet(null, [W / 2, 620, 700, col, '66']);
  const im = await art(achBadge(a, true, 560), 560, 560, badgeDefs()); if (im) x.drawImage(im, W / 2 - 280, 340, 560, 560); txt(rareName(a.rarity), W / 2, 985, 38, { w: 750, wide: false, al: 'center', col }); txt(a.name, W / 2, 1062, 76, { al: 'center', max: 940 }); txt(T(a.desc), W / 2, 1124, 36, { ...grey, al: 'center', max: 940 }); txt(dateText(new Date(ts), { day: 'numeric', month: 'long', year: 'numeric' }), W / 2, 1176, 30, { ...grey, al: 'center' }); txt(BRAND.name, W - 72, 1316, 34, { al: 'right' }); return c;
}
export const shareBadge = async (a, ts) => send(await drawBadge(a, ts), `${BRAND.name.toLowerCase()}-badge.png`, L(`Ik heb de badge ${a.name} gehaald in ${BRAND.name}`, `I earned the ${a.name} badge in ${BRAND.name}`));

// Een uitnodiging voor een vriend: een kaart met jouw avatar en record, en een bericht met de download en je spelersnummer.
function inviteText(url = '') {
  const S = store.S, me_ = store.profile.name, code = store.uid && store.adapter ? playerCode(store.uid) : '', steps = [url && L(`Download de app (Android): ${url}`, `Download the app (Android): ${url}`), BRAND.webUrl && L(`iPhone: open ${BRAND.webUrl} in Safari`, `iPhone: open ${BRAND.webUrl} in Safari`), code && L('Maak een account aan', 'Create an account'), code && L(`Ga naar Profiel, Vrienden en zoek op mijn spelersnummer: ${code}`, `Go to Profile, Friends and search for my player number: ${code}`)].filter(Boolean);
  return [L(`${me_} daagt je uit op ${BRAND.name}!`, `${me_} challenges you on ${BRAND.name}!`), L('Je zet je telefoon neer, doet push-ups en de camera telt ze. Zo zien we eerlijk wie er meer doet.', 'You put your phone down, do push-ups and the camera counts them. A fair way to see who does more.') + (S.bestSet > 4 ? L(` Mijn record is ${num(S.bestSet)} op rij. Kom jij daaroverheen?`, ` My record is ${num(S.bestSet)} in a row. Can you beat it?`) : ''), steps.length > 1 ? L('Zo doe je mee:', 'How to join:') + '\n' + steps.map((t, i) => `${i + 1}. ${t}`).join('\n') : steps[0] || ''].filter(Boolean).join('\n\n');
}
async function drawInvite() {
  const S = store.S, code = store.uid && store.adapter ? playerCode(store.uid) : '', { c, x, txt } = await sheet(L('nodigt je uit', 'invites you'));
  txt(L('Kun jij', 'Can you'), 68, 462, 116); txt(L('mij verslaan?', 'beat me?'), 68, 590, 116, { max: 950, col: '#39ff6a' }); await drawAthlete(x, 72, 1030 - ((W - 144) / 176) * 74.8, W - 144, myWr(), 1);
  if (S.bestSet > 4) { txt(num(S.bestSet), 70, 1172, 104, { max: 250 }); txt(L('op rij is mijn record', 'in a row is my record'), 72, 1222, 34, { w: 600, wide: false, col: '#9ba8a1' }); } else { txt(L('Push-ups, geteld', 'Push-ups, counted'), 72, 1150, 52, { w: 750, wide: false }); txt(L('door je camera', 'by your camera'), 72, 1212, 52, { w: 750, wide: false }); }
  if (code) { x.fillStyle = '#39ff6a'; x.beginPath(); x.roundRect(560, 1088, 448, 146, 36); x.fill(); txt(L('Mijn spelersnummer', 'My player number'), 784, 1140, 32, { w: 700, wide: false, al: 'center', col: '#03200c' }); txt(code, 784, 1204, 56, { al: 'center', col: '#03200c', max: 400 }); }
  txt(BRAND.name, W - 72, 1316, 34, { al: 'right' }); return c;
}
// Eerst zelf zien wat je vriend krijgt, dan pas versturen.
export function inviteSheet(url = '') {
  const text = inviteText(url); popup(`<h2>${L('Nodig een vriend uit', 'Invite a friend')}</h2><div class="pcard inv" data-c aria-busy="true"></div><p class="invt sm">${esc(text)}</p>${url || BRAND.webUrl ? '' : `<p class="mute sm">${L('Er zit geen downloadlink bij, want die is er in deze versie niet.', 'There is no download link, because this version does not have one.')}</p>`}<button class="btn o" data-k>${L('Alleen het bericht versturen', 'Send only the message')}</button><div class="stick"><button class="btn p" data-s disabled>${icon('share-2')}${L('Uitnodiging versturen', 'Send invitation')}</button></div>`, async (e) => {
    const told = (r) => { if (r === 'copied') toast(L('Gekopieerd. Plak het in een bericht.', 'Copied. Paste it into a message.')); }; $('[data-k]', e).onclick = () => share(text).then(told, () => {});
    const c = await drawInvite().catch(() => null), b = c && await new Promise((r) => c.toBlob(r, 'image/png')), box = $('[data-c]', e), s = $('[data-s]', e); if (!e.isConnected) return; box.removeAttribute('aria-busy'); if (!b) return box.remove();
    c.setAttribute('role', 'img'); c.setAttribute('aria-label', L('Je uitnodiging als plaatje', 'Your invitation as an image')); box.replaceChildren(c); s.disabled = false; s.onclick = async () => { s.disabled = true; try { await shareFile(`${BRAND.name.toLowerCase()}-uitnodiging.png`, b, L(`${store.profile.name} daagt je uit op ${BRAND.name}`, `${store.profile.name} challenges you on ${BRAND.name}`), text); } catch { /* zelf geannuleerd */ } s.disabled = false; };
  });
}
