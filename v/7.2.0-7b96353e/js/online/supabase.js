// Opslag via Supabase, voor de echte wereldwijde versie. Zelfde afspraken als claude.js.
import { cleanCard } from '../engine/card.js';
import { dayKey } from '../engine/rules.js';
import { L, getLang } from '../i18n.js';
import { SCHEMA } from './server.js';
import { BRAND } from '../brand.js';

const lib = () => new Promise((ok, no) => { if (globalThis.supabase) return ok(globalThis.supabase); const s = document.createElement('script'); s.src = new URL('../../vendor/supabase.js', import.meta.url).href; s.onload = () => ok(globalThis.supabase); s.onerror = () => no(new Error('supabase')); document.head.append(s); });
const SAYS = () => ({ invalid_credentials: L('E-mailadres of wachtwoord klopt niet.', 'Wrong email or password.'), user_already_exists: L('Dit e-mailadres heeft al een account.', 'This email already has an account.'), email_exists: L('Dit e-mailadres heeft al een account.', 'This email already has an account.'), otp_expired: L('Deze code klopt niet of is verlopen.', 'This code is wrong or has expired.'), same_password: L('Kies een ander wachtwoord dan je oude.', 'Pick a different password than your old one.'), weak_password: L('Kies een sterker wachtwoord.', 'Pick a stronger password.'), email_not_confirmed: L('Bevestig eerst je e-mailadres.', 'Confirm your email first.'), email_address_not_authorized: L('Met dit e-mailadres kun je nog geen account maken. De maker van de app moet e-mail nog instellen.', "You can't create an account with this email yet. The maker still has to set up email."), over_email_send_rate_limit: L('Er zijn net te veel e-mails verstuurd. Probeer het over een uur opnieuw.', 'Too many emails were sent just now. Try again in an hour.'), over_request_rate_limit: L('Te veel pogingen. Wacht even.', 'Too many attempts. Wait a moment.') });
// Een fout van de server in gewone taal. code: welke fout, wait: over hoeveel tellen er weer een mail mag.
const nice = (e) => {
  const wait = +(/after (\d+) second/.exec(e.message || '')?.[1] || 0), net = e.name === 'AuthRetryableFetchError' || /failed to fetch|network|load failed/i.test(e.message || '');
  const t = wait ? L(`Er is net al een mail verstuurd. Over ${wait} tellen kan er weer een.`, `An email was just sent. You can ask for another in ${wait} seconds.`) : net ? L('Geen verbinding met de server. Kijk of je internet hebt.', 'No connection to the server. Check your internet.') : SAYS()[e.code] || L('Dat lukte niet. Probeer het zo opnieuw.', "That didn't work. Try again in a moment.");
  return Object.assign(new Error(t), { code: e.code || '', wait });
};

