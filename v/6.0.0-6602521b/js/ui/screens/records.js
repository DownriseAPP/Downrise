// Records: wat je beste is, hoe het groeide, en wat je bijna verbetert. Alles komt uit je eigen trainingen.
import { L, T, num, esc, fmtDay } from '../../i18n.js';
import { icon } from '../icons.js';
import { records, almost, topOf, between } from '../../engine/records.js';
import { avgScore } from '../../engine/compute.js';
import { DIFF } from '../../engine/challenges.js';
import { line } from '../charts.js';
import { pbar, stat } from '../parts.js';
import { ui, store, live, bar, li, go, days, emptyBox } from './base.js';

// [icoon, naam, wat het getal betekent, hoe het getal eruitziet]
const plain = (r) => num(r.n);
const KIND = () => ({
  set: ['zap', L('Meeste op rij', 'Most in a row'), L('in één set', 'in one set'), plain], minute: ['timer', L('Meeste in een minuut', 'Most in a minute'), L('binnen zestig seconden', 'within sixty seconds'), plain],
  session: ['rocket', L('Meeste in een training', 'Most in a workout'), L('push-ups', 'push-ups'), plain], day: ['sunrise', L('Meeste op een dag', 'Most in a day'), L('push-ups', 'push-ups'), plain], week: ['calendar-range', L('Meeste in een week', 'Most in a week'), L('maandag tot en met zondag', 'Monday to Sunday'), plain],
  tech: ['ruler', L('Beste techniek', 'Best technique'), L('score, vanaf 10 push-ups goed in beeld', 'score, from 10 push-ups clearly seen'), plain], streak: ['flame', L('Langste streak', 'Longest streak'), L('dagen op rij', 'days in a row'), plain],
  challenge: ['swords', L('Zwaarste uitdaging', 'Hardest challenge'), L('die je haalde', 'you completed'), (r) => T(DIFF[r.n - 1])], growth: ['trending-up', L('Grootste sprong', 'Biggest leap'), L('in je record op rij', 'in your record in a row'), (r) => `${num(r.n)}%`],
});
const all = () => records(store.S, live()), when = (r, long) => fmtDay(r.day, long ? { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' } : { day: 'numeric', month: 'long', year: 'numeric' });
const unit = (k, d) => (k === 'growth' || k === 'tech' ? `+${num(d)}` : `+${num(d)}`);
function chance(x) {
  const [ic, t] = KIND()[x.kind], gone = { day: L('vandaag', 'today'), week: L('deze week', 'this week') }[x.kind], text = x.kind === 'streak' ? (x.left === 1 ? L('Morgen verbreek je hem', 'Tomorrow you break it') : L(`Nog ${days(x.left)} volhouden`, `Keep going for ${days(x.left)}`)) : x.live ? L(`Nog ${num(x.left)} ${gone}`, `${num(x.left)} more ${gone}`) : x.left === 1 ? L('Eén meer dan laatst en je verbreekt hem', 'One more than last time and you break it') : L(`Laatst kwam je er ${num(x.left)} tekort`, `Last time you were ${num(x.left)} short`);
  return `<${x.go ? `button data-a="${x.go}"` : 'div'} class="li ${x.go ? 'tap' : ''}"><span class="ico">${icon(ic)}</span><span class="gr col" style="gap:7px"><span class="row sp"><h3>${t}</h3><span class="xs mute nw">${num(x.now)} / ${num(x.best + 1)}</span></span>${pbar(x.pct, 'thin')}<span class="mute xs">${text}</span></span></${x.go ? 'button' : 'div'}>`;
}
const almostCard = (max = 4) => { const l = almost(store.S, live()).slice(0, max); return l.length ? `<section class="col"><h2>${L('Bijna verbeterd', 'Almost beaten')}</h2><div class="list">${l.map(chance).join('')}</div></section>` : ''; };
// De lijn van een record: trapjes, tot en met vandaag.
const climb = (k, l, h) => { const f = KIND()[k][3], d = l.map((r) => ({ label: fmtDay(r.day), tip: `${fmtDay(r.day, { day: 'numeric', month: 'short', year: '2-digit' })}: ${f(r)}`, v: r.n })), end = l.at(-1); if (end.day !== store.S.today && k !== 'growth') d.push({ label: L('nu', 'now'), tip: `${L('Vandaag', 'Today')}: ${f(end)}`, v: end.n }); return d.length > 1 ? line(d, { step: true, h, every: Math.ceil(d.length / 4), name: KIND()[k][1], fit: k !== 'challenge' }) : ''; };

// Twee prestaties naast elkaar. Van een training weten we ook hoe je hem deed.
function side(k, a, b) {
  const W = (r) => r.id && live().find((w) => w.id === r.id), x = W(a), y = W(b), f = KIND()[k][3], q = between(a, b), tempo = (w) => { const l = (w.r || []).filter((r) => r[3]); return l.length ? l.reduce((n, r) => n + r[1], 0) / l.length / 100 : 0; };
  const row = (t, p, s) => `<div><span class="num mute">${p}</span><span class="mute sm c">${t}</span><b class="num r">${s}</b></div>`, both = x && y && x !== y;
  return `<section class="card col"><h2>${L('Toen en nu', 'Then and now')}</h2><div class="then"><div class="hd"><span class="mute sm">${when(a)}</span><span></span><span class="mute sm r">${when(b)}</span></div><div class="top"><b class="num mute">${f(a)}</b><span class="c g b">${k === 'challenge' ? '' : unit(k, q.diff)}</span><b class="num r">${f(b)}</b></div>
    ${both && k !== 'session' ? row(L('in die training', 'in that workout'), num(x.reps), num(y.reps)) : ''}${both ? row(L('techniekscore', 'technique score'), num(avgScore(x)), num(avgScore(y))) + row(L('per push-up', 'per push-up'), `${num(tempo(x), 1)} s`, `${num(tempo(y), 1)} s`) + row('sets', num(x.sets.length), num(y.sets.length)) : ''}${k === 'growth' ? row(L('van en naar', 'from and to'), `${a.from} → ${a.to}`, `${b.from} → ${b.to}`) : ''}</div>
    <p class="mute sm">${k === 'challenge' || k === 'growth' ? L(`Daar zitten ${days(q.days)} tussen.`, `${days(q.days)} apart.`) : L(`In ${days(q.days)} ging je er ${q.pct}% op vooruit.`, `In ${days(q.days)} you improved by ${q.pct}%.`)}</p></section>`;
}
export const recordSubs = {
  records() {
    const S = store.S, R = all(), K = KIND(), top = topOf(R, 'set'), rest = Object.keys(K).filter((k) => k !== 'set'); if (!S.sessions || !top) return `${bar('Records')}${emptyBox('trophy', L('Je eerste training zet meteen een paar records', 'Your first workout sets a few records right away'), '', `<button class="btn s p" data-a="tab:train">${L('Begin met trainen', 'Start training')}</button>`)}`;
    const log = Object.entries(R).flatMap(([k, l]) => l.filter((r) => r.was && !r.live).map((r) => ({ ...r, k }))).sort((a, b) => (a.day < b.day ? 1 : -1)).slice(0, 10);
    return `${bar('Records')}<button class="card col goldc tap rech" data-a="open:record:set"><span class="row sp"><span class="row t8" style="color:#e8bd52">${icon('trophy', 24)}<b style="color:var(--ink)">${K.set[1]}</b></span>${go}</span><span class="row" style="align-items:flex-end;gap:14px"><b class="big num" style="font-size:84px">${num(top.n)}</b><span class="col t4" style="padding-bottom:6px">${top.was ? `<span class="g b">${L(`${num(top.n - top.was)} meer dan je vorige`, `${num(top.n - top.was)} more than your last`)}</span>` : ''}<span class="mute sm">${when(top)}</span></span></span>${climb('set', R.set, 140)}</button>
    <button class="btn p" data-a="mode:record">${icon('trophy')}${L('Ga voor een record', 'Go for a record')}</button>${almostCard()}
    <section class="col"><h2>${L('Al je records', 'All your records')}</h2><div class="list">${rest.map((k) => { const r = topOf(R, k), [ic, t, d, f] = K[k]; return r ? li(ic, t, `${k === 'challenge' ? esc(T(r.title)) : r.live ? L('Loopt nog door', 'Still running') : when(r)}`, `<b class="${k === 'challenge' ? 'sm nw' : 'num'}"${k === 'challenge' ? '' : ' style="font-size:27px"'}>${f(r)}</b>${go}`, `open:record:${k}`) : li(ic, t, { tech: L('Doe een training van 10 of meer', 'Do a workout of 10 or more'), growth: L('Verbeter een record van 10 of meer', 'Beat a record of 10 or more'), challenge: L('Haal je eerste uitdaging', 'Complete your first challenge') }[k] || L('Nog niet gezet', 'Not set yet'), '<b class="num mute" style="font-size:27px">-</b>'); }).join('')}</div></section>
    ${Object.keys(S.bestTimed).length ? `<section class="col"><h2>${L('Op tijd', 'Timed')}</h2><div class="sheetn three">${Object.entries(S.bestTimed).sort((a, b) => a[0] - b[0]).map(([s, n]) => stat(n, s < 60 ? `${s} s` : `${s / 60} min`)).join('')}</div></section>` : ''}
    ${log.length ? `<section class="col"><h2>${L('Laatst verbeterd', 'Latest improvements')}</h2><div class="list">${log.map((r) => li(K[r.k][0], K[r.k][1], fmtDay(r.day, { day: 'numeric', month: 'long' }), `<span class="nw"><span class="mute">${r.k === 'challenge' ? '' : K[r.k][3]({ n: r.was })}</span> <b class="num" style="font-size:19px">${K[r.k][3](r)}</b></span>`, `open:record:${r.k}`)).join('')}</div></section>` : ''}`;
  },
  record(k) {
    const l = all()[k] || [], q = KIND()[k]; if (!q || !l.length) return bar('Records'); const [ic, t, d, f] = q, b = l.at(-1), pick = ui.then?.k === k && l[ui.then.i] && ui.then.i < l.length - 1 ? ui.then.i : l.length - 2, a = l[pick];
    return `${bar(t)}<section class="c"><div class="big num" style="font-size:${k === 'challenge' ? 54 : 112}px">${f(b)}</div><p class="mute" style="margin-top:12px">${k === 'challenge' ? esc(T(b.title)) : d}</p><p class="mute sm">${b.live ? L('Loopt nog door', 'Still running') : when(b, true)}</p></section>
    ${a ? side(k, a, b) : `<section class="card row"><span class="ico">${icon('sparkles')}</span><p class="gr mute">${L('Dit is je eerste. Verbeter je hem, dan zie je hier hoe je groeit.', 'This is your first. Beat it, and you see here how you grow.')}</p></section>`}
    ${l.length > 1 ? `<section class="card col"><h2>${L('Door de tijd', 'Over time')}</h2>${climb(k, l)}</section>` : ''}
    <section class="col"><h2>${L('Geschiedenis', 'History')}</h2>${l.length > 2 ? `<p class="mute sm" style="margin-top:-8px">${L('Tik op een oude prestatie om hem naast je record te zetten.', 'Tap an old result to put it next to your record.')}</p>` : ''}<div class="list">${l.map((r, i) => { const me = i === l.length - 1, on = i === pick; return `<${me ? 'div' : `button data-a="then:${k}:${i}" aria-pressed="${on}"`} class="li ${me ? '' : 'tap'} ${on ? 'cho' : ''}"><span class="ico ${me ? 'gold' : ''}">${icon(me ? 'trophy' : on ? 'check' : ic, 21)}</span><span class="gr"><h3>${f(r)}</h3><span class="mute sm">${when(r)}</span></span>${r.was && k !== 'challenge' ? `<span class="g sm b">${unit(k, r.n - r.was)}</span>` : ''}</${me ? 'div' : 'button'}>`; }).reverse().slice(0, 40).join('')}</div></section>
    ${b.id ? `<button class="btn" data-a="workout:${esc(b.id)}">${icon('chart-column')}${L('Bekijk deze training', 'View this workout')}</button>` : ''}`;
  },
};
