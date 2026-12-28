// Alles wat de telefoon beter kan dan een webpagina. In de browser vallen we netjes terug.
import { L } from '../i18n.js';
export const isNative = () => !!globalThis.Capacitor?.isNativePlatform?.();
export const platform = () => globalThis.Capacitor?.getPlatform?.() || 'web';
const P = (n) => (isNative() ? globalThis.Capacitor.Plugins?.[n] : null);
async function call(n, m, o) { const p = P(n); if (!p?.[m]) return undefined; try { return (await p[m](o)) ?? true; } catch (e) { console.warn('REPUP native', n, m, e?.message); return undefined; } }

export const haptic = { rep: (k) => call('Haptics', 'impact', { style: k === 'light' ? 'LIGHT' : 'HEAVY' }), miss: () => call('Haptics', 'notification', { type: 'WARNING' }), win: () => call('Haptics', 'notification', { type: 'SUCCESS' }) };
// Android-apps hebben geen ingebouwde webstem; daarom gebruiken we de stem van de telefoon zelf. Die klinkt ook met de stilteknop aan.
export const canSpeak = () => !!P('TextToSpeech');
export const speakNative = (text, lang, cut) => call('TextToSpeech', 'speak', { text, lang, rate: 1.1, category: 'playback', queueStrategy: cut ? 0 : 1 });
export const hushNative = () => call('TextToSpeech', 'stop');

// Hoe groot je telefoon tekst zet, als maat voor de hele app: 1 is normaal. Kleiner dan normaal doen we niet, en boven 1,3 past het niet meer netjes op een smal scherm.
let phone = 0;
export function phoneText(again = false) {
  if (phone && !again) return phone; let k = 1;
  try {
    if (globalThis.PhoneText?.scale) k = +globalThis.PhoneText.scale();                       // Android: de instelling zelf
    else { const e = document.createElement('span'), ios = platform() === 'ios' || /iP(hone|ad|od)/.test(navigator.userAgent); e.style.font = ios ? '-apple-system-body' : 'medium sans-serif'; e.style.position = 'absolute'; document.body.append(e); k = parseFloat(getComputedStyle(e).fontSize) / (ios ? 17 : 16); e.remove(); }
  } catch { /* dan normaal */ }
  return (phone = Math.max(1, Math.min(1.3, Math.round((k || 1) * 100) / 100)));
}
let lock = null;
// Kan dit toestel trillen? Een iPhone kan dat in een webversie niet, dus dan staat het ook niet in de instellingen.
export const canBuzz = () => isNative() || typeof navigator.vibrate === 'function';
export async function stayAwake(on) {
  if (isNative()) return call('KeepAwake', on ? 'keepAwake' : 'allowSleep');
  try { if (on) lock = await navigator.wakeLock?.request('screen'); else { await lock?.release(); lock = null; } } catch { /* niet ondersteund */ }
}
// Geeft 'shared', 'copied' of '' terug.
export async function share(text, url = '') {
  if (isNative()) return (await call('Share', 'share', { text, ...(url && { url }) })) ? 'shared' : '';
  const full = [text, url].filter(Boolean).join(' ');
  if (navigator.share && matchMedia('(pointer:coarse)').matches) try { await navigator.share({ text: full }); return 'shared'; } catch (e) { if (e?.name === 'AbortError') return ''; } // mag het hier niet, dan kopiëren
  try { await navigator.clipboard.writeText(full); return 'copied'; } catch { return ''; }
}
export async function saveFile(filename, data) {
  if (isNative()) { const f = await call('Filesystem', 'writeFile', { path: filename, data, directory: 'CACHE', encoding: 'utf8' }); if (!f?.uri) throw new Error('bestand'); await call('Share', 'share', { files: [f.uri], title: filename }); return; }
  const d = await globalThis.claude?.use?.('downloads'); if (d) return d.save({ filename, data });
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([data], { type: filename.endsWith('csv') ? 'text/csv' : 'application/json' })); a.download = filename; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
// Een plaatje delen: op de telefoon via het deelmenu, in de browser als dat kan en anders als download.
// text gaat als bericht mee met het plaatje. Apps als WhatsApp zetten dat eronder.
export async function shareFile(filename, blob, title = '', text = '') {
  if (isNative()) { const data = await new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(String(r.result).split(',')[1]); r.onerror = no; r.readAsDataURL(blob); }), f = await call('Filesystem', 'writeFile', { path: filename, data, directory: 'CACHE' }); if (!f?.uri) return false; await call('Share', 'share', { files: [f.uri], title, ...(text && { text }) }); return true; }
  const file = new File([blob], filename, { type: blob.type }); if (navigator.canShare?.({ files: [file] })) try { await navigator.share({ files: [file], title, ...(text && { text }) }); return true; } catch (e) { if (e?.name === 'AbortError') throw e; }
  const d = await globalThis.claude?.use?.('downloads').catch(() => null); if (d) { await d.save({ filename, data: blob }); return true; }
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = filename; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); return true;
}
export function setup({ onBack, onResume, onNote }) {
  document.documentElement.dataset.platform = platform(); try { navigator.storage?.persist?.()?.catch?.(() => {}); } catch { /* */ } // vraag de telefoon om deze opslag niet op te ruimen als hij vol raakt
  if (!isNative()) return;
  P('App')?.addListener('backButton', () => { if (!onBack()) call('App', 'minimizeApp'); });
  P('App')?.addListener('appStateChange', (s) => { if (s.isActive) { onResume(); document.dispatchEvent(new Event('resume')); } });
  P('LocalNotifications')?.addListener('localNotificationActionPerformed', (e) => onNote(e.notification?.extra?.go || 'home'));
  setTimeout(() => splashOff(250), 60);
}
// Het zwarte opstartscherm van de telefoon weg, één keer. De intro doet dit zelf zodra zijn eerste beeld staat.
let splash = null;
export const splashOff = (fade = 0) => splash ||= call('SplashScreen', 'hide', { fadeOutDuration: fade });
export const statusBar = (light) => call('StatusBar', 'setStyle', { style: light ? 'LIGHT' : 'DARK' });

