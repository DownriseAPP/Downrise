// Controleert de serverinstellingen in config.js en geeft bij een probleem een duidelijke uitleg, in plaats van een lege pagina.
import { L } from '../i18n.js';
export const SCHEMA = 53; // versie van de database die deze app nodig heeft
const role = (k) => { try { return JSON.parse(atob(k.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))).role || ''; } catch { return ''; } };
// none = bewust geen server, ok = klaar om te verbinden, de rest is een fout die de maker moet oplossen.
export function checkConfig(cfg = {}) {
  const url = String(cfg.supabaseUrl || '').trim(), key = String(cfg.anonKey || '').trim();
  if (!url && !key) return 'none'; if (!url || !key) return 'partial';
  if (key.startsWith('sb_secret') || role(key) === 'service_role') return 'secret';
  try { const u = new URL(url); if (u.protocol !== 'https:' && !['localhost', '127.0.0.1'].includes(u.hostname)) return 'url'; } catch { return 'url'; }
  return key.length < 20 ? 'key' : 'ok';
}
export const SERVER_TEXT = {
  none: () => [L('Geen server aangesloten', 'No server connected'), L('Deze versie bewaart alles op dit toestel. Ranglijst, vrienden en duels werken zodra de maker een server aansluit.', 'This version keeps everything on this device. Leaderboards, friends and duels work once the maker connects a server.')],
  partial: () => [L('Serverinstelling niet compleet', 'Server setting incomplete'), L('In config.js moeten zowel supabaseUrl als anonKey staan.', 'config.js needs both supabaseUrl and anonKey.')],
  url: () => [L('Serveradres klopt niet', 'Server address is wrong'), L('supabaseUrl in config.js moet beginnen met https://.', 'supabaseUrl in config.js must start with https://.')],
  key: () => [L('Serversleutel klopt niet', 'Server key is wrong'), L('Kopieer de publishable- of anon-sleutel opnieuw uit Supabase naar config.js.', 'Copy the publishable or anon key from Supabase to config.js again.')],
  secret: () => [L('Geheime sleutel gevonden', 'Secret key found'), L('In config.js staat een geheime sleutel. Die mag nooit in de app. De app maakt daarom geen verbinding. Vervang hem door de publishable-sleutel en maak in Supabase een nieuwe geheime sleutel.', 'config.js contains a secret key. It must never be in the app, so the app does not connect. Replace it with the publishable key and create a new secret key in Supabase.')],
  unreachable: () => [L('Server niet bereikbaar', 'Server unreachable'), L('Controleer je internet. Je trainingen worden bewaard en later verstuurd.', 'Check your internet. Your workouts are kept and sent later.')],
  schema: () => [L('Database nog niet ingericht', 'Database not set up yet'), L('De server antwoordt, maar de tabellen ontbreken of zijn verouderd. Voer de SQL-bestanden uit supabase/migrations uit.', 'The server answers, but the tables are missing or outdated. Run the SQL files from supabase/migrations.')],
  name: () => [L('Je naam is al bezet', 'Your name is taken'), L('Een andere speler heet al zo. Kies een andere naam, dan worden je trainingen verstuurd. Tot die tijd blijven ze op je telefoon staan.', 'Another player already uses it. Pick another name and your workouts will be sent. Until then they stay on your phone.')],
  function: () => [L('Rekenfunctie ontbreekt', 'Server function missing'), L('Trainingen komen binnen, maar XP en ranks worden niet bijgewerkt op de ranglijst. Zet de functie recompute online.', "Workouts arrive, but XP and ranks aren't updated on the leaderboard. Deploy the recompute function.")],
  ok: () => [L('Verbonden', 'Connected'), L('Je trainingen worden gesynchroniseerd en op de server gecontroleerd.', 'Your workouts are synced and checked on the server.')],
};

// Een nieuwe versie van de app die je zelf deelt. De server noemt het nummer, de plek en wat er nieuw is; wij geloven alleen een echte versie, een bekende plek en gewone tekst.
const PLACES = ['drive.google.com', 'github.com'], parts = (v) => String(v).split('.').map(Number);
const newer = (a, b) => { const x = parts(a), y = parts(b); for (let i = 0; i < 3; i++) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0); return false; };
// base: het adres van je eigen server. Daar staan de bestanden om rechtstreeks bij te werken; de server noemt alleen namen, dus het kan nooit ergens anders heen.
function direct(x, base) {
  if (!base || !Array.isArray(x.files) || !x.files.length || x.files.length > 20 || !x.files.every((n) => typeof n === 'string' && /^[A-Za-z0-9._-]{1,60}$/.test(n)) || !/^[0-9a-f]{64}$/.test(x.sha) || !Number.isInteger(x.size) || x.size < 1e6 || x.size > 6e7) return null;
  return { files: x.files.map((n) => `${base.replace(/\/+$/, '')}/storage/v1/object/public/app/${n}`), size: x.size, sha: x.sha };
}
export function readUpdate(x, mine, base = '') {
  if (!x || typeof x !== 'object' || typeof x.v !== 'string' || !/^\d{1,3}\.\d{1,3}\.\d{1,3}$/.test(x.v) || !newer(x.v, mine)) return null;
  let url = ''; try { const u = new URL(x.url); if (u.protocol === 'https:' && PLACES.includes(u.hostname) && !u.username && !u.port) url = u.href; } catch { /* geen link */ }
  const d = direct(x, base); if (!url && !d) return null;
  const t = (s) => (typeof s === 'string' ? s.replace(/\s+/g, ' ').trim().slice(0, 200) : ''); return { v: x.v, url, direct: d, text: [t(x.nl), t(x.en) || t(x.nl)] };
}
