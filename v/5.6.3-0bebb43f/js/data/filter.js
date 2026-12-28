// Houdt scheldwoorden uit namen en reacties. Zelfde regels als public.is_clean() in de database.
import { WORDS } from './words.js';
const LEET = { 0: 'o', 1: 'i', 3: 'e', 4: 'a', 5: 's', 7: 't', '@': 'a', $: 's' };
export const normal = (s) => String(s).toLowerCase().normalize('NFKD').replace(/\p{M}/gu, '').replace(/[013457@$]/g, (c) => LEET[c]).replace(/[^\p{L}\p{N}]+/gu, ' ').replace(/(.)\1{2,}/gu, '$1$1').trim();
const SET = new Set(WORDS.map(normal));
export function isClean(text) {
  const a = normal(text).split(' ').filter(Boolean); if (!a.length) return true;
  for (let i = 0; i < a.length; i++) for (let n = 1, s = ''; n <= 4 && i + n <= a.length; n++) { s += (n > 1 ? ' ' : '') + a[i + n - 1]; if (SET.has(s)) return false; }
  // Los getypte letters: "s l e c h t"
  if (a.length > 2 && a.every((x) => x.length === 1) && SET.has(a.join(''))) return false;
  return true;
}
