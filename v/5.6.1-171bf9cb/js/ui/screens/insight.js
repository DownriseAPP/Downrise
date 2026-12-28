// Twee schermen die verder terugkijken: je techniek week voor week, en je jaar in cijfers. Alles komt uit je eigen trainingen.
import { L, num, esc, fmtDay, dateOf, dateText, dur } from '../../i18n.js';
import { icon } from '../icons.js';
import { stats, PARTS } from '../../engine/compute.js';
import { techOf } from '../../engine/form.js';
import { records } from '../../engine/records.js';
import { addDays, weekStart, weekday, monthKey, dayKey } from '../../engine/rules.js';
import { ACH } from '../../engine/achievements.js';
import { bars, line } from '../charts.js';
import { stat, delta, seg } from '../parts.js';
import { RARES } from '../badges.js';
import { achBadge } from '../art.js';
import { ui, store, live, bar, emptyBox, li, go } from './base.js';
import { PART, TIP, scoreColor } from './stats.js';

const ENOUGH = 10; // onder tien push-ups in een week zegt een gemiddelde niets, dus dan laten we die week leeg
const LINES = () => ({ score: L('Score', 'Score'), ...PART(), even: L('Gelijkmatig', 'Evenness') });
// Per week: [maandag, aantal push-ups, {score, depth, ...}]. Trainingen die niet meetellen doen ook hier niet mee.
let memo = [null, 0, null];
function techWeeks(n) {
  const S = store.S; if (memo[0] === S && memo[1] === n) return memo[2]; const w0 = weekStart(S.today), even = {}; for (const w of live()) { const v = S.verdict[w.id]; if (!v || v.void || w.reps < 6) continue; const e = techOf(w).even; if (e != null) (even[weekStart(w.day)] ||= []).push([e, w.reps]); }
  const out = Array.from({ length: n }, (_, i) => { const a = addDays(w0, -7 * (n - 1 - i)), q = stats(S, a, addDays(a, 6)), E = even[a], k = q.reps >= ENOUGH; return [a, q.reps, { score: k ? q.score : null, ...Object.fromEntries(PARTS.map((p, z) => [p, k ? q.parts?.[z] ?? null : null])), even: k && E ? E.reduce((s, [e, m]) => s + e * m, 0) / E.reduce((s, [, m]) => s + m, 0) : null }]; }); memo = [S, n, out]; return out;
}
// Van je eerste twee weken met cijfers naar je laatste twee. Eén week kan toeval zijn.
function shift(l, k) { const v = l.map((w) => w[2][k]).filter((x) => x != null); if (v.length < 3) return null; const m = (q) => q.reduce((a, b) => a + b, 0) / q.length, z = Math.min(2, v.length >> 1); return [m(v.slice(0, z)), m(v.slice(-z))]; }
const LONGS = () => [['8', L('8 weken', '8 weeks')], ['12', L('12 weken', '12 weeks')], ['26', L('Half jaar', 'Half a year')]];

