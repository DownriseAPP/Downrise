// Beloningen als plaatje: kleding, randen, achtergronden, badges en titels, overal op dezelfde manier getekend.
import { L, T, esc } from '../i18n.js';
import { icon } from './icons.js';
import { SLOTS, REWARDS, REWARD_ICON } from '../engine/outfit.js';
import { SPECIALS } from '../engine/frames.js';
import { ACH } from '../engine/achievements.js';
import { avatar, achBadge } from './art.js';
import { itemArt } from './dress.js';
import { scene } from './scenes.js';
import { me, head } from './screens/base.js';

export function rewardArt(r, n = 62) {
  const it = SLOTS[r.kind]?.find((x) => x.id === r.id); if (it) return itemArt(it, n);
  if (r.kind === 'theme') return `<span class="thumb" style="width:${n}px;height:${n}px">${scene(r.id)}</span>`;
  if (r.kind === 'frame') return avatar({ ...me(), fx: '', fr: r.tier }, n * 0.86);
  if (r.kind === 'special' && SPECIALS[r.id]) return avatar({ ...me(), fr: 0, fx: `${r.id}:1:${SPECIALS[r.id].at[0]}` }, n * 0.86);
  if (r.kind === 'badge' && ACH[r.id]) return achBadge(ACH[r.id], true, n);
  return `<span class="ricon" style="width:${n}px;height:${n}px">${icon(REWARD_ICON[r.kind] || 'award', Math.round(n * 0.46))}</span>`;
}
// Een tegel met het plaatje, de naam en op welk level je het krijgt. Wat je al hebt, heeft een vinkje.
export const rewardTile = (r, level, n = 62) => `<div class="rw ${r.lv <= level ? 'on' : ''} ${r.kind === 'title' || r.kind === 'freeze' ? 'ic' : ''}">${rewardArt(r, n)}<span class="xs b">${esc(T(r.name).replace(/^(Rand|Achtergrond|Titel|Badge) |( frame| background| title| badge)$/gi, (m) => '').replace(/^./, (c) => c.toUpperCase()))}</span><span class="xs mute">${r.lv <= level ? icon('check', 15) : `Level ${r.lv}`}</span></div>`;
// Wat er als volgende komt, op een rij die je opzij schuift.
export function comingUp(S, max = 8) {
  const l = REWARDS.filter((r) => r.lv > S.level).slice(0, max); if (!l.length) return '';
  return `<section class="col">${head(L('Wat je nog krijgt', "What you'll get next"), 'sub:levels')}<div class="rws" data-a="sub:levels" tabindex="0" role="group" aria-label="${L('Wat je nog krijgt', "What you'll get next")}">${l.map((r) => rewardTile(r, S.level)).join('')}</div></section>`;
}
