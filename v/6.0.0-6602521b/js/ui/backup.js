// Reservekopie maken, bekijken en terugzetten.
import { L, num, esc, fmtDay, dateText } from '../i18n.js';
import { icon } from './icons.js';
import { $, sheet, closeSheet, toast, stat } from './parts.js';
import { BRAND } from '../brand.js';
import { store, live } from '../data/store.js';
import { backupText, readBackup, readCopy, restore, copies, lastFile, fileMade, MAX_SIZE } from '../data/backup.js';
import { saveFile } from './native.js';
import { dayKey } from '../engine/rules.js';
import { asGuest } from '../online/link.js';

export const when = (t) => (t ? `${fmtDay(dayKey(t), { day: 'numeric', month: 'long' })}, ${dateText(new Date(t), { hour: '2-digit', minute: '2-digit' })}` : '');
const WHY = { json: () => L('Dit bestand is niet compleet of geen reservekopie.', 'This file is incomplete or not a backup.'), format: () => L(`Dit is geen reservekopie van ${BRAND.name}.`, `This is not a ${BRAND.name} backup.`), new: () => L('Deze kopie is gemaakt met een nieuwere versie. Werk de app eerst bij.', 'This backup was made with a newer version. Update the app first.'), empty: () => L('In deze kopie staat niets om terug te zetten.', 'There is nothing to restore in this backup.'), save: () => L('Terugzetten lukte niet, omdat bewaren mislukte. Alles is gebleven zoals het was.', 'Restoring failed because saving failed. Everything is as it was.'), big: () => L('Dit bestand is te groot.', 'This file is too big.') };
const sorry = (e) => toast((WHY[e?.code] || WHY.json)());

// Bewaart alles in één bestand op de plek die jij kiest.
export async function makeFile() {
  try { await saveFile(`${BRAND.name.toLowerCase()}-${L('reservekopie', 'backup')}-${dayKey(Date.now())}.json`, backupText()); await fileMade(); return true; } catch { toast(L('Opslaan is niet gelukt of geannuleerd.', 'Saving failed or was cancelled.')); return false; }
}
export function pickFile(done) {
  const i = document.createElement('input'); i.type = 'file'; i.accept = '.json,application/json'; i.onchange = async () => { const f = i.files[0]; if (!f) return; if (f.size > MAX_SIZE) return sorry({ code: 'big' }); try { preview(readBackup(await f.text()), done); } catch (e) { sorry(e); } }; i.click();
}
export async function openCopy(at, done) { try { preview(await readCopy(at), done); } catch (e) { sorry(e); } }

// Wie op een nieuwe telefoon meteen zijn kopie terugzet, heeft nog niet gekozen of hij een account wil. Hij is dan niet ingelogd, dus krijgt hij alles terug, met XP. Een account maken kan daarna nog; de server rekent dan zelf alles na.
async function putBack(b, how) { if (store.needsLogin) await asGuest(); return restore(b, how); }
// Eerst laten zien wat erin zit en wat er gebeurt. Pas daarna verandert er iets.
function preview(b, done) {
  const has = !!store.profile && live().length > 0, plain = !b.full || (!!store.adapter && !store.needsLogin), days = b.from ? (b.from === b.to ? fmtDay(b.from, { day: 'numeric', month: 'long', year: 'numeric' }) : `${fmtDay(b.from, { day: 'numeric', month: 'short', year: 'numeric' })} ${L('tot en met', 'to')} ${fmtDay(b.to, { day: 'numeric', month: 'short', year: 'numeric' })}`) : '';
  sheet(`<h2>${L('Dit staat erin', "What's inside")}</h2><div class="sheetn three">${stat(num(b.count), b.count === 1 ? L('training', 'workout') : L('trainingen', 'workouts'))}${stat(num(b.reps), 'push-ups')}${stat(num(b.best), L('record op rij', 'record in a row'))}</div>
  <p class="mute sm">${b.name ? `${esc(b.name)}. ` : ''}${days}${b.at ? `<br>${L('Gemaakt op', 'Made on')} ${when(b.at)}` : ''}</p>
  ${!b.ok ? `<p class="row t8 sm"><span style="color:var(--amber)">${icon('triangle-alert', 22)}</span><span>${L('Dit bestand is beschadigd of met de hand aangepast. De trainingen kunnen terug in je geschiedenis, maar geven geen XP.', 'This file is damaged or was edited by hand. The workouts can return to your history, but give no XP.')}</span></p>` : plain ? `<p class="sm">${L('De trainingen komen in je geschiedenis en records. Omdat deze versie een ranglijst heeft, geven ze geen XP of rankpunten.', 'The workouts go into your history and records. Because this version has a leaderboard, they give no XP or rank points.')}</p>` : `<p class="sm">${L('Je krijgt alles terug: trainingen, XP, level, badges, plan, doelen en instellingen.', 'You get everything back: workouts, XP, level, badges, plan, goals and settings.')}</p>`}
  ${b.bad ? `<p class="mute sm">${L(`${num(b.bad)} regels waren onleesbaar en sla ik over.`, `${num(b.bad)} entries were unreadable and will be skipped.`)}</p>` : ''}
  <button class="btn p" data-m>${has ? L('Samenvoegen met wat ik heb', 'Merge with what I have') : L('Terugzetten', 'Restore')}</button>${has && !plain ? `<button class="btn o" data-r>${L('Alles vervangen door deze kopie', 'Replace everything with this backup')}</button><p class="mute xs c">${L('Je huidige stand bewaar ik eerst als kopie, dus je kunt altijd terug.', 'I first keep your current state as a copy, so you can always go back.')}</p>` : ''}<button class="btn o" data-close>${L('Annuleer', 'Cancel')}</button>`, (e) => {
    const run = async (how) => { e.querySelectorAll('.btn').forEach((x) => { x.disabled = true; }); try { const q = await putBack(b, how); closeSheet(); done?.(q); toast(how === 'replace' ? L('Je kopie staat terug.', 'Your backup is restored.') : q.added ? L(`${num(q.added)} ${q.added === 1 ? 'training' : 'trainingen'} teruggezet.`, `${num(q.added)} ${q.added === 1 ? 'workout' : 'workouts'} restored.`) : L('Alles uit deze kopie had je al.', 'You already had everything in this backup.')); } catch (x) { closeSheet(); sorry(x); } };
    $('[data-m]', e).onclick = () => run('merge'); const r = $('[data-r]', e); if (r) r.onclick = () => run('replace');
  });
}
// Stand van zaken voor het scherm Reservekopie. Wordt geladen bij het openen, want het staat in de database.
export const bk = { list: [], file: { at: 0, since: 0 }, ready: false };
export async function loadBk() { bk.list = await copies(); bk.file = await lastFile(); bk.ready = true; return bk; }
