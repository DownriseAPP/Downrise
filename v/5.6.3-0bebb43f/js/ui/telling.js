// "Klopt het aantal?" na een training. Jij bent de enige die het echt weet, en met de meting erbij is na te gaan waarom de teller het anders zag.
// Je antwoord verandert niets aan je push-ups of XP, anders kon iedereen zichzelf push-ups geven.
import { L, clock, esc, num } from '../i18n.js';
import { BRAND } from '../brand.js';
import { icon } from './icons.js';
import { $, toast, sheet, closeSheet, stepper, bindSteppers } from './parts.js';
import { WHY, seal } from '../vision/meting.js';
import { tapeOf, markTape } from '../data/tapes.js';
import { store, saveProfile } from '../data/store.js';
import { canSend, sendTape } from '../online/link.js';
import { saveFile } from './native.js';

// Was er iets om naar te vragen? Veel afgekeurd, vaak uit beeld, of een stilte waarin de app je kwijt was.
const lost = (w) => (w.q || []).filter((x) => WHY[x[2]] && WHY[x[2]] !== 'still' && x[0] > 0), odd = (w) => (w.partial | 0) >= 3 && w.partial / (w.reps + w.partial) > 0.15 || w.seen < 0.6 || lost(w).length > 0;
const said = {}; // wat je bij deze training antwoordde, zolang de app open is
export const countAsk = (r) => {
  const w = r.w, k = said[w.id]; if (r.demo || !r.tape && !k) return ''; const row = (ic, t, d, btn = '') => `<section class="card col telc"><div class="row"><span class="ico ${k ? 'done' : ''}">${icon(ic)}</span><div class="gr"><h3>${t}</h3><span class="mute sm">${d}</span></div></div>${btn}</section>`;
  if (k === 'ok') return row('check', L('Mooi, dan telt hij goed', 'Good, the count is right'), L('Bedankt voor je antwoord.', 'Thanks for your answer.')); if (k) return row('check', k.sent ? L('Je meting is verstuurd', 'Your measurement was sent') : L('Bedankt voor je antwoord', 'Thanks for your answer'), L(`Jij telde er ${k.n}, de app ${w.reps}.`, `You counted ${k.n}, the app ${w.reps}.`), k.sent ? '' : `<button class="btn" data-a="telno">${icon('share-2')}${L('Meting versturen', 'Send measurement')}</button>`);
  // De eerste trainingen vragen we het altijd. Daarna alleen als er iets opviel, anders wordt het gezeur.
  if ((store.profile.ext?.tel | 0) >= 8 && !odd(w)) return `<button class="btn o" data-a="telno">${L('Klopt het aantal niet?', 'Is the count wrong?')}</button>`;
  return row('scan-line', L('Klopt het aantal?', 'Is the count right?'), L(`Ik telde ${w.reps === 1 ? '1 push-up' : `${w.reps} push-ups`}.`, `I counted ${w.reps === 1 ? '1 push-up' : `${w.reps} push-ups`}.`), `<div class="g2"><button class="btn" data-a="telok">${icon('check')}${L('Ja', 'Yes')}</button><button class="btn" data-a="telno">${L('Nee', 'No')}</button></div>`);
};
const answered = () => saveProfile({ ext: { ...store.profile.ext, tel: (store.profile.ext?.tel | 0) + 1 } });
export function countOk(w) { said[w.id] = 'ok'; markTape(w.id, { said: w.reps }); answered(); }
export async function countNo(w) {
  const x = await tapeOf(w.id); if (!x) return toast(L('De meting van deze training is er niet meer.', 'The measurement of this workout is no longer there.')); const send = canSend(), old = said[w.id]?.n ?? x.said ?? w.reps;
  sheet(`<h2>${L('Hoeveel waren het er echt?', 'How many did you really do?')}</h2><div class="row sp"><div class="gr"><h3>Push-ups</h3><span class="mute sm">${L(`De app telde er ${w.reps}${w.partial ? ` en keurde er ${w.partial} af` : ''}`, `The app counted ${w.reps}${w.partial ? ` and rejected ${w.partial}` : ''}`)}</span></div>${stepper('tel', old, 0, Math.max(200, w.reps * 3))}</div>
    <p class="mute sm">${L('Je aantal en XP veranderen hier niet door. Met de meting kan de teller wel beter worden.', "This doesn't change your count or XP. The measurement does help make the counter better.")} ${L('Er zit geen beeld in, alleen de punten op je lichaam: waar je schouders, ellebogen en handen waren.', 'It contains no picture, only the points on your body: where your shoulders, elbows and hands were.')}</p>
    <button class="btn p" data-s>${icon(send ? 'mail' : 'share-2')}${send ? L('Meting versturen', 'Send measurement') : L('Meting delen', 'Share measurement')}</button>${send ? `<button class="btn" data-f>${icon('share-2')}${L('Delen als bestand', 'Share as a file')}</button>` : ''}<button class="btn o" data-n>${L('Alleen het aantal doorgeven', 'Only tell the number')}</button>`, (e) => {
    bindSteppers(e); const many = () => +$('#tel', e).textContent, note = (sent) => { if (!said[w.id]) answered(); said[w.id] = { n: many(), sent }; markTape(w.id, { said: many(), ...(sent && { sent: Date.now() }) }); closeSheet(); document.dispatchEvent(new Event('telling')); };
    const file = async () => { try { await saveFile(`${BRAND.name.toLowerCase()}-meting-${w.reps}-${many()}.txt`, await seal(x.pack, { ...x.info, id: w.id, zelf: many() })); note(true); } catch { toast(L('Delen is niet gelukt of geannuleerd.', 'Sharing failed or was cancelled.')); } };
    const busy = (b, on) => { b.disabled = on; b.classList.toggle('wait', on); };
    $('[data-s]', e).onclick = async (ev) => { const b = ev.currentTarget; if (!send) return file(); busy(b, true); try { await sendTape(w.id, w.reps, many(), await seal(x.pack, { ...x.info, id: w.id, zelf: many() })); note(true); toast(L('Verstuurd. Bedankt!', 'Sent. Thank you!')); } catch (er) { console.warn('meting', er?.message); busy(b, false); toast(L('Versturen lukt nu niet. Probeer het later of deel het als bestand.', "Sending isn't working right now. Try later or share it as a file.")); } };
    const f = $('[data-f]', e); if (f) f.onclick = file; $('[data-n]', e).onclick = () => note(false);
  });
}
// Stiltes van zes seconden of langer, met wat de app toen zag. Rust hoort er gewoon bij, dus dat staat er ook zo.
const SAW = () => ({ still: L('Je lag stil in de beginhouding', 'You were still in the starting position'), away: L('Je was uit beeld', 'You were out of view'), close: L('Je was te dichtbij', 'You were too close'), far: L('Je was te ver weg', 'You were too far away'), dark: L('Je was niet duidelijk te zien', "You couldn't be seen clearly"), pose: L('Je lag niet in de push-uphouding', "You weren't in push-up position"), tilt: L('Je handen vielen buiten beeld', 'Your hands were out of view'), back: L('De telefoon stond te dichtbij', 'The phone was too close'), arms: L('Je armen waren nog niet gestrekt', "Your arms weren't straight yet"), knees: L('Je zat op je knieën', 'You were on your knees') });
export function silences(w) {
  const l = (w.q || []).filter((x) => Array.isArray(x) && WHY[x[2]]); if (!l.length) return ''; const T = SAW();
  return `<section class="card col"><div><h3>${L('Stiltes tussen je push-ups', 'Silences between your push-ups')}</h3><span class="mute sm">${L('Zes seconden of langer zonder push-up, en wat de app toen zag.', 'Six seconds or longer without a push-up, and what the app saw.')}</span></div><div class="bill">${l.slice(0, 8).map(([a, n, y]) => `<div><span class="ic mute">${icon(WHY[y] === 'still' ? 'pause' : 'eye-off', 20)}</span><span class="gr">${esc(T[WHY[y]])}<br><span class="mute xs">${L('Vanaf', 'From')} ${clock(a / 10)}</span></span><b class="nw">${num(Math.round(n / 10))} s</b></div>`).join('')}</div>${l.length > 8 ? `<span class="mute sm">${L(`En nog ${l.length - 8}`, `And ${l.length - 8} more`)}</span>` : ''}</section>`;
}
