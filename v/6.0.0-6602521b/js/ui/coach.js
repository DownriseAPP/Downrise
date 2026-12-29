// Stem, geluid en trillen. Tijdens push-ups kijk je niet naar je scherm, dus horen is belangrijk.
import { L, getLang } from '../i18n.js';
import { isNative, haptic, canSpeak, speakNative, hushNative } from './native.js';
let ac = null, on = { sound: true, voice: true, vibrate: true, sounds: 'full', haptics: 'strong' }, lastCue = {}, voice = null;
export const CUES = {
  perfect: () => L('Perfecte uitvoering!', 'Perfect rep!'), good: () => L('Mooi, ga zo door!', 'Nice, keep going!'), counted: () => L('Die telt!', 'That counts!'),
  lower: () => L('Zak verder', 'Go lower'), extend: () => L('Strek je armen volledig', 'Fully extend your arms'),
  deeper: () => L('Goed, zak nog iets dieper', 'Good, go a little deeper'), hips: () => L('Heupen iets lager', 'Hips a little lower'), steady: () => L('Houd je heupen stabiel', 'Keep your hips steady'), slower2: () => L('Ga iets langzamer', 'Slow down a little'),
  light: () => L('Het is hier te donker voor de camera', "It's too dark for the camera"), slowcam: () => L('Je toestel houdt het net niet bij. Ga iets langzamer', "Your device can't quite keep up. Slow down a little"),
  hold: () => L('Blijf stil met gestrekte armen', 'Hold still with straight arms'), down: () => L('Zak rustig zo diep als je kunt', 'Slowly go as low as you can'), up: () => L('En helemaal omhoog', 'And all the way up'),
  back_straight: () => L('Houd je heupen recht', 'Keep your hips level'), slower: () => L('Iets langzamer, dan telt hij', 'A bit slower to make it count'), hands: () => L('Houd je handen op één plek', 'Keep your hands in place'),
  knees: () => L('Kom van je knieën, steun op je tenen', 'Get off your knees, support yourself on your toes'), toes: () => L('Steun op je tenen en houd je lichaam recht', 'Stay on your toes and keep your body straight'), whole: () => L('Zak met je hele lichaam', 'Lower your whole body'),
  lost: () => L('De camera kan je lichaam niet goed herkennen', "The camera can't recognise your body well"), frame: () => L('Ga goed in beeld liggen', 'Get fully into the picture'), back: () => L('Plaats je telefoon iets verder weg', 'Move your phone further away'), tilt: () => L('Zet je telefoon rechterop, ik zie je handen niet', "Stand your phone more upright, I can't see your hands"), closer: () => L('Zet je telefoon iets dichterbij', 'Move your phone closer'),
  position: () => L('Neem de push-uphouding aan', 'Get into push-up position'), search: () => L('Ik zoek je lichaam…', 'Looking for you…'), go: () => L('Klaar. Begin maar!', 'Ready. Go ahead!'), push: () => L('Omhoog!', 'Push up!'),
};
export const CUE_COLOR = { perfect: '#39ff6a', good: '#39ff6a', counted: '#39ff6a', go: '#39ff6a', push: '#39ff6a', lost: '#ff6673', frame: '#ff6673', back: '#ff6673', tilt: '#ff6673', closer: '#ff6673', position: '#f3f7f5', search: '#f3f7f5' };
const SPOKEN = { deeper: 9000, hips: 8000, steady: 9000, slower2: 9000, light: 15000, slowcam: 25000, hold: 9000, down: 3500, up: 3500, lower: 4000, extend: 4000, back_straight: 7000, slower: 5000, lost: 9000, frame: 9000, back: 9000, tilt: 9000, closer: 9000, position: 12000, knees: 7000, toes: 7000, whole: 6000, go: 6000, hands: 8000 };
export function unlock(s) {
  on = { sound: s.sound, voice: s.voice, vibrate: s.vibrate, sounds: s.sounds, haptics: s.haptics }; lastCue = {};
  try { ac ||= new (globalThis.AudioContext || globalThis.webkitAudioContext)(); ac.resume?.(); } catch { ac = null; }
  try { voice = speechSynthesis.getVoices().find((v) => v.lang.toLowerCase().startsWith(getLang())) || null; speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(' '); u.volume = 0; if (on.voice) speechSynthesis.speak(u); } catch { /* geen stem beschikbaar */ }
}
function tone(f = 880, ms = 90, vol = 0.25, type = 'sine', at = 0) {
  if (!ac || !on.sound) return; const t = ac.currentTime + at, o = ac.createOscillator(), g = ac.createGain();
  o.type = type; o.frequency.value = f; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + ms / 1000); o.connect(g).connect(ac.destination); o.start(t); o.stop(t + ms / 1000);
}
export const sfx = {
  // Per zeldzaamheid een eigen klank: een tikje, een glans, een gouden akkoord, en voor mythisch een lage aanloop die openbreekt.
  soft: () => [880, 1320].forEach((f, i) => tone(f, 160, 0.12, 'sine', i * 0.07)), sweep: () => [659, 880, 1175, 1568].forEach((f, i) => tone(f, 300, 0.14, 'triangle', 0.12 + i * 0.06)),
  gold: () => { tone(98, 700, 0.22, 'sine'); [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, 900, 0.14, 'triangle', 0.62 + i * 0.05)); [262, 392].forEach((f) => tone(f, 1500, 0.15, 'sine', 0.62)); [1568, 2093, 2637].forEach((f, i) => tone(f, 500, 0.06, 'sine', 1.05 + i * 0.12)); },
  myth: () => { [55, 82, 110].forEach((f, i) => tone(f, 1100, 0.24, 'sawtooth', i * 0.12)); [220, 277, 330, 415, 554].forEach((f, i) => tone(f, 160, 0.1, 'triangle', 0.35 + i * 0.13)); [277, 415, 554, 831, 1109].forEach((f) => tone(f, 1700, 0.11, 'triangle', 1.15)); [2217, 1661, 2489, 3322].forEach((f, i) => tone(f, 420, 0.05, 'sine', 1.45 + i * 0.13)); },
  record: () => { [392, 494, 587].forEach((f, i) => tone(f, 150, 0.16, 'triangle', i * 0.13)); tone(98, 500, 0.24, 'sine', 0.6); [784, 988, 1175, 1568].forEach((f, i) => tone(f, 700, 0.15, 'triangle', 0.62 + i * 0.04)); [2093, 2637].forEach((f, i) => tone(f, 420, 0.06, 'sine', 0.95 + i * 0.12)); },
  rep: () => { tone(740, 80); if (on.sounds !== 'soft') tone(1110, 130, 0.22, 'sine', 0.06); }, miss: () => tone(190, 190, 0.2, 'triangle'), tick: () => tone(620, 90), go: () => tone(1240, 380, 0.3),
  down: () => tone(300, 90, 0.16, 'triangle'), up: () => tone(600, 90, 0.16, 'triangle'), rest: () => [784, 523].forEach((f, i) => tone(f, 240, 0.2, 'sine', i * 0.14)),
  end: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, 260, 0.2, 'sine', i * 0.11)), epic: () => { [392, 523, 659, 784, 1047, 1319, 1568].forEach((f, i) => tone(f, 620, 0.16, 'triangle', i * 0.085)); [131, 196].forEach((f) => tone(f, 1100, 0.2, 'sine', 0.55)); }, win: () => [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, 420, 0.18, 'triangle', i * 0.09)),
};
let talking = 0;
export function speak(text, cut = true) {
  if (!on.voice) return;
  if (canSpeak()) { if (!cut && Date.now() < talking) return; talking = Date.now() + 350 + String(text).length * 65; speakNative(String(text), getLang() === 'en' ? 'en-GB' : 'nl-NL', cut); return; }
  if (!globalThis.speechSynthesis) return;
  try { if (cut) speechSynthesis.cancel(); else if (speechSynthesis.speaking) return; const u = new SpeechSynthesisUtterance(String(text)); u.lang = getLang() === 'en' ? 'en-GB' : 'nl-NL'; if (voice) u.voice = voice; u.rate = 1.12; speechSynthesis.speak(u); } catch { /* stil verder */ }
}
export function cueVoice(id) { const gap = SPOKEN[id], t = performance.now(); if (!gap || t - (lastCue[id] ?? -1e9) < gap) return; lastCue[id] = t; speak(CUES[id](), false); }
export const buzz = (p, kind) => { if (!on.vibrate) return; if (isNative()) return void haptic[kind || 'rep'](on.haptics); if (on.haptics === 'light') p = [].concat(p).map((x) => Math.round(x * 0.5)); try { navigator.vibrate?.(p); } catch { /* niet ondersteund */ } };
export const hush = () => { if (canSpeak()) hushNative(); try { speechSynthesis.cancel(); } catch { /* */ } };
