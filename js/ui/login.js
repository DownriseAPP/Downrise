// Inloggen en een account maken. Na het aanmaken een eigen scherm voor de mail: wat je moet doen, opnieuw versturen, en vanzelf verder zodra je bevestigd hebt.
import { L, esc } from '../i18n.js';
import { BRAND } from '../brand.js';
import { icon } from './icons.js';
import { store } from '../data/store.js';
import { kv } from '../data/idb.js';
import { canMail, openMail } from './native.js';

const WAIT = 60, DAY = 864e5, OKMAIL = /.+@.+\..+/;
// Een envelop waar de brief uit schuift. Zelfde licht en groen als de rest van de app.
const envelope = () => `<svg class="env" viewBox="0 0 200 150" aria-hidden="true"><defs><linearGradient id="env1" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2b3330"/><stop offset="1" stop-color="#151a18"/></linearGradient><linearGradient id="env2" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3a4440"/><stop offset="1" stop-color="#222926"/></linearGradient><linearGradient id="env3" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset="1" stop-color="#cfd8d3"/></linearGradient><clipPath id="env4"><path d="M0-20H200V122a12 12 0 0 1-12 12H12a12 12 0 0 1-12-12Z"/></clipPath></defs>
  <path d="M24 68 92 22a14 14 0 0 1 16 0l68 46v6H24Z" fill="#101413"/><g clip-path="url(#env4)"><g class="letter"><rect x="42" y="18" width="116" height="104" rx="9" fill="url(#env3)"/><circle cx="100" cy="46" r="15" fill="#39ff6a"/><path d="m93 46 5 5 9-10" fill="none" stroke="#04140a" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/><path d="M62 74h76M62 86h52" stroke="#9aa6a0" stroke-width="5" stroke-linecap="round"/></g></g>
  <path d="M24 66 100 112 176 66v62a12 12 0 0 1-12 12H36a12 12 0 0 1-12-12Z" fill="url(#env1)"/><path d="M27 137 88 94a21 21 0 0 1 24 0l61 43a12 12 0 0 1-9 3H36a12 12 0 0 1-9-3Z" fill="url(#env2)"/></svg>`;

