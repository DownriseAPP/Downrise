// Bevroren regels van versie 1. Alleen nog nodig om oude trainingen om te rekenen; niet meer aanpassen.
// Vaste spelregels: datums, XP, levels en ranks. Puur rekenwerk, ook bruikbaar op de server.
import { BRAND } from '../../brand.js';
const pad = (n) => String(n).padStart(2, '0');
export const dayKey = (ms) => { const d = new Date(ms); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
export const dayNum = (k) => { const [y, m, d] = k.split('-').map(Number); return Math.round(Date.UTC(y, m - 1, d) / 864e5); };
export const numDay = (n) => new Date(n * 864e5).toISOString().slice(0, 10);
export const addDays = (k, n) => numDay(dayNum(k) + n);
export const weekday = (k) => (dayNum(k) + 4) % 7;                         // 0 = zondag
export const weekStart = (k) => addDays(k, -((weekday(k) + 6) % 7));       // maandag
export const monthKey = (k) => k.slice(0, 7);
export const hash = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h >>> 0; };

export const XP = { rep: 5, perfectRep: 6, dailyGoal: 50, weeklyGoal: 250, monthlyGoal: 800, record: 100, streakDay: 5, streakDayMax: 50 };
export const RARITY = { common: 50, rare: 150, epic: 400, legendary: 1000, mythic: 3000 };

// Elk level kost meer dan het vorige: level 2 = 100 XP, level 100 in totaal ruim 430.000 XP.
export const levelCost = (l) => 100 + Math.round((25 * (l - 1) ** 1.3) / 10) * 10;
const CUM = [0, 0]; for (let l = 1; l < 100; l++) CUM[l + 1] = CUM[l] + levelCost(l);
export const xpForLevel = (l) => CUM[Math.max(1, Math.min(100, l))];
export function levelOf(xp) { let l = 1; while (l < 100 && xp >= CUM[l + 1]) l++; return l; }

export const TIERS = [
  { from: 1, name: 'Beginner', color: '#8c9691', sides: 3 },
  { from: 6, name: 'Rookie', color: '#b98a5e', sides: 4 },
  { from: 11, name: 'Apprentice', color: '#5fb6c9', sides: 5 },
  { from: 21, name: 'Athlete', color: '#4c8dff', sides: 6 },
  { from: 31, name: 'Warrior', color: '#ff7a45', sides: 6 },
  { from: 41, name: 'Elite', color: '#ff4d6d', sides: 7 },
  { from: 51, name: 'Champion', color: '#ffc53d', sides: 8 },
  { from: 61, name: 'Master', color: '#36cfa0', sides: 8 },
  { from: 71, name: 'Legend', color: '#c56bff', sides: 9 },
  { from: 81, name: 'Grandmaster', color: '#ff5edb', sides: 10 },
  { from: 91, name: 'Titan', color: '#eaf2ee', sides: 12 },
  { from: 100, name: BRAND.name + ' Legend', color: '#39ff6a', sides: 16 },
];
export const tierOf = (l) => TIERS.reduce((a, t, i) => (l >= t.from ? i : a), 0);

export const RANKS = [
  { name: 'Iron', rp: 0, color: '#77807c' }, { name: 'Bronze', rp: 120, color: '#c0804a' },
  { name: 'Silver', rp: 320, color: '#c3ccd1' }, { name: 'Gold', rp: 620, color: '#ffc93c' },
  { name: 'Platinum', rp: 980, color: '#5fd6c4' }, { name: 'Diamond', rp: 1380, color: '#6bb8ff' },
  { name: 'Master', rp: 1800, color: '#b57bff' }, { name: 'Grandmaster', rp: 2250, color: '#ff5b6e' },
  { name: 'Challenger', rp: 2700, color: '#ffe45c' }, { name: 'Immortal', rp: 3100, color: '#39ff6a' },
];
export const rankOf = (rp) => RANKS.reduce((a, r, i) => (rp >= r.rp ? i : a), 0);
// Seizoenspunten per dag. Volume telt bewust maar beperkt mee, zodat nieuwkomers mee kunnen doen.
export const RP = { active: 20, goal: 15, form: 10, volumeMax: 20, challenge: 10, weekly: 40, event: 60, idle: -8, carry: 0.35 };

export const STREAK_MILES = [[3, 50], [7, 150], [14, 300], [30, 750], [60, 1500], [100, 3000], [365, 10000]];
export const DEFAULT_GOALS = { daily: 20, weekly: 100, monthly: 400, min: 5, rest: [], freeze: true };
export function goalsAt(list, day) { let g = null; for (const c of list || []) if (c.from <= day) g = c; return { ...DEFAULT_GOALS, ...(g || (list || [])[0]) }; }