// ---- Het jaar ----
const years = () => [...new Set(Object.keys(store.S.byDay).filter((d) => store.S.byDay[d].reps).map((d) => d.slice(0, 4)))].sort().reverse();
export function yearOf(y) {
  const S = store.S, from = `${y}-01-01`, to = `${y}-12-31` > S.today ? S.today : `${y}-12-31`, q = stats(S, from, to), months = Array.from({ length: 12 }, (_, i) => { const k = `${y}-${String(i + 1).padStart(2, '0')}`; return [k, S.months[k]?.reps || 0, k <= monthKey(S.today)]; }), wd = Array(7).fill(0); for (const d of q.days) wd[(weekday(d.day) + 6) % 7] += d.reps;
  const R = records(S, live()), rec = Object.values(R).flat().filter((r) => r.was && r.day.startsWith(y) && !r.live).length, ach = Object.entries(S.ach).filter(([id, ts]) => ACH[id] && dayKey(ts).startsWith(y)).map(([id]) => ACH[id]).sort((a, b) => RARES.indexOf(b.rarity) - RARES.indexOf(a.rarity)), on = q.days.filter((d) => d.on); let run = 0, best = 0; for (const d of q.days) { run = d.on ? run + 1 : 0; best = Math.max(best, run); }
  const lv = S.levelLog.filter((e) => dayKey(e.ts).startsWith(y)).at(-1)?.level, first = on.slice(0, 5), last = on.slice(-5), avg = (l) => { const z = l.filter((d) => d.score != null); return z.length ? z.reduce((a, d) => a + d.score, 0) / z.length : null; };
  return { y, q, months, wd, rec, ach, run: best, top: Math.max(0, ...q.days.map((d) => d.best)), lv, won: S.chLog.filter((c) => !c.missed && dayKey(c.ts).startsWith(y)).length, form: on.length >= 10 ? [avg(first), avg(last)] : null, open: y === S.today.slice(0, 4) };
}
const monthName = (k, o = 'long') => fmtDay(k + '-01', { month: o });
export const insightSubs = {
  techweeks() {
    const n = +(ui.tw || 12), l = techWeeks(n), N = LINES(), k = N[ui.tp] ? ui.tp : 'score', have = l.filter((w) => w[2].score != null), pts = l.map((w) => ({ label: fmtDay(w[0]), tip: `${L('Week van', 'Week of')} ${fmtDay(w[0])}: ${w[2][k] == null ? '-' : Math.round(w[2][k])}`, v: w[2][k] == null ? null : Math.round(w[2][k]) })), ch = Object.keys(N).map((p) => [p, shift(l, p)]).filter(([, s]) => s), up = ch.filter(([p, s]) => p !== 'score' && s[1] - s[0] >= 2).sort((a, b) => b[1][1] - b[1][0] - (a[1][1] - a[1][0]))[0], low = ch.filter(([p]) => TIP()[p]).sort((a, b) => a[1][1] - b[1][1])[0], z = shift(l, k);
    if (have.length < 2) return `${bar(L('Techniek per week', 'Technique by week'))}${emptyBox('ruler', L('Nog even trainen', 'Keep training a bit'), L('Vanaf twee weken met minstens 10 push-ups zie je hier hoe je techniek zich ontwikkelt.', 'From two weeks with at least 10 push-ups you see here how your technique develops.'))}`;
    const shown = pts.filter((p) => p.v != null);
    return `${bar(L('Techniek per week', 'Technique by week'))}${seg('techspan', LONGS(), String(n), L('Periode', 'Period'))}
    <section class="card col"><div class="chips slide" role="group" aria-label="${L('Onderdeel', 'Part')}">${Object.entries(N).map(([p, t]) => `<button class="chip" data-a="techpart:${p}" aria-pressed="${p === k}">${t}</button>`).join('')}</div>${shown.length > 1 ? line(shown, { every: Math.ceil(shown.length / 5), name: N[k], fit: true }) : `<p class="mute sm">${k === 'posture' ? L('Je houding is alleen van opzij te zien. In deze weken stond je telefoon voor je.', 'Your posture can only be seen from the side. In these weeks your phone was in front of you.') : L('Hier zijn nog te weinig weken voor.', 'Not enough weeks for this yet.')}</p>`}${z ? `<div class="row sp"><span class="mute sm">${L('Eerste twee weken naast de laatste twee', 'First two weeks next to the last two')}</span><span class="nw"><span class="mute num">${Math.round(z[0])}</span> <b class="num" style="font-size:22px">${Math.round(z[1])}</b> ${delta(Math.round(z[1]), Math.round(z[0]), { unit: '' })}</span></div>` : ''}</section>
    <section class="card col"><h2>${L('Per onderdeel', 'By part')}</h2><div class="tech">${Object.keys(N).filter((p) => p !== 'score').map((p) => { const s = shift(l, p), v = have.map((w) => w[2][p]).filter((x) => x != null).at(-1); return `<div><span class="gr col t4"><span class="row sp"><span class="b">${N[p]}</span><span class="nw">${s ? delta(Math.round(s[1]), Math.round(s[0]), { unit: '' }) : ''} <b class="num ${v == null ? 'mute' : ''}">${v == null ? '-' : Math.round(v)}</b></span></span>${v == null ? '' : `<span class="pb thin"><i style="width:${Math.round(v)}%;background:${scoreColor(v)}"></i></span>`}</span></div>`; }).join('')}</div></section>
    ${up ? `<div class="note">${icon('trending-up', 22)}<span class="gr"><b>${L('Hier ging je het meest vooruit', 'You improved the most here')}: ${N[up[0]].toLowerCase()}</b><br><span class="mute sm">${L(`Van ${Math.round(up[1][0])} naar ${Math.round(up[1][1])}`, `From ${Math.round(up[1][0])} to ${Math.round(up[1][1])}`)}</span></span></div>` : ''}${low && low[1][1] < 88 ? `<div class="note">${icon('lightbulb', 22)}<span class="gr"><b>${L('Hier valt nog het meest te winnen', 'The most to gain is here')}: ${N[low[0]].toLowerCase()}</b><br><span class="mute sm">${TIP()[low[0]]}</span></span></div>` : ''}
    <p class="mute sm">${L(`Weken met minder dan ${ENOUGH} push-ups staan er niet bij. Alles is gemeten uit de hoeken en tijden die de camera zag.`, `Weeks with fewer than ${ENOUGH} push-ups are left out. Everything is measured from the angles and times the camera saw.`)}</p>`;
  },
  // In januari begint hij bij vorig jaar: dan is dat het jaar waar je op terugkijkt.
  year(arg) {
    const l = years(); if (!l.length) return `${bar(L('Jaaroverzicht', 'Year in review'))}${emptyBox('calendar-days', L('Nog niets om te laten zien', 'Nothing to show yet'), '')}`; const Y = yearOf(l.includes(arg) ? arg : l[1] && monthKey(store.S.today).endsWith('-01') ? l[1] : l[0]), q = Y.q, bestM = Y.months.slice().sort((a, b) => b[1] - a[1])[0], top = Y.wd.indexOf(Math.max(...Y.wd)), day = dateText(dateOf('2024-01-0' + (top + 1)), { weekday: 'long' });
    return `${bar(L('Jaaroverzicht', 'Year in review'), `<button class="ib" data-a="shareyear:${Y.y}" aria-label="${L('Delen', 'Share')}">${icon('share-2')}</button>`)}${l.length > 1 ? seg('yearpick', l.slice(0, 5).reverse().map((y) => [y, y]), Y.y, L('Jaar', 'Year')) : ''}
    <section class="c wide"><p class="mute">${Y.open ? L(`${Y.y} tot nu toe`, `${Y.y} so far`) : Y.y}</p><div class="big num" style="font-size:${q.reps > 9999 ? 84 : 112}px">${num(q.reps)}</div><p style="margin-top:12px;font-weight:650">push-ups</p><p class="mute sm">${L(`Op ${num(q.active)} ${q.active === 1 ? 'dag' : 'dagen'}, in ${num(q.sessions)} ${q.sessions === 1 ? 'training' : 'trainingen'}`, `On ${num(q.active)} ${q.active === 1 ? 'day' : 'days'}, in ${num(q.sessions)} ${q.sessions === 1 ? 'workout' : 'workouts'}`)}</p></section>
    <section class="card col"><h2>${L('Per maand', 'By month')}</h2>${bars(Y.months.map(([k, v]) => ({ label: monthName(k, 'narrow'), tip: `${monthName(k)}: ${num(v)}`, v, hot: k === bestM[0] && v > 0 })), { name: L('Push-ups per maand', 'Push-ups per month') })}${bestM[1] ? `<p class="mute sm">${L(`Je beste maand was ${monthName(bestM[0])}, met ${num(bestM[1])}. Op ${day} deed je er de meeste.`, `Your best month was ${monthName(bestM[0])}, with ${num(bestM[1])}. You did the most on ${day}s.`)}</p>` : ''}</section>
    <section class="sheetn">${stat(num(Y.top), L('beste set', 'best set'))}${stat(num(q.best[1]), `${L('beste dag', 'best day')}${q.best[0] ? `, ${fmtDay(q.best[0])}` : ''}`)}${stat(num(Y.run), L('dagen op rij', 'days in a row'))}${stat(q.secs >= 3600 ? `${num(q.secs / 3600, 1)} ${L('u', 'h')}` : dur(q.secs), L('trainingstijd', 'training time'))}${stat(num(Y.rec), Y.rec === 1 ? L('record verbeterd', 'record improved') : L('records verbeterd', 'records improved'))}${stat(num(Y.won), Y.won === 1 ? L('uitdaging gehaald', 'challenge completed') : L('uitdagingen gehaald', 'challenges completed'))}${stat(Y.lv ? num(Y.lv) : '-', L('level bereikt', 'level reached'))}${stat(Y.form ? Math.round(Y.form[1]) : q.score ? Math.round(q.score) : '-', L('techniekscore', 'technique score'), Y.form && Math.abs(Y.form[1] - Y.form[0]) >= 1 ? delta(Math.round(Y.form[1]), Math.round(Y.form[0]), { unit: '' }) : '')}</section>
    ${Y.ach.length ? `<section class="col"><h2>${Y.ach.length === 1 ? L('1 badge verdiend', '1 badge earned') : L(`${Y.ach.length} badges verdiend`, `${Y.ach.length} badges earned`)}</h2><div class="scroller">${Y.ach.slice(0, 12).map((a) => `<button class="col ce c t8" style="width:104px;align-content:start" data-a="ach:${a.id}">${achBadge(a, true, 80)}<span class="sm b" style="line-height:1.2">${esc(a.name)}</span></button>`).join('')}</div></section>` : ''}
    <button class="btn p" data-a="shareyear:${Y.y}">${icon('share-2')}${L('Mijn jaar delen', 'Share my year')}</button><div class="list">${li('trophy', 'Records', L('Al je beste prestaties', 'All your best results'), go, 'sub:records')}</div>`;
  },
};