export function loginView({ enter, guest }) {
  const v = document.createElement('main'), has = !!store.profile, $ = (s) => v.querySelector(s), A = () => store.adapter, code = () => A()?.mail === 'code';
  v.className = 'view sub'; v.dataset.login = 1;
  // mode: in, new, mail (bevestigen), forgot (wachtwoord vergeten). Je wachtwoord staat alleen in dit geheugen, nooit in de opslag.
  const s = { mode: has ? 'new' : 'in', email: '', pw: '', at: 0, busy: false, tries: 0, note: '' };
  let clock = 0, poll = 0;
  const say = (t, good) => { const e = $('#er'); if (e) { e.textContent = t; e.classList.toggle('gd', !!good); } };
  const go = (mode, x = {}) => { Object.assign(s, { note: '', tries: 0 }, x, { mode }); paint(); };
  const stop = () => { clearInterval(clock); clearInterval(poll); clock = poll = 0; };
  const inside = async () => { stop(); document.removeEventListener('visibilitychange', seen); s.pw = ''; kv.del('mailwait').catch(() => {}); await enter(v); };
  const work = async (f) => { if (s.busy) return; s.busy = true; v.querySelectorAll('.btn.p').forEach((b) => { b.disabled = true; }); try { await f(); } finally { s.busy = false; v.querySelectorAll('.btn.p').forEach((b) => { b.disabled = false; }); } };
  const waiting = (at) => { s.at = at; kv.set('mailwait', { email: s.email, at }).catch(() => {}); };
  const left = () => Math.max(0, Math.ceil((s.at + WAIT * 1000 - Date.now()) / 1000));

  const logo = `<div class="logo" style="padding-top:8vh">${esc(BRAND.name)}</div>`;
  const plain = (t, act) => `<button class="mute c" style="min-height:44px" ${act}>${t}</button>`;
  function form() {
    const neu = s.mode === 'new';
    v.innerHTML = `${logo}<h1>${neu ? L('Account maken', 'Create account') : L('Inloggen', 'Log in')}</h1>${s.note ? `<p class="mute">${s.note}</p>` : has ? `<p class="mute">${L('Je trainingen, XP en badges op deze telefoon gaan mee.', 'Your workouts, XP and badges on this phone come along.')}</p>` : ''}<form class="col" novalidate><label class="f">E-mail<input class="inp" id="em" type="email" autocomplete="email" value="${esc(s.email)}" required></label><label class="f">${L('Wachtwoord', 'Password')}<input class="inp" id="pw" type="password" autocomplete="${neu ? 'new-password' : 'current-password'}" minlength="8" required></label><p class="sm" id="er" role="alert"></p><button class="btn p xl">${neu ? L('Account maken', 'Create account') : L('Inloggen', 'Log in')}</button></form><button class="btn o" data-t>${neu ? L('Ik heb al een account', 'I already have an account') : L('Nieuw hier? Maak een account', 'New here? Create an account')}</button>${code() || BRAND.siteUrl ? plain(L('Wachtwoord vergeten', 'Forgot password'), 'data-f') : `<p class="mute sm c">${L('Bewaar je wachtwoord goed. Herstellen per e-mail kan nog niet.', "Keep your password safe. Recovering it by email isn't possible yet.")}</p>`}${plain(L('Verder zonder account', 'Continue without an account'), 'data-g')}`;
    $('[data-g]').onclick = () => { stop(); document.removeEventListener('visibilitychange', seen); guest(v); };
    $('[data-t]').onclick = () => go(neu ? 'in' : 'new', { email: $('#em').value.trim() });
    const f = $('[data-f]'); if (f) f.onclick = forgot;
    $('form').onsubmit = (e) => { e.preventDefault(); const m = $('#em').value.trim(), p = $('#pw').value; if (!OKMAIL.test(m)) return say(L('Dit e-mailadres klopt niet.', "That email doesn't look right.")); if (p.length < 8) return say(L('Je wachtwoord heeft minstens 8 tekens nodig.', 'Your password needs at least 8 characters.')); say(L('Even geduld…', 'One moment…')); s.email = m; s.pw = p;
      work(async () => { try { const r = await A()[neu ? 'signUp' : 'signIn'](m, p); if (r !== 'confirm') return inside(); waiting(Date.now()); go('mail'); } catch (x) {
        if (neu && x.wait) { waiting(Date.now() - (WAIT - x.wait) * 1000); return go('mail'); } // net aangevraagd, de mail is al onderweg
        if (x.code === 'email_not_confirmed') return go('mail', { at: 0 }); say(x.message); } }); };
  }
  function inbox() {
    const c = code();
    v.innerHTML = `<section class="inbox">${envelope()}<h1>${L('Kijk in je inbox', 'Check your inbox')}</h1><p>${L('We hebben een mail gestuurd naar', 'We sent an email to')}<br><b class="adr">${esc(s.email)}</b></p></section>
    ${c ? `<form class="col" novalidate><label class="f">${L('De code uit de mail', 'The code from the email')}<input class="inp code num" id="cd" inputmode="numeric" autocomplete="one-time-code" maxlength="10" required></label><p class="sm" id="er" role="status"></p><button class="btn p xl">${L('Bevestigen', 'Confirm')}</button></form>`
      : `<ol class="todo"><li>${L('Open de mail van Supabase, daar draait onze server.', 'Open the email from Supabase, where our server runs.')}</li><li>${L('Tik op de link in de mail.', 'Tap the link in the email.')}</li><li>${L('Kom terug naar de app. Dan log ik je vanzelf in.', "Come back to the app. I'll log you in by myself.")}</li></ol><p class="mute sm">${L('Zie je na de link een lege pagina of een foutmelding? Kom dan gewoon terug, je account is dan meestal al bevestigd.', 'Do you see an empty page or an error after the link? Just come back, your account is usually confirmed by then.')}</p><p class="sm" id="er" role="status"></p><button class="btn p xl" data-ok>${L('Ik heb bevestigd', "I've confirmed")}</button>`}
    ${canMail() ? `<button class="btn" data-m>${icon('mail')}${L('Open mijn mail', 'Open my email')}</button>` : ''}<button class="btn o" data-r></button><p class="mute sm c">${L('Niets gekregen? Kijk ook bij spam of ongewenst.', 'Nothing there? Also check your spam folder.')}</p>${plain(L('Ander e-mailadres', 'Different email'), 'data-b')}`;
    const r = $('[data-r]'), tick = () => { const n = left(); r.disabled = n > 0; r.textContent = n ? L(`Opnieuw versturen over ${n} s`, `Send again in ${n} s`) : L('Mail opnieuw versturen', 'Send the email again'); }; tick(); clock = setInterval(tick, 500);
    r.onclick = async () => { r.disabled = true; try { await A().resend(s.email); waiting(Date.now()); say(L('Er is een nieuwe mail onderweg.', 'A new email is on its way.'), true); } catch (x) { if (x.wait) waiting(Date.now() - (WAIT - x.wait) * 1000); say(x.message); } tick(); };
    $('[data-b]').onclick = () => { kv.del('mailwait').catch(() => {}); go('new'); };
    const m = $('[data-m]'); if (m) m.onclick = async () => { if (!(await openMail())) say(L('Ik kan je mail niet openen. Doe het zelf even.', "I can't open your email. Please do it yourself.")); };
    if (c) { const f = $('form'), i = $('#cd'); i.oninput = () => { i.value = i.value.replace(/\D/g, ''); say(''); }; f.onsubmit = (e) => { e.preventDefault(); const t = i.value; if (t.length < 6) return say(L('Vul de hele code uit de mail in.', 'Enter the full code from the email.')); say(L('Even geduld…', 'One moment…')); work(async () => { try { await A().verify(s.email, t); await inside(); } catch (x) { say(x.message); i.select?.(); } }); }; }
    else { $('[data-ok]').onclick = () => tryIn(true); poll = setInterval(() => { if (!document.hidden && s.tries++ < 12) tryIn(); }, 15e3); }
  }
  // Bevestigd? Dan lukt inloggen. Zonder wachtwoord in het geheugen (de app is tussendoor gesloten) vragen we het opnieuw.
  async function tryIn(loud) {
    if (s.mode !== 'mail' || code()) return; if (!s.pw) return loud && go('in', { note: L('Bevestigd? Log dan in met je wachtwoord.', 'Confirmed? Then log in with your password.') });
    if (loud) say(L('Even kijken…', 'Checking…'));
    await work(async () => { try { await A().signIn(s.email, s.pw); await inside(); } catch (x) { if (x.code === 'invalid_credentials') return go('in', { pw: '', note: L('Dit adres had al een account met een ander wachtwoord. Log daarmee in.', 'This address already had an account with another password. Log in with that one.') }); if (loud) say(x.code === 'email_not_confirmed' ? L('Nog niet bevestigd. Tik eerst op de link in de mail.', 'Not confirmed yet. Tap the link in the email first.') : x.message); } });
  }
  async function seen() { if (!document.hidden && s.mode === 'mail') { s.tries = 0; await tryIn(); } }
  async function forgot() {
    const m = $('#em').value.trim(); if (!OKMAIL.test(m)) return say(L('Vul eerst je e-mailadres in.', 'Enter your email first.')); s.email = m;
    if (!code()) { await A().reset(m).catch(() => {}); return say(L('Als dit adres bekend is, krijg je een e-mail.', "If we know this address, you'll get an email."), true); }
    say(L('Even geduld…', 'One moment…')); work(async () => { try { await A().reset(m); go('forgot'); } catch (x) { if (x.wait) return go('forgot'); say(x.message); } });
  }
  function fresh() {
    v.innerHTML = `<section class="inbox">${envelope()}<h1>${L('Nieuw wachtwoord', 'New password')}</h1><p>${L('Is dit adres bij ons bekend, dan staat er nu een code in je inbox:', 'If we know this address, there is a code in your inbox now:')}<br><b class="adr">${esc(s.email)}</b></p></section><form class="col" novalidate><label class="f">${L('De code uit de mail', 'The code from the email')}<input class="inp code num" id="cd" inputmode="numeric" autocomplete="one-time-code" maxlength="10" required></label><label class="f">${L('Nieuw wachtwoord', 'New password')}<input class="inp" id="pw" type="password" autocomplete="new-password" minlength="8" required></label><p class="sm" id="er" role="status"></p><button class="btn p xl">${L('Wachtwoord opslaan', 'Save password')}</button></form>${canMail() ? `<button class="btn" data-m>${icon('mail')}${L('Open mijn mail', 'Open my email')}</button>` : ''}${plain(L('Terug naar inloggen', 'Back to log in'), 'data-b')}`;
    $('[data-b]').onclick = () => go('in'); const m = $('[data-m]'); if (m) m.onclick = () => openMail(); $('#cd').oninput = (e) => { e.target.value = e.target.value.replace(/\D/g, ''); };
    let proven = false; $('form').onsubmit = (e) => { e.preventDefault(); const t = $('#cd').value, p = $('#pw').value; if (t.length < 6) return say(L('Vul de hele code uit de mail in.', 'Enter the full code from the email.')); if (p.length < 8) return say(L('Je wachtwoord heeft minstens 8 tekens nodig.', 'Your password needs at least 8 characters.')); say(L('Even geduld…', 'One moment…'));
      work(async () => { try { if (!proven) await A().verify(s.email, t, 'recovery'); proven = true; await A().setPassword(p); await inside(); } catch (x) { say(x.message); } }); };
  }
  function paint() { stop(); ({ in: form, new: form, mail: inbox, forgot: fresh })[s.mode](); v.scrollTop = 0; }
  // De terugknop van de telefoon gaat van de mail terug naar het formulier.
  v.back = () => { if (s.mode === 'mail' || s.mode === 'forgot') { go(s.mode === 'mail' ? 'new' : 'in'); return true; } return false; };
  document.addEventListener('visibilitychange', seen); paint();
  // De app werd gesloten terwijl er nog een mail openstond: ga verder waar je was.
  kv.get('mailwait').then((w) => { if (!w?.email || Date.now() - w.at > DAY || s.email || s.busy || $('#em')?.value) return; if (code()) go('mail', { email: w.email, at: w.at }); else go('in', { email: w.email, note: L('Bevestig eerst je account met de link in je mail. Log daarna hier in.', 'First confirm your account with the link in your email. Then log in here.') }); }).catch(() => {});
  return v;
}