// Extra's van de telefoon die niet overal bestaan. Bestaat het niet, dan staat er ook geen knop.
const extra = (m) => isNative() && typeof P('Downrise')?.[m] === 'function';
export const canMail = () => extra('mail');
export const openMail = async () => (await call('Downrise', 'mail'))?.ok === true;

// ---- Herinneringen ----
export const notesAllowed = async () => (await call('LocalNotifications', 'checkPermissions'))?.display || 'denied';
export const askNotes = async () => (await call('LocalNotifications', 'requestPermissions'))?.display === 'granted';
const CHAN = { channelId: 'reminders', smallIcon: 'ic_stat_note' };
export const canUpdate = () => extra('update'); // alleen in de app die je zelf deelt; een winkelversie werkt zichzelf bij
export const openUpdate = async (url) => (await call('Downrise', 'update', { url }))?.ok === true;
// Bijwerken zonder de app uit te gaan: ophalen, controleren en het installatievenster openen.
export const canFetch = () => extra('fetchUpdate');
const wants = (u) => ({ v: u.v, files: u.direct.files, size: u.direct.size, sha: u.direct.sha });
export const updateReady = async (u) => (await call('Downrise', 'updateReady', wants(u))) || {};
export const fetchUpdate = async (u) => (await call('Downrise', 'fetchUpdate', wants(u))) || { why: 'server' };
export const stopUpdate = () => call('Downrise', 'stopUpdate');
export const installUpdate = async (v) => (await call('Downrise', 'install', { v })) || { why: 'server' };
export const allowInstall = () => call('Downrise', 'allowInstall');
let told = null; export const onProgress = (f) => { if (told === null) P('Downrise')?.addListener?.('updateProgress', (e) => told?.(e)); told = f; };
export const canOpenNotes = () => extra('noteSettings');
export const openNotes = () => call('Downrise', 'noteSettings');
export async function showNote(n) { await call('LocalNotifications', 'createChannel', { id: 'reminders', name: L('Herinneringen', 'Reminders'), importance: 3 }); return !!(await call('LocalNotifications', 'schedule', { notifications: [{ ...n, ...CHAN }] })); }
let busy = Promise.resolve(); // twee keer tegelijk plannen zou dubbele meldingen geven
export const planNotes = (list) => (busy = busy.then(() => replace(list), () => replace(list)));
async function replace(list) {
  if (!isNative() || (await notesAllowed()) !== 'granted') return;
  await call('LocalNotifications', 'createChannel', { id: 'reminders', name: L('Herinneringen', 'Reminders'), importance: 3 });
  const q = await call('LocalNotifications', 'getPending'); if (q?.notifications?.length) await call('LocalNotifications', 'cancel', { notifications: q.notifications.map((x) => ({ id: x.id })) });
  if (list.length) await call('LocalNotifications', 'schedule', { notifications: list.map((n) => ({ ...n, ...CHAN })) });
}
