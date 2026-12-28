// Meldingen in de app, en herinneringen op telefoon wanneer REPUP als echte app draait.
import { L, T, num, pu, fmtDay } from '../i18n.js';
import { store, set } from '../data/store.js';
import { duels, requests, card, online } from '../online/link.js';
import { bk } from './backup.js';
import { kv } from '../data/idb.js';
import { isNative, planNotes, showNote, notesAllowed } from './native.js';
import { planReminders, nearBadge } from './reminders.js';
import { buildPlan } from '../engine/plan.js';
import { eventInfo } from './parts.js';
import { xpForLevel, MAX_LEVEL, dayKey, addDays, dayNum } from '../engine/rules.js';
import { TARGETS, targetState } from '../engine/targets.js';
const dateMs = (d) => new Date(`${d}T00:00:00`).getTime();
let read = 0; export const loadRead = async () => { read = (await kv.get('notes')) || 0; };
export const markRead = () => { read = Date.now(); kv.set('notes', read); };
const TYPE = { ach: 'ach', level: 'level', rank: 'rank', demote: 'rank', promo: 'rank', promofail: 'rank', season: 'rank', goal: 'goal', streak: 'streak', challenge: 'daily', event: 'daily', record: 'ach', chest: 'daily' }, GO = { chest: 'chests', ach: 'achievements', rank: 'ranks', demote: 'ranks', promo: 'ranks', promofail: 'ranks', season: 'ranks', level: 'levels', streak: 'streak', challenge: 'challenges', event: 'challenges', record: 'records' };
export function notes() {
  const S = store.S, out = []; if (!store.profile || !S) return out;
  const n = S.now, on = set().notif, now = Date.now(), h = new Date().getHours(), morning = new Date().setHours(6, 0, 0, 0), eve = new Date().setHours(+set().remind.slice(0, 2), +set().remind.slice(3), 0, 0), last = store.workouts.at(-1)?.end || 0;
  for (const c of requests()) out.push({ ts: c.at, icon: 'user-plus', text: L(`${c.name} wil vrienden worden`, `${c.name} wants to be friends`), go: 'friends' });
  if (on.duel) for (const d of duels()) if (d.state === 'open' && d.to === store.uid) out.push({ ts: d.ts, icon: 'swords', text: L(`${card(d.other)?.name || 'Een vriend'} heeft je uitgedaagd`, `${card(d.other)?.name || 'A friend'} challenged you`), go: 'duels' });
  if (on.duel) for (const d of duels()) if (d.state === 'over' && d.mode !== 'coop') { const ts = d.until || new Date(d.end + 'T23:59:59').getTime(); if (ts > now - 7 * 864e5 && ts <= now) out.push({ ts, icon: d.won ? 'trophy' : 'swords', text: d.won ? L(`Je hebt het duel tegen ${card(d.other)?.name || 'een vriend'} gewonnen`, `You won the duel against ${card(d.other)?.name || 'a friend'}`) : d.draw ? L(`Gelijkspel tegen ${card(d.other)?.name || 'een vriend'}`, `A draw against ${card(d.other)?.name || 'a friend'}`) : L(`${card(d.other)?.name || 'Een vriend'} won het duel. Tijd voor revanche?`, `${card(d.other)?.name || 'A friend'} won the duel. Time for a rematch?`), go: 'duels' }); }
  if (on.rank && S.promo && !n.goalMet && h >= 9) out.push({ ts: new Date().setHours(9, 0, 0, 0), icon: 'ticket', text: L(`Promotiewedstrijd loopt: ${S.promo.wins} van ${S.promo.need} dagen gehaald.`, `Promotion match running: ${S.promo.wins} of ${S.promo.need} days won.`), go: 'ranks' });
  if (on.streak && S.streak > 0 && !n.counted && !n.rest && h >= 17) out.push({ ts: new Date().setHours(17, 0, 0, 0), icon: 'flame', text: L(`Je streak van ${S.streak} ${S.streak === 1 ? 'dag' : 'dagen'} loopt vannacht af. Nog ${pu(n.goals.min - n.reps)}.`, `Your ${S.streak} day streak ends tonight. ${pu(n.goals.min - n.reps)} to go.`), go: 'train' });
  if (on.ach) { const b = nearBadge(S); if (b && (b.a.metric !== 'activeDays' || !n.reps)) out.push({ ts: last, icon: b.a.icon, text: T(b.title), go: 'achievements' }); }
  if (on.duel) { const c = store.contest; if (c?.winner && c.last.length > 1 && now < dateMs(c.from) + 2 * 864e5) out.push({ ts: dateMs(c.from), icon: 'trophy', text: c.winner === store.uid ? L('Je hebt de weekstrijd gewonnen', 'You won the weekly contest') : L(`${card(c.winner)?.name || 'Een vriend'} won de weekstrijd. Een nieuwe week, een nieuwe kans.`, `${card(c.winner)?.name || 'A friend'} won the weekly contest. New week, new chance.`), go: 'contest' }); }
  if (on.goal && !n.goalMet && n.reps >= n.goals.daily * 0.75) out.push({ ts: last, icon: 'target', text: L(`Bijna! Nog ${pu(n.goals.daily - n.reps)} tot je dagdoel.`, `Almost! ${pu(n.goals.daily - n.reps)} to your daily goal.`), go: 'train' });
  else if (on.goal && !n.goalMet && !n.rest && now >= eve) out.push({ ts: eve, icon: 'target', text: L(`Je dagdoel is nog niet gehaald: ${n.reps} van ${n.goals.daily}.`, `Daily goal not reached yet: ${n.reps} of ${n.goals.daily}.`), go: 'train' });
  const need = xpForLevel(S.level + 1) - S.xp, span = xpForLevel(S.level + 1) - xpForLevel(S.level);
  if (on.level && S.level < MAX_LEVEL && need / span < 0.12) out.push({ ts: last, icon: 'star', text: L(`Nog ${num(need)} XP tot level ${S.level + 1}`, `${num(need)} XP to level ${S.level + 1}`), go: 'levels' });
  if (on.daily && h >= 6) out.push({ ts: morning, icon: 'calendar', text: L(`Nieuwe uitdaging: ${T(n.daily[0].title)}`, `New challenge: ${T(n.daily[0].title)}`), go: 'challenges' });
  if (on.goal) for (const t of store.profile.targets || []) { const q = targetState(t, S), at = q.done && Math.max(...store.workouts.filter((w) => w.day === q.done).map((w) => w.end)); if (at > now - 7 * 864e5) out.push({ ts: at, icon: 'goal', text: L(`Eigen doel gehaald: ${num(t.n)} ${T(TARGETS[t.kind].unit)}`, `Own goal reached: ${num(t.n)} ${T(TARGETS[t.kind].unit)}`), go: 'challenges' }); }
  const dc = n.daily.filter((c) => !c.done && c.cur / c.n >= 0.4)[0]; if (on.daily && dc && h >= 19) out.push({ ts: new Date().setHours(19, 0, 0, 0), icon: 'timer', text: L(`Nog een paar uur voor je missie: ${T(dc.title)} (${num(dc.cur)} van ${num(dc.n)})`, `A few hours left for your mission: ${T(dc.title)} (${num(dc.cur)} of ${num(dc.n)})`), go: 'challenges' });
  const wc = n.weekly.filter((c) => !c.done && c.cur / c.n >= 0.6)[0]; if (on.daily && wc && new Date().getDay() === 0 && h >= 10) out.push({ ts: new Date().setHours(10, 0, 0, 0), icon: 'calendar-range', text: L(`Laatste dag voor je weekmissie: ${T(wc.title)} (${num(wc.cur)} van ${num(wc.n)})`, `Last day for your weekly mission: ${T(wc.title)} (${num(wc.cur)} of ${num(wc.n)})`), go: 'challenges' });
  if (on.rank && S.seasons.length && +S.today.slice(8) <= 3) out.push({ ts: new Date(S.today.slice(0, 8) + '01T08:00:00').getTime(), icon: 'medal', text: L('Een nieuw seizoen is begonnen. Je start met een kwart van je punten.', 'A new season has started. You begin with a quarter of your points.'), go: 'ranks' });
  // Alles staat alleen op deze telefoon. Na tien trainingen zonder kopie buiten de app, en daarna hooguit eens per maand, zeggen we dat.
  if (!store.adapter && bk.ready && bk.file.since >= 10 && now - bk.file.at > 30 * 864e5) { const w = store.workouts.filter((x) => x.start > bk.file.at).sort((x, y) => x.start - y.start)[9]; if (w) out.push({ ts: Math.max(w.end, bk.file.at ? bk.file.at + 30 * 864e5 : 0), icon: 'hard-drive', text: L('Maak een reservekopie. Je trainingen staan alleen op deze telefoon.', 'Make a backup. Your workouts are only on this phone.'), go: 'options:data' }); }
  for (const e of S.events) if (e.ts > now - 7 * 864e5 && TYPE[e.type] && on[TYPE[e.type]]) { const i = eventInfo(e); if (i) out.push({ ts: e.ts, ...i, go: GO[e.type] || 'stats' }); }
  return out.filter((x) => x.ts <= now + 6e4).sort((a, b) => b.ts - a.ts).slice(0, 40);
}
export const unread = () => notes().filter((n) => n.ts > read).length;
export const isUnread = (n) => n.ts > read;

