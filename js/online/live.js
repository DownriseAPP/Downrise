// Eén live duel, van klaarliggen tot de laatste seconde. Praat alleen met de server en weet niets van schermen of camera.
// Er gaan alleen aantallen over de lijn. De klok is die van de server: elk antwoord zegt hoe laat het daar is, en het snelste antwoord telt.
import { store } from '../data/store.js';
const BEAT = 1100, SLOW = 4500; // zo vaak vragen we de stand, en na zo lang zonder antwoord zeggen we dat de verbinding hapert

export class LiveRoom {
  constructor(id, secs) { Object.assign(this, { id, secs, start: 0, me: 0, them: 0, ready: false, done: false, reply: '', off: 0, rtt: Infinity, up: null, fin: false, at: Date.now(), alive: true, subs: new Set(), busy: false, again: false }); this.stopWatch = store.adapter?.liveWatch?.(id, () => this.poke()); this.beat(); }
  on(f) { this.subs.add(f); return () => this.subs.delete(f); }
  now() { return Date.now() + this.off; }                                     // de tijd op de server
  left() { return this.start ? (this.start - this.now()) / 1000 : Infinity; } // seconden tot de start; na de start negatief
  lost() { return Date.now() - this.at > SLOW; }
  // Lig je klaar? Dat zeggen we steeds opnieuw, zodat een duel nooit begint met iemand die net is opgestaan.
  hold(up) { if (this.up === up) return; this.up = up; this.poke(); }
  count(n) { if (n <= this.me) return; this.me = n; this.poke(); }
  finish() { this.fin = true; return this.poke(); }
  beat() { if (!this.alive) return; this.poke(); this.timer = setTimeout(() => this.beat(), BEAT); }
  // Hooguit één vraag tegelijk. Komt er ondertussen iets bij, dan gaat dat meteen in de volgende.
  poke() { if (!this.alive) return Promise.resolve(); if (this.busy) { this.again = true; return this.turn; } this.busy = true; return this.turn = this.ask().finally(() => { this.busy = false; if (this.again && this.alive) { this.again = false; return this.poke(); } }); }
  async ask() {
    const t = Date.now(), a = { ok: this.start || this.fin ? null : this.up, n: this.start ? this.me : null, fin: this.fin };
    try {
      const q = await store.adapter.liveSync(this.id, a), end = Date.now(), rtt = end - t; if (!this.alive) return;
      if (rtt <= this.rtt * 1.15) { this.rtt = Math.min(rtt, this.rtt); this.off = q.now - (t + end) / 2; }
      this.at = end; Object.assign(this, { reply: q.reply, ready: !!q.ready, them: Math.max(this.them, q.them | 0), done: !!q.done, start: q.start || 0, secs: q.secs || this.secs, gone: false });
    } catch (e) { if (/no such duel/.test(e?.message || '')) this.gone = true; }
    for (const f of this.subs) f(this);
  }
  close() { this.alive = false; clearTimeout(this.timer); this.stopWatch?.(); this.subs.clear(); }
}
// Kan dit hier? Alleen met een server die het kent.
export const canLive = () => !!store.adapter?.liveSync && !store.needsLogin;
