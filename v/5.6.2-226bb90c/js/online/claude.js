// Opslag via claude.ai: elke gebruiker heeft een eigen privédeel; alleen het openbare kaartje en sociale acties zijn zichtbaar voor anderen.
import { weekStart } from '../engine/rules.js';
import { cleanCard } from '../engine/card.js';
import { DUEL } from '../engine/duels.js';

const retry = async (f) => { try { return await f(); } catch (e) { if (e?.code !== 'unavailable') throw e; await new Promise((r) => setTimeout(r, 600 + Math.random() * 900)); return f(); } };

export async function claudeAdapter() {
  if (!globalThis.claude?.use) return null;
  const [db, user] = await Promise.all([claude.use('db'), claude.use('user')]);
  if (!db || !user) return null;
  const uid = await user.id(); if (!uid) return null;
  const root = `data/users/${uid}/profile`, off = [], queues = new Map();
  // Per document hooguit één schrijfactie tegelijk; tussentijdse wijzigingen worden samengevoegd.
  const write = (path, data) => {
    const q = queues.get(path) || { busy: null, next: null }; queues.set(path, q); q.next = data;
    return q.busy ||= (async () => { try { while (q.next) { const d = q.next; q.next = null; await retry(() => db.doc(path).set(d)); } } finally { q.busy = null; } })();
  };
  let cards = [], social = [], mine = null;
  const A = {
    kind: 'claude', uid, caps: { password: false, logout: false, online: true },
    subscribe({ onProfile, onWorkouts, onCards, onSocial, onError }) {
      const err = (e) => onError?.(e);
      off.push(db.doc(root).onSnapshot((s) => { if (!s.metadata.fromCache || s.exists) onProfile(s.exists ? structuredClone(s.data()) : null, !s.metadata.fromCache); }, err));
      off.push(db.collection(root + '/w').onSnapshot((s) => onWorkouts(s.docs.flatMap((d) => d.data()?.w || []), !s.metadata.fromCache), err));
      off.push(db.collection('players').limit(1000).onSnapshot((s) => { cards = s.docs.map((d) => cleanCard(d.id, d.data())).filter(Boolean); onCards(cards); }, err));
      off.push(db.collection('social').limit(1000).onSnapshot((s) => { social = s.docs.map((d) => ({ id: d.id, ...d.data() })); const m = social.find((x) => x.id === uid); if (!s.metadata.fromCache || m) mine = structuredClone(m || {}); onSocial(A.social()); }, err));
    },
    saveProfile: (p) => write(root, p),
    // Eén document per week en per apparaat: twee apparaten kunnen elkaars trainingen nooit overschrijven.
    async saveWorkouts(all, fresh, dev) {
      for (const wk of new Set(fresh.map((w) => weekStart(w.day)))) {
        // Een document mag niet te groot worden; heel volle weken knippen we in stukken met een vaste indeling.
        const parts = [[]]; let size = 0; for (const w of all.filter((x) => x.dev === dev && weekStart(x.day) === wk)) { const n = JSON.stringify(w).length; if (size + n > 150000 && parts.at(-1).length) { parts.push([]); size = 0; } parts.at(-1).push(w); size += n; }
        for (let k = 0; k < parts.length; k++) await write(`${root}/w/${wk}~${dev}${k ? '~' + k : ''}`, { w: parts[k] });
      }
    },
    saveCard: (c) => write(`players/${uid}`, c),
    social() {
      const obj = (x) => (x && typeof x === 'object' && !Array.isArray(x) ? x : {}), arr = (x) => (Array.isArray(x) ? x : []), out = { edges: [], likes: [], comments: [], duels: [] };
      const replies = {}; for (const s of social) for (const [d, v] of Object.entries(obj(s.replies))) replies[`${s.id}|${d}`] = v === 'yes' ? { r: 'yes' } : Number.isFinite(v) && v > 0 ? { r: 'yes', at: v } : { r: 'no' };
      for (const s of social) {
        for (const to of Object.keys(obj(s.friends)).slice(0, 500)) out.edges.push({ from: s.id, to });
        for (const ev of Object.keys(obj(s.likes)).slice(-400)) out.likes.push({ by: s.id, ev });
        for (const c of arr(s.comments).slice(-200)) if (typeof c?.text === 'string' && typeof c.ev === 'string') out.comments.push({ by: s.id, id: String(c.id), ev: c.ev, text: c.text.slice(0, 200), ts: +c.ts || 0 });
        for (const d of arr(s.duels).slice(-60)) if (d && typeof d.to === 'string' && /^\d{4}-/.test(d.start)) out.duels.push({ id: String(d.id), from: s.id, to: d.to, mode: DUEL[d.mode] ? d.mode : 'versus', n: Math.min(1e5, +d.n || 0), start: d.start, end: String(d.end), ts: +d.ts || 0, reply: replies[`${d.to}|${d.id}`]?.r || '', at: replies[`${d.to}|${d.id}`]?.at || 0 });
      }
      return out;
    },
    async act(f) {
      if (!mine) { const s = await db.doc(`social/${uid}`).get(); mine = structuredClone(s.data() || {}); }
      const m = { friends: {}, likes: {}, comments: [], duels: [], replies: {}, ...mine }; f(m); mine = m; return write(`social/${uid}`, m);
    },
    friend: (id, on) => A.act((m) => { if (on) m.friends[id] = Date.now(); else delete m.friends[id]; }),
    like: (ev, on) => A.act((m) => { if (on) m.likes[ev] = 1; else delete m.likes[ev]; const k = Object.keys(m.likes); if (k.length > 400) delete m.likes[k[0]]; }),
    comment: (ev, text) => A.act((m) => { m.comments = [...m.comments, { id: crypto.randomUUID(), ev, text, ts: Date.now() }].slice(-200); }),
    uncomment: (id) => A.act((m) => { m.comments = m.comments.filter((c) => c.id !== id); }),
    duel: (d) => A.act((m) => { m.duels = [...m.duels, d].slice(-60); }),
    duelReply: (id, yes) => A.act((m) => { m.replies[id] = yes ? Date.now() : 'no'; }),
    report: async (r) => { const p = `reports/${uid}`, s = await db.doc(p).get(), l = (s.data()?.list || []).slice(-49); return write(p, { list: [...l, { ...r, ts: Date.now() }] }); },
    async wipe() {
      const s = await db.collection(root + '/w').get();
      for (const d of s.docs) await retry(() => db.doc(`${root}/w/${d.id}`).delete());
      for (const p of [`players/${uid}`, `social/${uid}`, `reports/${uid}`]) await retry(() => db.doc(p).delete());
      await write(root, { gone: Date.now() }); // alleen een tijdstip, zodat je andere toestellen ook alles wissen
      mine = {};
    },
    close() { off.forEach((f) => f()); },
  };
  return A;
}