// In de telefoonapp zetten we echte meldingen klaar, ook als de app dicht is. Welke, dat staat in reminders.js.
export const hasNative = isNative;
export const phone = { state: 'none', next: [] }; // none (geen telefoonapp), prompt, granted of denied, en wat er klaarstaat
export async function schedule() {
  if (!isNative() || !store.profile) return phone; phone.state = await notesAllowed();
  const mine = duels().map((d) => ({ state: d.state, until: d.until, end: d.end, mine: d.to === store.uid, name: card(d.other)?.name || L('een vriend', 'a friend') }));
  phone.next = planReminders({ S: store.S, set: set(), planOn: store.profile.plan ? (day) => buildPlan(store.profile.plan, { ...store.S, today: day }) : null, duels: online() ? mine : [], contest: store.contest && store.contest.now.length > 1 ? { n: store.contest.now.find((r) => r.id === store.uid)?.n || 0, from: store.contest.from } : null });
  if (phone.state === 'granted') await planNotes(phone.next.map((x) => ({ id: x.id, title: T(x.title), body: T(x.body), extra: { go: x.go }, schedule: { at: new Date(x.at).toISOString(), allowWhileIdle: true } })));
  return phone;
}
// Meteen een echte melding, zodat je ziet of het werkt.
export const tryNote = () => showNote({ id: 90, title: L('Zo ziet een melding eruit', 'This is what a notification looks like'), body: phone.next[0] ? L(`De volgende komt ${whenText(phone.next[0].at)}.`, `The next one comes ${whenText(phone.next[0].at)}.`) : L('Je meldingen staan aan.', 'Your notifications are on.'), extra: { go: 'home' } });
export function whenText(ts) {
  const d = new Date(ts), k = dayKey(ts), t = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`, day = k === store.S.today ? L('vandaag', 'today') : k === addDays(store.S.today, 1) ? L('morgen', 'tomorrow') : fmtDay(k, { weekday: 'long', ...(dayNum(k) - dayNum(store.S.today) > 6 && { day: 'numeric', month: 'long' }) });
  return L(`${day} om ${t}`, `${day} at ${t}`);
}
