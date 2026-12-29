// Bijwerken naar een nieuwe versie. Kan de telefoon het zelf, dan gaat alles vanuit de app; anders via de downloadpagina.
import { L, T, esc, num } from '../i18n.js';
import { BRAND } from '../brand.js';
import { icon } from './icons.js';
import { sheet, closeSheet, toast, pbar } from './parts.js';
import { canFetch, fetchUpdate, stopUpdate, updateReady, installUpdate, allowInstall, onProgress, openUpdate } from './native.js';

const mb = (n) => num(Math.max(1, Math.round(n / 1e6)));
const WHY = () => ({ internet: L('De verbinding viel weg. Probeer het opnieuw als je internet hebt.', 'The connection dropped. Try again when you have internet.'), ruimte: L('Er is te weinig ruimte op je telefoon. Maak wat ruimte vrij en probeer het opnieuw.', 'There is not enough space on your phone. Free some up and try again.'), bestand: L('Het bestand klopte niet, dus ik heb het weggegooid. Probeer het opnieuw.', "The file wasn't right, so I threw it away. Try again.") });

export function updateSheet(u, later) {
  const page = async () => { if (!(await openUpdate(u.url))) toast(L('Ik kan de downloadpagina niet openen.', "I can't open the download page.")); }, news = T(u.text) ? `<p class="mute">${esc(T(u.text))}</p>` : '', no = `<button class="btn o" data-l>${L('Later', 'Later')}</button>`;
  if (!u.direct || !canFetch()) return sheet(`<h2>${L(`Versie ${u.v} is er`, `Version ${u.v} is here`)}</h2>${news}<ol class="todo"><li>${L('Tik op Downloaden.', 'Tap Download.')}</li><li>${L('Open het bestand als het binnen is.', 'Open the file once it is there.')}</li><li>${L('Kies Bijwerken. Verwijder de oude app niet, dan blijft alles staan.', "Choose Update. Don't delete the old app, then everything stays.")}</li></ol><button class="btn p" data-d>${icon('download')}${L('Downloaden', 'Download')}</button>${no}`, (e) => { e.querySelector('[data-d]').onclick = page; e.querySelector('[data-l]').onclick = () => { closeSheet(); later(); }; });

  let at = '', box; const s = sheet('<div class="upd col" aria-live="polite"></div>', (e) => { box = e.firstChild; }), open = () => s.isConnected;
  const show = (step, html, on = {}) => { if (!open()) return; at = step; box.innerHTML = html; for (const [k, f] of Object.entries({ l: () => { closeSheet(); later(); }, ...on })) { const b = box.querySelector(`[data-${k}]`); if (b) b.onclick = f; } };
  const start = () => show('start', `<h2>${L(`Versie ${u.v} is er`, `Version ${u.v} is here`)}</h2>${news}<p class="mute sm">${L(`${mb(u.direct.size)} MB. Je trainingen en instellingen blijven staan.`, `${mb(u.direct.size)} MB. Your workouts and settings stay.`)}</p><button class="btn p" data-g>${icon('download')}${L('Nu bijwerken', 'Update now')}</button>${no}`, { g: go });
  const bar = (p) => `${pbar(p)}<p class="mute sm num">${L(`${mb(p * u.direct.size)} van ${mb(u.direct.size)} MB`, `${mb(p * u.direct.size)} of ${mb(u.direct.size)} MB`)}</p>`;
  async function go() {
    show('load', `<h2>${L('Even ophalen', 'Getting it')}</h2><div class="col t8" data-bar>${bar(0)}</div><button class="btn o" data-x>${L('Stoppen', 'Stop')}</button>`, { x: () => stopUpdate() });
    onProgress((e) => { const b = at === 'load' && box.querySelector('[data-bar]'); if (b) b.innerHTML = bar(Math.min(1, e.done / e.total)); });
    const r = await fetchUpdate(u); if (r.ok) return install(); if (r.why === 'stop') return start(); fail(r.why);
  }
  const fail = (why) => show('fail', `<h2>${L('Dat lukte niet', "That didn't work")}</h2><p class="mute">${WHY()[why] || L('De server gaf het bestand niet. Probeer het zo opnieuw.', "The server didn't give the file. Try again in a moment.")}</p><button class="btn p" data-g>${L('Opnieuw proberen', 'Try again')}</button>${u.url ? `<button class="btn" data-d>${L('Via Google Drive', 'Through Google Drive')}</button>` : ''}${no}`, { g: go, d: page });
  const ready = () => show('ready', `<h2>${L('Klaar om bij te werken', 'Ready to update')}</h2><p class="mute">${L('Tik op Bijwerken in het venster van je telefoon. Daarna open je de app weer.', "Tap Update in your phone's window. Then open the app again.")}</p><button class="btn p" data-i>${L('Installeren', 'Install')}</button>${no}`, { i: install });
  async function install() {
    ready(); if (!open()) return; const r = await installUpdate(u.v); if (r.ok) return;
    if (r.why === 'mag') show('allow', `<h2>${L('Nog één keer toestaan', 'Allow it once')}</h2><p class="mute">${L(`Je telefoon wil weten of ${BRAND.name} mag bijwerken. Zet op het volgende scherm het schuifje aan en kom terug.`, `Your phone wants to know if ${BRAND.name} may update. Turn on the switch on the next screen and come back.`)}</p><button class="btn p" data-a1>${L('Naar de instelling', 'Go to the setting')}</button>${no}`, { a1: () => allowInstall() }); else fail(r.why);
  }
  // Terug van de instellingen: staat het nu aan, dan gaat het vanzelf verder.
  const back = async () => { if (document.hidden || at !== 'allow') return; const r = await updateReady(u); if (at === 'allow' && r.ready && r.allowed) install(); };
  for (const k of ['visibilitychange', 'resume']) document.addEventListener(k, back);
  new MutationObserver((_, o) => { if (open()) return; o.disconnect(); for (const k of ['visibilitychange', 'resume']) document.removeEventListener(k, back); if (at === 'load') stopUpdate(); }).observe(s.parentNode, { childList: true });
  start(); updateReady(u).then((r) => { if (r.ready && at === 'start') ready(); }); return s;
}