export async function supabaseAdapter(cfg, client) {
  const sb = client || (await lib()).createClient(cfg.supabaseUrl, cfg.anonKey);
  const rpc = async (f, a) => { const { data, error } = await sb.rpc(f, a); if (error) throw Object.assign(new Error(error.message), { code: error.code }); return data; };
  let raw = { cards: [], edges: [], likes: [], comments: [], duels: [] }, cb = {}, ch = null, timer = 0, off = [];
  const cards = (l) => (l || []).map((c) => cleanCard(c.id, c)).filter(Boolean);
  // We zeggen wat we al hebben (sig). Is er niets veranderd, dan stuurt de server je trainingen niet nog een keer.
  // Weet dit toestel er minder dan de server telt, dan halen we voor de zekerheid alles op.
  const pull = async () => { const k = cb.known?.() || {}; let d = await rpc('pull', { sig: k.sig || null }); if (d.same && (k.n | 0) < d.n) d = await rpc('pull', { sig: null }); cb.onProfile?.(d.profile, true); cb.onWorkouts?.(d.same ? null : d.workouts, true, d.sig || ''); };
  // Een doel met meer vrienden kan pas als de database van 7.0 er is. Kent de server het niet, dan vragen we het deze keer niet opnieuw.
  let goals = [], group = true; const mine = async () => { if (!group) return; try { const r = await rpc('my_goals', { today: dayKey(Date.now()) }); goals = Array.isArray(r) ? r : []; } catch (e) { if (/^(PGRST202|42883)$/.test(e.code)) group = false; } A.group = group; };
  const social = async () => { const [s] = await Promise.all([rpc('social'), mine()]); raw = s; cb.onCards?.(cards(raw.cards)); cb.onSocial?.(A.social()); };
  const official = async () => { const r = await sb.functions.invoke('recompute', { body: { day: dayKey(Date.now()) } }); A.server = r.error ? 'function' : 'ok'; if (r.error) console.warn('stand niet bijgewerkt', r.error?.message || r.error); };
  const did = async (p) => { await p; await social(); };
  const to = (page) => (BRAND.siteUrl ? { emailRedirectTo: BRAND.siteUrl + page } : {});
  const A = {
    kind: 'supabase', uid: null, email: '', server: 'ok', mail: 'link', // mail: staat er in de bevestigingsmail een link of een code? Dat zegt de server.
    // Vraagt de server wie hij is: ok, unreachable of schema (tabellen ontbreken of zijn te oud).
    async check() { try { const { data, error } = await sb.rpc('hello'); if (error) return A.server = /fetch|network|load failed/i.test(error.message || '') ? 'unreachable' : 'schema'; A.mail = data?.mail === 'code' ? 'code' : 'link'; A.apk = data?.apk || null; A.off = data?.off || null; A.schema = data?.schema | 0; return A.server = (data?.schema | 0) >= SCHEMA ? 'ok' : 'schema'; } catch { return A.server = 'unreachable'; } }, caps: { password: true, logout: true, online: true },
    // unsure: je was ingelogd, maar je sessie kon door de verbinding niet worden vernieuwd. Dat is iets anders dan uitgelogd zijn.
    async load() { const { data, error } = await sb.auth.getSession(); A.uid = data.session?.user.id || null; A.email = data.session?.user.email || ''; A.needsLogin = !A.uid; A.unsure = !A.uid && error?.name === 'AuthRetryableFetchError'; return A; },
    // Verder als de speler die op dit toestel al was ingelogd. De server laat zonder geldige sessie niets door; lukt het vernieuwen later, dan gaat alles vanzelf verder.
    stay(uid) { A.uid = uid; A.stayed = true; A.needsLogin = A.unsure = false; },
    async signIn(email, password) { const { error } = await sb.auth.signInWithPassword({ email, password }); if (error) throw nice(error); await A.load(); },
    // De taal gaat mee, zodat de mail in jouw taal komt. Bestaat het adres al, dan zegt Supabase dat niet hardop: er komt een gebruiker zonder aanmeldingen terug, en er gaat geen mail uit.
    async signUp(email, password) { const { data, error } = await sb.auth.signUp({ email, password, options: { data: { lang: getLang() }, ...to('/bevestigd.html') } }); if (error) throw nice(error); if (data.session) return void (await A.load()); if (data.user && !data.user.identities?.length) throw nice({ code: 'user_already_exists' }); return 'confirm'; },
    async resend(email) { const { error } = await sb.auth.resend({ type: 'signup', email, options: to('/bevestigd.html') }); if (error) throw nice(error); },
    async verify(email, token, type = 'email') { const { error } = await sb.auth.verifyOtp({ email, token, type }); if (error) throw nice(error); await A.load(); },
    async reset(email) { const { error } = await sb.auth.resetPasswordForEmail(email, BRAND.siteUrl ? { redirectTo: BRAND.siteUrl + '/wachtwoord.html' } : undefined); if (error) throw nice(error); },
    async setPassword(password) { const { error } = await sb.auth.updateUser({ password }); if (error) throw nice(error); },
    logout() { A.bye = true; return sb.auth.signOut(); },
    subscribe(c) {
      A.close(); cb = c; Promise.all([pull(), social()]).catch((e) => c.onError?.(e));
      // Is je sessie nog niet vernieuwd, dan heeft vragen geen zin. We proberen dat om de 20 tellen opnieuw, zolang je toestel zegt dat er internet is.
      const later = (ms = 700) => { clearTimeout(timer); timer = setTimeout(async () => { if (!A.uid || document.hidden || navigator.onLine === false) return; if (A.stayed) { const { data } = await sb.auth.getSession().catch(() => ({ data: {} })); if (!A.uid) return; if (!data?.session) return later(20000); A.stayed = false; } Promise.all([pull(), social()]).catch(() => {}); }, +ms || 700); }, seen = () => { if (!document.hidden) later(); };
      ch = sb.channel('repup'); for (const table of ['workouts', 'profiles', 'friendships', 'duels', 'comments', 'likes', ...(group ? ['goals', 'goal_members'] : [])]) ch.on('postgres_changes', { event: '*', schema: 'public', table }, later); ch.subscribe();
      addEventListener('online', later); if (A.stayed) later(20000); document.addEventListener('visibilitychange', seen);
      // Je sessie kan op de server zijn gestopt, bijvoorbeeld na een nieuw wachtwoord op een ander toestel. Dan vragen we je opnieuw in te loggen, in plaats van voor altijd 'offline' te zeggen.
      const q = sb.auth.onAuthStateChange?.((ev) => { if (ev === 'SIGNED_OUT' && A.uid && !A.bye) { A.uid = null; c.onOut?.(); } });
      off = [() => removeEventListener('online', later), () => document.removeEventListener('visibilitychange', seen), () => q?.data?.subscription?.unsubscribe()];
    },
    saveProfile: (p) => rpc('save_profile', { p }),
    async saveWorkouts(all, fresh) { for (let i = 0; i < fresh.length; i += 50) await rpc('submit_workouts', { ws: fresh.slice(i, i + 50) }); },
    async saveCard() { await official(); await social(); }, // de server rekent zelf; de app mag geen stand doorgeven
    social: () => ({ edges: raw.edges || [], likes: raw.likes || [], comments: raw.comments || [], duels: raw.duels || [], goals: goals.map((g) => ({ ...g, who: (g.who || []).map((m) => ({ ...m, card: m.card ? cleanCard(m.id, m.card) : null })) })) }),
    friend: (who, yes) => did(rpc('set_friend', { who, yes })), like: (ev, yes) => did(rpc('set_like', { ev, yes })),
    comment: (ev, txt) => did(rpc('add_comment', { ev, txt })), uncomment: (cid) => did(rpc('delete_comment', { cid })),
    duel: (d) => did(rpc('create_duel', { d })), duelReply: (did_, yes) => did(rpc('reply_duel', { did: did_, yes })),
    goal: (g) => did(rpc('create_goal', { g })), goalReply: (gid, yes) => did(rpc('reply_goal', { gid, yes })), goalLeave: (gid) => did(rpc('leave_goal', { gid })),
    block: (who, yes) => did(rpc('set_block', { who, yes })), report: (r) => rpc('report', { who: r.who, kind: r.kind, ref: r.ref || '', reason: r.reason, note: r.note || '' }),
    refresh: () => (A.stayed ? Promise.resolve() : Promise.all([pull(), social()]).catch(() => {})),
    eventTotal: async (a, b) => { const d = await rpc('event_total', { a, b }); return { reps: d.reps | 0, players: d.players | 0 }; },
    search: async (q) => cards(await rpc('search_players', { q })),
    async board({ period, scope, rank, cc }) { const d = await rpc('leaderboard', { period, scope, cc: cc || '', rnk: rank ?? 0, today: dayKey(Date.now()) }), f = (r) => r && { ...cleanCard(r.id, r), val: r.val | 0, pos: r.pos | 0 }; return { rows: (d.rows || []).map(f), me: f(d.me), count: d.count | 0, above: d.above?.val != null ? d.above : null }; },
    async wipe() { await rpc('delete_account'); A.bye = true; await sb.auth.signOut().catch(() => {}); },
    close() { clearTimeout(timer); for (const f of off) f(); off = []; if (ch) sb.removeChannel(ch); ch = null; },
    noteOn: (k, kind, lang, sub) => rpc('note_on', { k, kind, lang, sub }), noteOff: (k) => rpc('note_off', { k }), crash: (x) => rpc('report_crash', x),
    pushKey: async () => { const { data, error } = await sb.functions.invoke('push', { method: 'GET' }); if (error) throw error; return typeof data?.key === 'string' ? data.key : ''; },
    sendTape: (w, n, said, d) => rpc('send_tape', { w, n, said, d }),
    contest: () => rpc('week_contest', { today: dayKey(Date.now()) }),
    // Live duel: één functie voor alles, en een seintje zodra de ander iets doet.
    liveSync: (did, { ok = null, n = null, fin = false } = {}) => rpc('live_sync', { did, ok, n, fin }),
    liveWatch(did, hit) { const x = sb.channel('live-' + did).on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'live_duels', filter: 'duel_id=eq.' + did }, hit); x.subscribe(); return () => sb.removeChannel(x); },
  };
  return A.load();
}
