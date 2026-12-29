// Nederlands en Engels staan naast elkaar in de code: L('Hallo', 'Hello').
import { BRAND } from './brand.js';
let lang = 'nl';
const B = BRAND.name === 'REPUP' ? (s) => s : (s) => (typeof s === 'string' ? s.replaceAll('REPUP', BRAND.name) : s);
export const setLang = (l) => { lang = l === 'en' ? 'en' : 'nl'; document.documentElement.lang = lang; };
export const getLang = () => lang;
export const L = (nl, en) => B(lang === 'en' ? en : nl);
export const T = (pair) => B(Array.isArray(pair) ? pair[lang === 'en' ? 1 : 0] : pair);
export const loc = () => (lang === 'en' ? 'en-GB' : 'nl-NL');
// Een opmaker maken is duur en gebruiken goedkoop. Daarom bewaren we ze, per taal en tijdzone (die verandert als je reist terwijl de app openstaat).
const kept = new Map(), keep = (key, make) => { let f = kept.get(key); if (!f) kept.set(key, (f = make())); return f; };
export const num = (n, d = 0) => keep(lang + d, () => new Intl.NumberFormat(loc(), { maximumFractionDigits: d })).format(Number(n || 0));
export const dateText = (d, o) => (Number.isNaN(+d) ? '' : keep(lang + d.getTimezoneOffset() + JSON.stringify(o), () => new Intl.DateTimeFormat(loc(), o)).format(d));
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const dateOf = (k) => new Date(k + 'T12:00:00');
// Als kopje: 'donderdag 18 maart' begint dan met een hoofdletter.
export const cap = (t) => t.replace(/^./, (c) => c.toUpperCase());
export const fmtDay = (k, o = { day: 'numeric', month: 'short' }) => dateText(dateOf(k), o);
export const clock = (s) => { s = Math.max(0, Math.round(s)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
export const dur = (s) => { s = Math.round(s); const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60); return h ? `${h} ${L('u', 'h')} ${m} min` : m ? `${m} min` : `${s} s`; };
export function ago(ts) { const m = Math.round((Date.now() - ts) / 6e4); if (m < 1) return L('zojuist', 'just now'); if (m < 60) return `${m} min`; const h = Math.round(m / 60); if (h < 24) return `${h} ${L('u', 'h')}`; const d = Math.round(h / 24); return d < 8 ? `${d} ${L('d', 'd')}` : dateText(new Date(ts), { day: 'numeric', month: 'short' }); }
export const pu = (n) => `${num(n)} push-up${n === 1 ? '' : 's'}`;

// Eerste letter klein, voor een naam midden in een zin.
export const low = (t) => t.charAt(0).toLowerCase() + t.slice(1);
