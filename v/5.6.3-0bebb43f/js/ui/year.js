// Je jaar in één beeld: elke dag een vakje, hoe feller hoe meer. Tik of schuif over de dagen en je ziet eronder wat je toen deed.
import { L, T, num, esc, fmtDay, clock, dateOf, dateText } from '../i18n.js';
import { icon } from './icons.js';
import { store, live } from '../data/store.js';
import { addDays, weekStart } from '../engine/rules.js';
import { RECORD_NAME } from './parts.js';
import { ui } from './screens/base.js';
const WEEKS = 52, HALF = 26, KIND = { set: 'zap', minute: 'timer', session: 'rocket', day: 'sunrise', week: 'calendar-range' };
const begin = () => addDays(weekStart(store.S.today), -7 * (WEEKS - 1));
// Hoe zwaar een dag was, naast je dagdoel van nu: 1 minder dan de helft, 2 op weg, 3 gehaald, 4 ruim erboven.
const heat = (n, goal) => (!n ? 0 : n < goal * 0.5 ? 1 : n < goal ? 2 : n < goal * 1.75 ? 3 : 4);
const trained = () => Object.keys(store.S.byDay).filter((d) => store.S.byDay[d].reps && d >= begin()).sort();
const picked = () => { const l = trained(); return ui.day && ui.day >= begin() && ui.day <= store.S.today ? ui.day : l.at(-1) || store.S.today; };
function half(from) {
  const S = store.S, goal = S.now.goals.daily, day = picked(), at = []; let m = '';
  const cells = Array.from({ length: HALF * 7 }, (_, i) => { const d = addDays(from, i), k = d > S.today ? 'x' : `h${heat(S.byDay[d]?.reps || 0, goal)}`; if (i % 7 === 0 && d.slice(0, 7) !== m) { const c = i / 7; if (at.length && c - at.at(-1)[0] < 3) at.pop(); at.push([c, dateText(dateOf(addDays(from, i + 6)), { month: 'short' }).replace('.', '')]); m = d.slice(0, 7); } return `<i class="${k}${d === day ? ' on' : ''}"></i>`; });
  return `<div><div class="hmon" aria-hidden="true">${at.filter(([c]) => c < HALF - 1).map(([c, t]) => `<span style="left:${((c / HALF) * 100).toFixed(2)}%">${esc(t)}</span>`).join('')}</div><div class="hmap" data-from="${from}">${cells.join('')}</div></div>`;
}
// Wat er op de gekozen dag gebeurde. Een dag zonder training is een rustdag, geen gemiste dag.
function detail() {
  const S = store.S, d = picked(), q = S.byDay[d], l = trained(), i = l.findIndex((x) => x >= d), prev = l[(i < 0 ? l.length : i) - 1], next = l.find((x) => x > d), ws = live().filter((w) => w.day === d && w.reps), rec = S.recLog.filter((r) => r.day === d), top = [...new Map(rec.map((r) => [r.kind, r])).values()];
  const cell = (v, t) => `<span><b class="num">${v}</b><span class="mute sm">${t}</span></span>`, step = (to, ic, t) => `<button class="ib" data-yday="${to || ''}" aria-label="${t}" ${to ? '' : 'disabled style="opacity:.3"'}>${icon(ic, 24)}</button>`;
  return `<div class="row sp">${step(prev, 'chevron-left', L('Vorige trainingsdag', 'Previous training day'))}<h3 class="c cap">${fmtDay(d, { weekday: 'long', day: 'numeric', month: 'long' })}</h3>${step(next, 'chevron-right', L('Volgende trainingsdag', 'Next training day'))}</div>
  ${q?.reps ? `<div class="trio four">${cell(num(q.reps), 'push-ups')}${cell(q.sessions, q.sessions === 1 ? L('training', 'workout') : L('trainingen', 'workouts'))}${cell(clock(q.secs), L('actief', 'active'))}${cell(q.best, L('op rij', 'in a row'))}</div>${top.map((r) => `<p class="row t8 sm"><span style="color:#e8bd52">${icon(KIND[r.kind] || 'trophy', 18)}</span><span class="gr"><b>${L('Nieuw record', 'New record')}</b> <span class="mute">${T(RECORD_NAME[r.kind])}: ${num(r.n)}</span></span></p>`).join('')}${ws.length ? `<button class="btn s" data-a="${ws.length === 1 ? `workout:${esc(ws[0].id)}` : `dayw:${d}`}">${ws.length === 1 ? L('Bekijk de training', 'View the workout') : L(`Bekijk de ${ws.length} trainingen`, `View the ${ws.length} workouts`)}</button>` : ''}` : `<p class="mute sm c">${d === S.today ? L('Vandaag nog niet getraind.', 'No workout yet today.') : S.frozen.includes(d) ? L('Rustdag. Een streak freeze hield je streak vast.', 'Rest day. A streak freeze kept your streak.') : L('Rustdag. Daar word je ook sterker van.', 'Rest day. That makes you stronger too.')}</p>`}`;
}
export function yearMap() {
  const w0 = begin();
  return `<div class="ymap col">${half(w0)}${half(addDays(w0, HALF * 7))}<div class="row sp sm mute"><span>${L('Rustig', 'Light')}</span><span class="row hkey" aria-hidden="true">${[1, 2, 3, 4].map((k) => `<i class="h${k}"></i>`).join('')}</span><span>${L('Zwaar', 'Heavy')}</span></div><div class="yday col" aria-live="polite">${detail()}</div></div>`;
}
export const yearCount = () => trained().length;
// Vinger op de kaart: het vakje eronder is de dag. Alleen dit blokje ververst, dus schuiven blijft vloeiend.
export function bindYear(v) {
  for (const y of v.querySelectorAll('.ymap')) {
    const show = (d) => { if (!d || d === picked()) return; ui.day = d; y.querySelector('.hmap .on')?.classList.remove('on'); for (const m of y.querySelectorAll('.hmap')) { const i = Math.round((dateOf(d) - dateOf(m.dataset.from)) / 864e5); if (i >= 0 && i < HALF * 7) m.children[i].classList.add('on'); } y.querySelector('.yday').innerHTML = detail(); };
    for (const m of y.querySelectorAll('.hmap')) {
      const at = (e) => { const r = m.getBoundingClientRect(), c = Math.max(0, Math.min(HALF - 1, Math.floor(((e.clientX - r.left) / r.width) * HALF))), k = Math.max(0, Math.min(6, Math.floor(((e.clientY - r.top) / r.height) * 7))), d = addDays(m.dataset.from, c * 7 + k); show(d > store.S.today ? store.S.today : d); };
      let down = false; m.addEventListener('pointerdown', (e) => { down = true; try { m.setPointerCapture(e.pointerId); } catch { /* losse muis */ } }); m.addEventListener('pointermove', (e) => { if (down) at(e); }); m.addEventListener('pointerup', (e) => { if (down) at(e); down = false; }); m.addEventListener('pointercancel', () => { down = false; });
    }
    y.addEventListener('click', (e) => { const b = e.target.closest('[data-yday]'); if (b?.dataset.yday) { const back = b.getAttribute('aria-label'); show(b.dataset.yday); [...y.querySelectorAll('[data-yday]')].find((x) => x.getAttribute('aria-label') === back)?.focus({ preventScroll: true }); } });
  }
}
