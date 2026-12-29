// Het trainingsscherm: camera, AI-detectie, teller, sets, rust en opslaan.
import { ZONES, SPEED, paceOf } from '../engine/interval.js';
import { checkSetup, DARK } from '../vision/check.js';
import { L, T, clock, esc, num } from '../i18n.js';
import { BRAND } from '../brand.js';
import { icon } from './icons.js';
import { RepCounter } from '../vision/counter.js';
import { Calibrator } from '../vision/calibrate.js';
import { Sim, MOVES, makeScript, sampleScript } from '../vision/sim.js';
import { labSim } from '../vision/lab.js';
import { Tape, WHY, snap } from '../vision/meting.js';
import { keepTape } from '../data/tapes.js';
import { gainOf } from '../vision/night.js';
import { cameraAsk } from './intro.js';
import { store, set, newId, addWorkout, saveLive, clearLive, myKg } from '../data/store.js';
import { burn } from '../engine/energy.js';
import { dayKey } from '../engine/rules.js';
import { kv } from '../data/idb.js';
import { stayAwake, isNative } from './native.js';
import { figure, moveFigure } from './art.js';
import { releaseLit } from './litfigure.js';
import { unlock, sfx, speak, cueVoice, buzz, hush, CUES, CUE_COLOR } from './coach.js';

// Waarom een poging niet telde, als cijfer in de opgeslagen training. Zo kan de uitslag het later nog uitleggen.
export const REASONS = ['', 'depth', 'lockout', 'fast', 'moved', 'unseen', 'knees', 'body', 'start'];
export const REASON_TEXT = { depth: () => L('Niet diep genoeg', 'Not deep enough'), lockout: () => L('Armen niet gestrekt', 'Arms not extended'), fast: () => L('Te snel', 'Too fast'), moved: () => L('Handen verschoven', 'Hands moved'), unseen: () => L('Niet goed gezien', 'Not seen clearly'), knees: () => L('Op je knieën', 'On your knees'), body: () => L('Lichaam zakte niet mee', "Body didn't come down"), start: () => L('Nog niet in positie', 'Not in position yet') };
export const REASON_ICON = { depth: 'arrow-down-to-line', lockout: 'arrow-up-to-line', fast: 'gauge', moved: 'move-horizontal', unseen: 'eye-off', knees: 'footprints', body: 'move-vertical', start: 'timer' };
// Hoeveel scheelde het? Uit de teller, dus precies wat er gemeten is.
const REASON_HOW = { depth: (n) => (n ? L(`${n}% van de diepte`, `${n}% of the depth`) : ''), lockout: (n) => (n ? L(`${n}% gestrekt`, `${n}% extended`) : ''), fast: (n) => (n ? L(`In ${num(n / 100, 1)} seconde`, `In ${num(n / 100, 1)} seconds`) : ''), moved: () => L('Houd ze op één plek', 'Keep them in place'), unseen: () => L('Telt niet als fout', "Not counted as a mistake"), knees: () => L('Steun op je tenen', 'Support yourself on your toes'), body: () => L('Alleen je schouders gingen omlaag', 'Only your shoulders went down') };
// Wat moet er in beeld zijn? Voeten zie je alleen van opzij, dus die zijn mooi meegenomen maar niet verplicht.
const BODY = [['user', () => L('Hoofd', 'Head'), [0], 0], ['biceps-flexed', () => L('Armen', 'Arms'), [11, 13, 15, 12, 14, 16], 1], ['activity', () => L('Heupen', 'Hips'), [23, 24], 1], ['footprints', () => L('Voeten', 'Feet'), [27, 28], 0]];
// In de rust geen aanwijzingen van de vorige set laten staan.
const hushCue = (w) => { w.lastCue = null; w.q('[data-cue]').textContent = ''; };
const NO_PICTURE = 10000, FROZEN = 4000; // zo lang geen nieuw camerabeeld: dan staat het stil
const SET_GAP = 10000, AUTO_PAUSE = 30000, AWAY = 4000, GONE = 90000, SILENT = 6000;
// Het snelheidsprofiel: elk blok een balk, breed naar tijd en hoog naar snelheid. rows: [zone, seconden].
export const profile = (rows, extra = '') => `<div class="prof ${extra}" aria-hidden="true">${rows.map(([z, s]) => `<i style="flex:${s};height:${ZONES[z].h * 100}%;--z:${ZONES[z].color}"><b></b></i>`).join('')}</div>`;
// Je sets als stukken van één balk: breed naar het aantal push-ups, gevuld naar wat je deed.
const segs = (list, sets, k, cur, big = false) => `<div class="segs ${big ? 'large' : ''}" ${big ? '' : 'aria-hidden="true"'}>${list.map((n, i) => { const did = i < k ? sets[i] ?? n : i === k ? cur : 0; return `<span class="${i < k ? 'done' : i === k ? 'on' : ''}" style="flex:${Math.max(n, 3)}"><i style="width:${Math.min(100, (did / Math.max(1, n)) * 100).toFixed(0)}%"></i>${big && list.length < 9 ? `<b>${i < k ? did : n}</b>` : ''}</span>`; }).join('')}</div>`;
const RING = 2 * Math.PI * 104;
// Zonder eigen poster zet Android een grijs afspeelteken neer zolang de camera nog geen beeld geeft. Dit is één doorzichtig puntje.
const BLANK = 'data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==';
let current = null;
export const training = () => current;

export function startWorkout(cfg, { source = 'camera', file = null, lab = null, root, onDone, onCalib, room = null } = {}) {
  if (current) return current;
  return current = new Session(cfg, source, file, root, onDone, lab, onCalib, room);
}

class Session {
  constructor(cfg, source, file, root, onDone, lab, onCalib, room) {
    Object.assign(this, { room, cfg, source, file, onDone, lab, onCalib, s: set(), id: newId(), stage: 'load', sets: [], cur: 0, active: 0, quiet: [], still: null, lastTick: null, k: 0, rows: [], seenMs: 0, totalMs: 0, alive: true, kg: myKg() });
    this.facing = this.s.facing; this.counter = new RepCounter({ calib: lab ? null : this.s.calib }); this.tape = source === 'camera' && (cfg.measure || this.s.tape) ? new Tape() : null; this.gap = this.s.saver ? 62 : 28; this.easy = !!this.s.saver; const sets = cfg.mode === 'sets', iv = cfg.mode === 'interval'; if (iv) Object.assign(this, { speed: cfg.ppm, b: 0, bAt: 0, beatK: -1, iv: cfg.blocks.map(([z, n]) => [z, n, 0, 0]) });
    const el = this.el = document.createElement('div'); el.className = 'wo'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', L('Training', 'Workout'));
    el.innerHTML = `<video playsinline muted poster="${BLANK}"></video><canvas></canvas><div class="shade"></div><div class="flash"></div><div class="mid" data-mid></div>
      <div class="top"><span class="tmk"><span class="big tm" data-tm>0:00</span><span class="kc" data-kc hidden></span></span><span class="pill" data-set hidden></span><span class="row" style="justify-content:flex-end;gap:8px"><span class="pill" data-tot hidden></span><span class="sig" data-sig data-s="0" role="img" aria-label="${L('Hoe goed ik je zie', 'How well I see you')}"><i></i><i></i><i></i></span></span></div>${room ? `<div class="foe" data-foe><span class="fh"><b data-fn class="cut">${esc(cfg.live.name)}</b><b class="num" data-fc>0</b></span><span class="fb"><i data-ma></i><i data-mb></i></span><span class="fs" data-fs aria-live="polite"></span></div>` : ''}
      <div class="cue" aria-live="polite"><span data-cue></span><div class="body" data-body hidden></div><div class="body" data-setup hidden></div></div><div class="depth"><i></i><em hidden></em>${iv ? '<u></u>' : ''}</div>
      <div class="bot"><div class="last" data-last></div><div class="cntr big" data-n>0</div><p class="c" data-goal style="font-weight:600"></p>${iv ? profile(cfg.blocks) : sets ? '<div data-segs></div>' : '<div class="pb"><i style="width:0"></i></div>'}
      ${iv ? `<div class="ctl iv"><button class="btn" data-a="pause" aria-label="${L('Pauze', 'Pause')}">${icon('pause')}</button><button class="btn" data-a="slower" aria-label="${L('Langzamer', 'Slower')}">${icon('minus')}</button><span class="spd"><b class="num" data-spd></b><span>${L('per minuut', 'per minute')}</span></span><button class="btn" data-a="faster" aria-label="${L('Sneller', 'Faster')}">${icon('plus')}</button><button class="btn" data-a="stop" aria-label="Stop">${icon('square')}</button></div>` : ''}
      <div class="ctl" ${iv || room ? 'hidden' : ''} ${sets ? 'style="grid-template-columns:62px 1fr 1fr"' : ''}><button class="btn" data-a="pause" aria-label="${L('Pauze', 'Pause')}" ${sets ? 'style="padding:0"' : ''}>${icon('pause')}${sets ? '' : `<span>${L('Pauze', 'Pause')}</span>`}</button>${sets ? `<button class="btn" data-a="setdone">${icon('check')}<span>${L('Set klaar', 'Set done')}</span></button>` : ''}<button class="btn" data-a="stop">${icon('square')}<span>${L('Stop', 'Stop')}</span></button></div>${room ? `<div class="ctl" style="grid-template-columns:1fr"><button class="btn" data-a="quit">${icon('square')}<span>${L('Stoppen', 'Leave')}</span></button></div>` : ''}</div>`;
    root.append(el); if (room) this.offRoom = room.on(() => this.foe());
    this.q = (s) => el.querySelector(s); this.video = this.q('video'); this.cv = this.q('canvas'); this.ctx = this.cv.getContext('2d'); this.mid = this.q('[data-mid]');
    el.addEventListener('click', (e) => { const a = e.target.closest('[data-a]')?.dataset.a; if (a) this.on(a); });
    for (const [e, on] of [['loadeddata', true], ['emptied', false]]) this.video.addEventListener(e, () => el.classList.toggle('live', on)); // pas te zien als er echt beeld is
    this.vis = () => { if (document.hidden && this.room && ['go', 'wait', 'count', 'calib'].includes(this.stage)) return this.leave(); if (document.hidden && this.stage === 'calib') return this.close(); if (document.hidden && ['go', 'wait'].includes(this.stage)) this.pause(L('De app was even weg, dus ik heb gepauzeerd en de camera uitgezet.', 'The app was in the background, so I paused and turned the camera off.')); if (document.hidden && this.stage === 'rest') this.camOff(); else if (!document.hidden && this.stage === 'rest' && this.deadCam) this.openCamera().then(() => { this.deadCam = false; }, (e) => this.problem(e)); };
    document.addEventListener('visibilitychange', this.vis);
    unlock(this.s); this.paint(); this.init();
  }

  // ---- Opstarten ----
  async init() {
    this.show(`<div class="prep" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="4" aria-labelledby="prepT">${figure(0.04, { floor: true })}</div><h1 id="prepT" data-l aria-live="polite">${this.source === 'camera' ? L('Camera klaarzetten', 'Getting the camera ready') : L('Klaarzetten', 'Getting ready')}</h1><p class="mute">${this.source === 'demo' ? L('Een nagebootst lichaam. Er wordt niets opgeslagen.', 'A simulated body. Nothing is saved.') : L('Zet je telefoon neer en ga alvast klaarliggen.', 'Put your phone down and get into position.')}</p><button class="btn o" data-a="cancel">${L('Annuleer', 'Cancel')}</button>`); this.mid.classList.add('boot'); this.prepare();
    try {
      if (this.source === 'demo') {
        const m = MOVES[this.lab?.move]; this.sim = new Sim(labSim(this.lab || {})); if (this.lab?.cam === 'slow') this.gap = 90; this.drop = m?.drop || 0; this.cv.style.background = '#050706';
        this.script = makeScript(m ? [{ hold: 1400 }, ...m.parts, { hold: 1000 }] : [{ hold: 1400 }, { n: 3, dur: 1900 }, { n: 1, depth: 0.28, dur: 1700 }, { n: 2, dur: 1900 }, { n: 1, lock: 0.8 }, { n: 3, dur: 1700 }, { hold: 1200 }]); return this.ready();
      }
      const step = (p) => { this.load.to = Math.max(this.load.to, 0.04 + p * 0.9); }, model = this.source === 'camera' ? import('../vision/eye.js').then(async (m) => m.openEye(step, (await kv.get('licht')) === BRAND.version)) : import('../vision/pose.js').then((m) => m.createPose('VIDEO', step));
      model.then(() => { this.load.to = 1; }, () => {});
      if (this.source === 'video') await this.openFile(); else await this.openCamera(); if (!this.alive) return void model.then((m) => m.close(), () => {}); this.load.cam = true;
      const got = await model; if (!this.alive) return got.close(); if (this.source === 'camera') this.eye = got; else this.pose = got; this.counter.big = got.big;
      this.ready();
    } catch (e) { this.problem(e); }
  }
  // Het laadscherm: de figuur drukt zich op terwijl het model binnenkomt, en de vloer onder hem is de voortgang.
  // Is alles binnen en wacht de telefoon nog op jouw toestemming of op de camera, dan doet hij rustig push-ups.
  prepare() {
    this.load = { to: 0.04, p: 0.04, cam: false }; const box = this.mid.querySelector('.prep'), svg = box.querySelector('svg'), title = this.mid.querySelector('[data-l]'), calm = !this.s.motion || matchMedia('(prefers-reduced-motion:reduce)').matches; const since = performance.now(); let last = since, idle = 0, said = '', shown = -1, told = false;
    const go = (now) => {
      if (!this.alive) return; if (this.stage !== 'load' || !box.isConnected) return releaseLit(); const q = this.load, dt = Math.min(0.1, (now - last) / 1000); last = now; q.p = calm ? q.to : Math.min(q.to, q.p + Math.max((q.to - q.p) * dt * 6, dt * 0.05));
      const full = q.p > 0.995; idle = full && !calm ? idle + dt : 0; const p = full ? 0.62 + 0.38 * Math.cos(idle * 3.4) : q.p, key = Math.round(p * 500) + Math.round(q.p * 500) * 1000; if (key !== shown) { shown = key; moveFigure(svg, p, q.p); box.setAttribute('aria-valuenow', Math.round(q.p * 100)); }
      const wait = this.source === 'camera' && full && !q.cam, t = wait ? L('De camera start', 'Starting the camera') : full ? L('Bijna klaar', 'Almost ready') : ''; if (t && t !== said) title.textContent = said = t;
      if (wait && !told && (told = now - since > 2500)) title.nextElementSibling.textContent = L('Vraagt je telefoon om toestemming? Kies dan Toestaan, anders kan ik je push-ups niet tellen.', "Is your phone asking for permission? Choose Allow, otherwise I can't count your push-ups."); requestAnimationFrame(go);
    }; requestAnimationFrame(go);
  }
  async openCamera() {
    if (!navigator.mediaDevices?.getUserMedia) throw Object.assign(new Error('nocam'), { name: 'NotFoundError' });
    // Toestemming geven kan de pagina herladen; dan pakken we de training daarna weer op.
    await kv.set('resume', { cfg: this.cfg, at: Date.now() }); cameraAsk(true);
    const stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: this.facing, width: { ideal: this.s.saver ? 640 : 960 }, height: { ideal: this.s.saver ? 480 : 720 }, frameRate: { ideal: this.s.saver ? 15 : 30 } } });
    await kv.del('resume'); cameraAsk(false);
    if (!this.alive) return stream.getTracks().forEach((t) => t.stop());
    this.stream?.getTracks().forEach((t) => t.stop()); this.stream = stream;
    const tr = stream.getVideoTracks()[0], f = tr.getSettings?.().facingMode; this.mirror = this.s.mirror && f !== 'environment' && this.facing !== 'environment';
    tr.addEventListener('ended', () => { if (this.alive && this.stream === stream) this.pause(L('De camera is gestopt. Tik op doorgaan om hem opnieuw te starten.', 'The camera stopped. Tap resume to restart it.'), true); });
    this.video.srcObject = stream; let late; // geeft de camera helemaal geen beeld, dan blijft play() eindeloos wachten
    try { await Promise.race([this.video.play(), new Promise((_, no) => { late = setTimeout(() => no(Object.assign(new Error('geen beeld'), { name: 'NotReadableError' })), NO_PICTURE); })]); } finally { clearTimeout(late); }
    this.frameAt = performance.now(); if (this.easy) this.relax();
  }
  async openFile() {
    const v = this.video; v.src = URL.createObjectURL(this.file); v.defaultPlaybackRate = v.playbackRate = 0.5; v.loop = false;
    await new Promise((ok, no) => { v.onloadeddata = ok; v.onerror = () => no(Object.assign(new Error('video'), { name: 'VideoError' })); setTimeout(() => no(Object.assign(new Error('video'), { name: 'VideoError' })), 20000); });
    this.hash = `${this.file.size}-${Math.round(v.duration * 100)}`; v.onended = () => !this.stepping && this.alive && this.stage === 'go' && this.stop();
  }
  ready() {
    stayAwake(true);
    this.cv.classList.toggle('mir', !!this.mirror); this.video.classList.toggle('mir', !!this.mirror);
    this.start = Date.now(); this.t0 = performance.now(); this.mid.hidden = true; this.mid.innerHTML = '';
    // Een tijdsuitdaging begint pas als je klaarligt; al het andere telt meteen.
    this.stage = (['timed', 'interval'].includes(this.cfg.mode) || this.cfg.guide) && this.source !== 'video' ? 'wait' : 'go'; if (this.cfg.guide && this.stage === 'wait') speak(L('Ga in de beginhouding liggen. Zodra ik je goed zie, tel ik af.', 'Get into the starting position. Once I see you well, I count down.')); if (this.cfg.calib && this.source === 'camera') this.startCalib();
    this.wh = [this.video.videoWidth, this.video.videoHeight]; this.lastTick = performance.now(); this.paint();
    if (document.hidden) this.vis(); // ging de app tijdens het laden naar de achtergrond, dan meteen pauzeren en de camera uit
    if (!this.alive) return; if (this.source === 'video') return this.runFile(); this.loop();
  }
  // Videobestand: snelle toestellen spelen gewoon af, trage lopen beeld voor beeld door de video. Zo wordt er nooit een push-up overgeslagen.
  async runFile() {
    const v = this.video, ms = []; try { for (let i = 0; i < 4; i++) { const t = performance.now(); this.pose.detectForVideo(v, (this.poseT = Math.max(t, (this.poseT || 0) + 1))); ms.push(performance.now() - t); } } catch (e) { return this.problem(e); }
    this.vMs = Math.max(ms[2], ms[3]); this.stepping = this.vMs > 55; this.mid.hidden = true; if (!this.stepping) { v.play().catch(() => {}); return this.loop(); }
    const step = 1 / 15; let t = 0;
    while (this.alive && this.stage !== 'done' && t < v.duration) {
      if (this.stage === 'pause') { await new Promise((r) => setTimeout(r, 150)); continue; }
      await new Promise((ok) => { let d = false; const f = () => { if (!d) { d = true; v.removeEventListener('seeked', f); ok(); } }; v.addEventListener('seeked', f); setTimeout(f, 2500); v.currentTime = t; });
      if (!this.alive) return; this.lastFrame = 0; try { this.frame(); } catch (e) { return this.problem(e); } t += step; await new Promise((r) => setTimeout(r, 0));
    }
    if (this.alive && this.stage === 'go') this.stop();
  }
  problem(e) {
    if (!this.alive) return; const n = e?.name || '', on = this.t0 != null;
    // Was de training al bezig? Dan onthouden we waar je was, zodat je verder kunt of kunt opslaan wat je al deed.
    if (on && this.stage !== 'pause') { this.was = ['wait', 'count', 'calib', 'calok'].includes(this.stage) ? 'wait' : 'go'; this.offRest = this.stage === 'rest'; }
    const did = on && this.source !== 'demo' ? this.counter.valid : 0; clearTimeout(this.offT); this.stage = 'error'; kv.del('resume').catch(() => {}); cameraAsk(false);
    const cam = ['NotAllowedError', 'SecurityError', 'NotFoundError', 'NotReadableError', 'OverconstrainedError', 'AbortError'].includes(n);
    const h = cam ? (n === 'NotReadableError' ? L('Camera is bezet', 'Camera is busy') : L('Geen toegang tot de camera', 'No camera access')) : n === 'VideoError' ? L('Deze video kan ik niet openen', "I can't open this video") : L('Het AI-model laadt niet', "The AI model won't load");
    const p = cam ? (n === 'NotReadableError' ? L('Sluit andere apps die de camera gebruiken en probeer het opnieuw.', 'Close other apps using the camera and try again.') : n === 'NotFoundError' || n === 'OverconstrainedError' ? L('Ik kan op dit toestel geen camera vinden. Je kunt wel een video laten tellen.', "I can't find a camera on this device. You can have a video counted instead.") : isNative() ? L('Je hebt de camera nog niet toegestaan. Open de instellingen van je telefoon, kies Apps, ' + BRAND.name + ', Machtigingen, Camera en zet hem aan. Kom daarna terug en tik op Opnieuw proberen.', "You haven't allowed the camera yet. Open your phone's settings, choose Apps, " + BRAND.name + ", Permissions, Camera and turn it on. Then come back and tap Try again.") : L('Sta de camera toe in je browser. In de Claude-app werkt de live camera niet: open de pagina dan in Safari of Chrome. Een video van je push-ups laten tellen kan altijd.', "Allow the camera in your browser. Live camera doesn't work inside the Claude app: open the page in Safari or Chrome instead. You can always have a video of your push-ups counted.")) : n === 'VideoError' ? L('Probeer een andere video (mp4 of mov).', 'Try another video (mp4 or mov).') : isNative() ? L('Sluit de app helemaal af en open hem opnieuw. Blijft dit zo, werk dan Android System WebView en Chrome bij in de Play Store.', 'Close the app completely and open it again. If this keeps happening, update Android System WebView and Chrome in the Play Store.') : L('Controleer je internet en probeer het opnieuw.', 'Check your connection and try again.');
    this.show(`${icon(cam ? 'camera-off' : 'triangle-alert', 44)}<h1>${h}</h1><p class="mute">${p}</p>${did ? `<p>${L(`Je hebt er al ${did}. Die ben je niet kwijt.`, `You already have ${did}. They aren't lost.`)}</p>` : ''}${cam && !did ? `<button class="btn p" data-a="usevideo">${icon('video')}${L('Video laten tellen', 'Count from a video')}</button>` : ''}${did && (this.room || this.source === 'video') ? '' : `<button class="btn ${did ? 'p' : ''}" data-a="again">${icon('refresh-cw')}${L('Opnieuw proberen', 'Try again')}</button>`}${did ? `<button class="btn" data-a="stop">${L('Stoppen en opslaan', 'End and save')}</button>` : `<button class="btn o" data-a="cancel">${L('Terug', 'Back')}</button>`}`);
    console.warn(BRAND.name, n, e?.message);
  }
  show(html) { this.mid.hidden = false; this.mid.classList.remove('see', 'boot'); this.mid.innerHTML = html; }

  // ---- Kalibratie: stil liggen, twee push-ups, klaar. Daarna gaat dezelfde camera door met de training. ----
  startCalib() { this.stage = 'calib'; this.calAt = null; this.cal = new Calibrator(); this.calStep = ''; this.el.classList.add('calib'); this.calTick(this.cal.state({ seen: false })); }
  calTick(o) {
    const key = o.step + o.reps + o.shallow; if (key !== this.calStep) {
      this.calStep = key; const n = { find: 0, hold: 1, reps: 2, done: 3 }[o.step], T1 = { find: L('Ga in de hoge plank', 'Get into a high plank'), hold: L('Blijf stil', 'Hold still'), reps: o.reps ? L('Nog één push-up', 'One more push-up') : L('Doe twee rustige push-ups', 'Do two slow push-ups') }[o.step];
      if (o.step === 'done') return this.calDone(o.result);
      this.show(`<div class="steps" style="width:220px">${[0, 1, 2].map((i) => `<i class="${i <= n ? 'on' : ''}"></i>`).join('')}</div><h1>${T1}</h1><p>${o.step === 'reps' && o.shallow && !o.reps ? L('Zak iets dieper, dan weet ik wat jouw diepste punt is.', 'Go a bit lower, so I know your deepest point.') : o.step === 'find' ? L('Armen gestrekt, hele bovenlichaam in beeld', 'Arms straight, whole upper body in view') : o.step === 'hold' ? L('Ik meet hoe recht jouw armen en rug zijn', "I'm measuring how straight your arms and back are") : L('Zo diep als je netjes kunt', 'As deep as you can with good form')}</p><div class="pb" style="width:240px"><i style="width:0"></i></div><button class="btn o" data-a="${this.cfg.mode === 'calib' ? 'cancel' : 'nocalib'}">${this.cfg.mode === 'calib' ? L('Annuleer', 'Cancel') : L('Kalibratie overslaan', 'Skip calibration')}</button>`); this.mid.classList.add('see');
      if (o.step === 'reps') sfx.tick();
    }
    const i = this.mid.querySelector('.pb i'); if (i) i.style.width = o.progress * 100 + '%'; if (o.msg && o.step !== 'done') this.cue(o.msg);
  }
  calDone(res) {
    this.stage = 'calok'; hushCue(this); sfx.win(); buzz([40, 60, 120], 'win'); this.onCalib?.(res); this.counter.calib = { ...(this.s.calib || {}), [res.view]: res }; this.s = { ...this.s, calib: this.counter.calib };
    this.mid.classList.remove('see'); this.show(`<svg class="tick" width="110" height="110" viewBox="0 0 100 100" fill="none" stroke="#39ff6a" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"><circle cx="50" cy="50" r="44"/><path d="M31 52l13 13 26-29"/></svg><h1>${L('Gekalibreerd', 'Calibrated')}</h1><p>${this.cfg.mode === 'calib' ? L('Vanaf nu tel ik op jouw maat.', 'From now on I count to your measure.') : L('Blijf liggen, we gaan zo door.', "Stay there, we'll continue in a moment.")}</p>`); speak(L('Gekalibreerd', 'Calibrated'));
    setTimeout(() => { if (!this.alive || this.stage !== 'calok') return; if (this.cfg.mode === 'calib') return this.close({ calib: res, reps: 0 }); this.afterCalib(); }, 2200);
  }
  afterCalib() { this.el.classList.remove('calib'); this.mid.classList.remove('see'); this.lastCue = null; this.stage = 'count'; this.countdown(); }

  // ---- Beeld voor beeld ----
  // lap: na opnieuw beginnen stopt de vorige lus, zodat er nooit twee naast elkaar lopen.
  loop(lap = this.lap) {
    if (!this.alive || lap !== this.lap) return;
    const next = () => { if (!this.alive) return; if (this.source !== 'demo' && this.video.requestVideoFrameCallback && !this.video.paused) { let once = false; const go = () => { if (!once) { once = true; this.loop(lap); } }; this.video.requestVideoFrameCallback(() => { this.frameAt = performance.now(); go(); }); setTimeout(go, 250); } else requestAnimationFrame(() => this.loop(lap)); };
    try { this.frame(); } catch (e) { this.oops(e); }
    next();
  }
  frame() {
    const now = performance.now(); if (this.stage === 'rest') this.restTick(now); // de klok van je rust loopt door, ook als er even geen beeld is
    if (this.source === 'camera' && this.frameAt && now - this.frameAt > FROZEN && ['go', 'wait', 'calib'].includes(this.stage) && !document.hidden) this.thaw(now);
    if (this.eye?.busy) return;
    // Minder vaak kijken als het kan: in de rust en bij batterij sparen. Zo blijft een lange training koel.
    if (this.lastFrame && now - this.lastFrame < (this.stage === 'rest' || this.stage === 'pause' ? 240 : this.pacing(now))) return; this.lastFrame = now;
    const dt = Math.min(1000, now - this.lastTick); this.lastTick = now;
    let lm = null, world = null, aspect = 0.75, t = now - this.t0;
    if (this.source === 'demo') { if (this.stage === 'go') this.demoT = (this.demoT || 0) + dt; t = this.demoT || 0; ({ lm, world } = this.drop && Math.random() < this.drop ? { lm: null, world: null } : this.sim.frame(sampleScript(this.script, t), t)); if (lm) this.simLm = lm; if (t > this.script.total) return this.stop(); }
    else {
      const v = this.video; if (v.readyState < 2 || !v.videoWidth) return; aspect = v.videoWidth / v.videoHeight;
      // Breed beeld op een staand scherm: alles tonen in plaats van bijsnijden, zodat je ziet of je er helemaal op staat.
      const wide = aspect > (this.el.clientWidth / this.el.clientHeight) * 1.45; if (wide !== this.wide) { this.wide = wide; v.classList.toggle('wide', wide); }
      if (['pause', 'rest', 'done', 'error'].includes(this.stage)) return; // in de rust hoeft er niemand herkend te worden, dat scheelt batterij
      if (this.eye) return this.look(v, now, dt, aspect);
      // Bij een bestand telt de videotijd, anders klopt de demping van het model niet.
      const ts = Math.max(this.source === 'video' ? (this.base ??= (this.poseT || 0) + 100) + v.currentTime * 1000 : now, (this.poseT || 0) + 1), t1 = performance.now(), r = this.pose.detectForVideo(v, ts); this.aiMs = (this.aiMs || 20) * 0.9 + Math.min(200, performance.now() - t1) * 0.1; this.poseT = ts; lm = r.landmarks[0] || null; world = r.worldLandmarks[0] || null;
      if (this.source === 'video') { t = v.currentTime * 1000; if (t <= (this.vt ?? -1)) return;
        // Speelt zo snel als dit toestel kan rekenen, met minstens 14 bekeken beelden per seconde video.
        const ms = performance.now() - (this.vAt || performance.now() - 60); this.vAt = performance.now(); this.vMs = (this.vMs || 60) * 0.8 + Math.min(1500, ms) * 0.2;
        const rate = Math.max(0.1, Math.min(1, 1000 / this.vMs / 14)); if (!this.stepping && Math.abs(rate - v.playbackRate) > 0.04) v.playbackRate = rate;
        this.vStep = Math.max(0, t - (this.vt ?? t)); this.vt = t; }
    }
    this.handle(lm, world, aspect, t, now, dt);
  }
  // Een camerabeeld naar het oog sturen en verder gaan met het antwoord. Ondertussen blijft het scherm vrij.
  look(v, now, dt, aspect) {
    const ts = (this.poseT = Math.max(now, (this.poseT || 0) + 1));
    this.eye.detect(v, ts, this.nightGain(now)).then((r) => {
      if (!this.alive || !r) return; this.found(!!r.lm, now); const late = performance.now() - now; this.aiMs = (this.aiMs || 20) * 0.9 + Math.min(200, r.ms) * 0.1; const m = (this.meet ||= { n: 0, late: 0, ai: 0, gap: 0 }); if (['go', 'wait', 'calib'].includes(this.stage)) { m.n++; m.late += late; m.ai += r.ms; m.gap += dt; }
      // Te traag voor het grote model? Dan stappen we over op het lichte. Dat laadt op de achtergrond, en wisselen gebeurt alleen tussen twee push-ups. De volgende training begint er meteen mee.
      if (this.eye.big && !this.slowEye && this.seenN > 16 && this.aiMs > 70) { this.slowEye = true; kv.set('licht', BRAND.version); this.eye.lighter(() => !['down', 'bottom', 'up'].includes(this.counter.phase)).then((ok) => { if (!ok || !this.alive) return; this.counter.big = false; this.lightAt = (this.seenAt || 0) + 1; /* vanaf het volgende beeld */ this.aiMs = 30; this.seenN = 0; }); }
      if (!this.easy && (this.seenN = (this.seenN || 0) + 1) > 45 && this.aiMs > (this.eye.apart ? 62 : 48)) this.relax(); this.handle(r.lm, r.world, aspect, Math.max(0, now - this.t0), now, dt); this.errs = 0;
    }).catch((e) => this.oops(e));
  }
  oops(e) { if (!this.alive) return; this.errs = (this.errs || 0) + 1; if (this.errs === 1) console.warn('REPUP beeld', e); if (this.errs > 60) { this.stuck = true; this.problem(e); } }
  handle(lm, world, aspect, t, now, dt) {
    if (['pause', 'rest', 'done', 'error', 'load'].includes(this.stage)) return;
    if (this.stage === 'calok') return this.draw(lm, aspect, { plank: true });
    if (this.stage === 'calib') { const q = this.cal.update(lm, world, t, aspect, this.source === 'camera' && !!this.fit && !this.fit.ok); this.draw(lm, aspect, { plank: q.step === 'hold' || q.step === 'reps' }); this.signal(q.pose?.seen ? 3 : 1); this.guide(lm, q.step === 'find', world, aspect, now);
      // Lukt het na een halve minuut niet, dan gaan we gewoon beginnen. Je ligt op de vloer en kunt niet bij de knop.
      if (q.step !== 'find') this.calAt ??= now; if (this.calAt && q.step !== 'done' && now - this.calAt > 32000) { this.cal = null; speak(L('Kalibreren lukt nu niet. We gaan gewoon beginnen.', "Calibration isn't working right now. Let's just begin.")); return this.cfg.mode === 'calib' ? this.show(`${icon('info', 44)}<h1>${L('Kalibreren lukte niet', "Calibration didn't work")}</h1><p class="mute">${L('Blijf twee tellen stil met gestrekte armen en doe dan twee rustige push-ups. Zet je telefoon opzij, 2 meter weg.', 'Hold still for two seconds with straight arms, then do two slow push-ups. Put your phone to the side, 2 metres away.')}</p><button class="btn p" data-a="recal">${icon('refresh-cw')}${L('Opnieuw', 'Try again')}</button><button class="btn o" data-a="cancel">${L('Terug', 'Back')}</button>`) || (this.stage = 'error') : this.afterCalib(); }
      return this.calTick(q); }
    const [cl, cw] = this.tape ? snap(lm, world) : [lm, world], ct = this.seenAt = this.tape ? Math.round(t) : t, o = this.counter.update(cl, cw, ct, aspect); this.aspect = aspect;
    this.draw(this.source === 'demo' ? this.simLm : lm, aspect, o); this.signal(o.trust); this.cue(this.trouble(o, now, lm, world, aspect) || o.cue); this.awayAt = o.pose.seen || o.phase !== 'search' ? null : this.awayAt || now; this.guide(lm, (o.phase === 'search' || this.stage === 'wait') && !this.rows.length, world, aspect, now);
    const d = this.q('.depth'); d.classList.toggle('ok', o.depth >= 0.98); d.firstChild.style.height = o.depth * 100 + '%';
    if (this.stage === 'wait' && this.room) return this.meetUp(o.phase === 'ready' && (this.source !== 'camera' || (this.fit?.distance === 'ok' && this.fit.light)), now);
    if (this.stage === 'wait') { if (o.phase === 'ready' && (this.source !== 'camera' || (this.fit?.distance === 'ok' && this.fit.light))) { this.stage = 'count'; this.countdown(); } else if (this.cfg.guide) this.nearly(o, now); return; }
    if (this.stage === 'count') return;
    const step = this.source === 'video' ? this.vStep : dt; this.tape?.add(ct, cl, cw, o, aspect);
    // Ligt er even niemand, dan loopt je tijd niet door en telt dat ook niet als slecht gezien. Bij een training op de klok loopt de klok natuurlijk wel.
    if (o.pose.seen || o.phase !== 'search') this.hereAt = t; const here = t - (this.hereAt ?? -1e9) < AWAY; if (here) { if (o.pose.seen) this.seenMs += step; this.totalMs += step; }
    this.active = this.room ? now - this.t0 : here || this.iv || this.cfg.mode === 'timed' ? this.active + step : this.active; this.silence(o, t, step);
    if (o.better && this.rows.length) { const q = this.rows.at(-1); if (q[3]) { q[4] = o.better.score; q[5] = o.better.parts; q[7] = o.better.max; this.last(o.better); } }
    if (o.rep) this.rep(o.rep, t);
    if (this.stage !== 'go') return;
    // Stilstand: set sluiten, en later vanzelf pauzeren.
    if (this.iv) { this.ivTick(step); if (this.stage !== 'go') return; }
    if (o.idle > (this.iv ? 14000 : SET_GAP) && this.cur > 0 && this.cfg.mode !== 'sets') this.closeSet();
    if (o.idle > AUTO_PAUSE && this.source === 'camera' && !['timed', 'interval'].includes(this.cfg.mode)) { if (this.counter.valid) this.pause(L('Je bent al even gestopt. Klaar voor vandaag?', "You've stopped for a while. Done for today?")); else if (t - (this.hereAt ?? this.fromAt ?? 0) > GONE) { this.fromAt = t; this.pause(L('Ik zie al even niemand. Tik op doorgaan als je klaar bent om te beginnen.', "I haven't seen anyone for a while. Tap resume when you're ready to start.")); } else this.counter.lastMove = t; }
    if (this.cfg.mode === 'timed') { const left = this.cfg.secs - this.active / 1000; const k = Math.ceil(left); if (this.room && k !== this.lastK) { this.paint(); this.el.classList.toggle('last', k <= 10 && k > 0); if (k === 10) { const d = this.counter.valid - this.room.them; speak(`${L('Nog tien seconden', 'Ten seconds left')}. ${d > 0 ? L(`Je ligt ${d} voor`, `You're ${d} ahead`) : d < 0 ? L(`Je ligt ${-d} achter`, `You're ${-d} behind`) : L('Het is gelijk', "It's a tie")}`); } } if (k !== this.lastK && k <= 3 && k > 0) sfx.tick(); this.lastK = k; if (left <= 0) { sfx.go(); return this.stop(); } }
    const sec = Math.floor(this.active / 1000); if (sec !== this.sec) { this.sec = sec; this.time(); }
  }
  // Begeleide training: zie ik je al een halve minuut maar lukt de beginhouding net niet, dan gaan we gewoon beginnen. Niet in beeld? Dan blijf ik uitleggen wat er mist.
  nearly(o, now) { if (!o.pose.seen) return; this.nearAt ??= now; if (now - this.nearAt > 30000) { this.stage = 'count'; this.countdown(); } }
  // Houdt bij wanneer er langer niets te tellen viel, en waarom. Zo kun je na afloop zien of je uitrustte of dat de app je kwijt was.
  silence(o, t, step) {
    const z = this.still ||= { from: t, w: {} }; if (o.rep) { const a = t - o.rep.dur; if (a - z.from >= SILENT && this.quiet.length < 24) { const why = Object.entries(z.w).sort((x, y) => y[1] - x[1])[0]?.[0] || 'still'; this.quiet.push([Math.round(z.from / 100), Math.round((a - z.from) / 100), Math.max(0, WHY.indexOf(why))]); } this.still = { from: t, w: {} }; return; }
    if (!['down', 'bottom', 'up'].includes(o.phase)) { const k = o.phase === 'ready' ? 'still' : o.why || 'arms'; z.w[k] = (z.w[k] || 0) + step; }
  }
  // Rekent niet vaker dan nodig. Traag toestel: iets meer rust ertussen, zodat hij niet heet wordt. Niemand in beeld: rustig aan tot er weer iemand ligt.
  // Nooit onder 11 beelden per seconde zolang je bezig bent, want dan kan een snelle push-up gemist worden.
  pacing(now) { if (this.source !== 'camera') return this.gap; if (this.awayAt && now - this.awayAt > 6000) return 160; return Math.max(this.gap, Math.min(88, (this.aiMs || 0) * (this.eye?.apart ? 1.25 : 1.6))); }
  // Een toestel dat het herkennen net bijhoudt: een kleiner camerabeeld en een lichtere tekening geven hem lucht. Aan het tellen verandert niets, want het model kijkt altijd op 256 bij 256.
  relax() { this.easy = true; this.el.classList.add('easy'); this.stream?.getVideoTracks()[0]?.applyConstraints?.({ width: { ideal: 640 }, height: { ideal: 480 }, frameRate: { ideal: 24 } }).catch(() => {}); }
  // Laat vóór je begint zien welke lichaamsdelen de camera ziet, zodat je je telefoon goed kunt zetten.
  guide(lm, on, world = null, aspect = 1, now = 0) {
    const n = this.q('[data-body]'), st = this.q('[data-setup]'); if (!on || this.source === 'video') { if (!n.hidden) n.hidden = st.hidden = true; return; }
    if (this.source === 'camera') this.measureLight(now); const c = this.fit = checkSetup(lm, world, aspect, this.lum ?? 255), k2 = [c.distance, c.light, c.room, !!this.dim].join(); if (k2 !== this.fitKey || st.hidden) { this.fitKey = k2; st.hidden = false; st.innerHTML = [['maximize-2', c.distance === 'near' ? L('Verder weg', 'Further away') : c.distance === 'far' ? L('Dichterbij', 'Closer') : L('Afstand', 'Distance'), c.distance && c.distance === 'ok', c.distance === null], [this.dim && c.light ? 'moon' : 'sun', c.light ? (this.dim ? L('Donkerstand', 'Night mode') : L('Licht', 'Light')) : L('Te donker', 'Too dark'), c.light, false], ['move-horizontal', c.room === false ? L('Meer ruimte', 'More room') : L('Ruimte', 'Room'), c.room, c.room === null]].map(([i, t, ok, wait]) => `<span class="${ok ? 'ok' : wait ? '' : 'no'}">${icon(ok ? 'check' : i, 17)}${t}</span>`).join(''); }
    const ok = BODY.map(([, , ids]) => { const v = ids.map((i) => { const p = lm?.[i]; if (!p) return 0; const a = Array.isArray(p), x = a ? p[0] : p.x, y = a ? p[1] : p.y, s = a ? p[3] : p.visibility ?? 1; return x > 0.01 && x < 0.99 && y > 0.01 && y < 0.99 ? s : 0; }); return ids.length === 6 ? Math.max(Math.min(v[0], v[1], v[2]), Math.min(v[3], v[4], v[5])) > 0.45 : Math.max(...v) > 0.45; });
    const key = ok.map(Number).join(''); if (key !== this.guideKey || n.hidden) { this.guideKey = key; n.hidden = false; n.innerHTML = BODY.map(([ic, t, , must], i) => `<span class="${ok[i] ? 'ok' : must ? 'no' : ''}">${icon(ok[i] ? 'check' : ic, 17)}${t()}</span>`).join(''); }
  }
  signal(n) { if (n !== this.sigS) { this.sigS = n; this.q('[data-sig]').dataset.s = n; } }
  // Ligt het aan het licht of aan een traag toestel? Dan zeggen we dat, in plaats van push-ups te missen zonder uitleg.
  // Gemiddelde helderheid van het camerabeeld, hooguit elke twee seconden gemeten.
  measureLight(now) { if (now - (this.litAt || -1e9) < 2000) return; this.litAt = now; try { const c = this.lumCv ||= Object.assign(document.createElement('canvas'), { width: 16, height: 12 }), x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(this.video, 0, 0, 16, 12); const d = x.getImageData(0, 0, 16, 12).data; let q = 0; for (let i = 0; i < d.length; i += 4) q += d[i] * 0.3 + d[i + 1] * 0.59 + d[i + 2] * 0.11; this.lum = q / (d.length / 4); } catch { this.lum = 255; } }
  // In de donkerstand is het beeld op je scherm ook lichter, zodat je ziet hoe je ligt.
  bright(gain) { const k = gain ? Math.min(2.6, 1 + (gain - 1) * 0.45).toFixed(1) : ''; if (k === this.brt) return; this.brt = k; this.video.style.filter = k ? `brightness(${k})` : ''; }
  // Hoeveel lichter moet het model kijken? In een donkere kamer altijd. Ziet hij een tel niemand terwijl er genoeg licht lijkt, dan kan het raam achter je te fel zijn: dan proberen we om en om een lichter beeld, en houden we wat werkt.
  nightGain(now) {
    this.measureLight(now); const dark = this.dim = gainOf(this.lum ?? 255, this.dim); this.bright(dark); if (dark) return (this.gain = dark);
    if (this.held) return (this.gain = this.held); if (this.noneAt && now - this.noneAt > 900) return (this.gain = [0, 2, 0, 3.5][(this.tryN = (this.tryN || 0) + 1) % 4]); return (this.gain = 0);
  }
  found(yes, now) { if (yes) { if (this.noneAt && this.gain && !this.dim) this.held = this.gain; this.noneAt = 0; } else { this.noneAt ||= now; if (now - this.noneAt > 1500) this.held = 0; } }
  trouble(o, now, lm, world, aspect) {
    if (this.source !== 'camera') return null;
    if (o.trust > 1) this.darkAt = null; else if (this.lum < DARK) { this.darkAt ??= now; if (now - this.darkAt > 1500 && !(now - this.repAt < 6000)) return 'light'; } // telt hij net nog, dan is het licht het probleem niet
    // Slecht te volgen terwijl er wel iemand is: valt er iets buiten beeld, dan zeggen we dat, want daar kun je wat aan doen.
    if (o.trust === 1 && lm && this.stage === 'go') { const c = checkSetup(lm, world, aspect); if (c.room === false) { this.edgeAt ??= now; if (now - this.edgeAt > 1200) return 'frame'; } else this.edgeAt = null; } else this.edgeAt = null;
    if (o.slow && !o.rep) { this.slowAt ??= now; if (now - this.slowAt > 4000 && (now - this.slowAt) % 14000 < 3000) return 'slowcam'; } else if (!o.slow) this.slowAt = null;
    return null;
  }
  // ---- Live duel ----
  // Lig je klaar, dan weet je vriend dat. Even wiebelen mag: pas na anderhalve tel zonder goede houding trekken we het in.
  meetUp(ok, now) { if (ok) this.okAt = now; const up = !this.asking && !!this.okAt && now - this.okAt < 1500; this.room.hold(up); if (up !== this.up) { this.up = up; if (up) { sfx.tick(); speak(L('Je ligt goed. Blijf zo liggen.', "You're in position. Stay there.")); } this.foe(); } }
  // De stand van je vriend, en wat hij aan het doen is. Bij een startmoment van de server begint het aftellen.
  foe() {
    if (!this.alive) return; const r = this.room, nm = this.cfg.live.name, q = this.q('[data-foe]'), me = this.counter.valid, top = Math.max(10, me, r.them) * 1.15; this.q('[data-fc]').textContent = r.them; this.q('[data-ma]').style.width = `${(me / top) * 100}%`; this.q('[data-mb]').style.width = `${(r.them / top) * 100}%`; q.dataset.lead = me > r.them ? 'me' : me < r.them ? 'them' : ''; if (this.stage === 'go') this.race(me, r.them, nm, q);
    const go = this.stage === 'go'; this.q('[data-fs]').textContent = r.lost() ? L('Je verbinding hapert', 'Your connection is unstable') : go ? (r.done ? L(`${nm} is gestopt`, `${nm} stopped`) : this.moment || '') : r.reply === 'no' ? '' : r.ready ? (this.up ? L('Jullie liggen klaar', "You're both ready") : L(`${nm} ligt klaar en wacht op jou`, `${nm} is ready and waiting for you`)) : this.up ? L(`Je ligt goed. Wachten op ${nm}`, `You're in position. Waiting for ${nm}`) : L('Ga in de beginhouding liggen', 'Get into the starting position');
    if ((r.reply === 'no' || r.gone) && !r.start && !['done', 'error'].includes(this.stage)) { this.stage = 'error'; this.camOff(); return this.show(`${icon('radio', 44)}<h1>${L(`${esc(nm)} doet niet meer mee`, `${esc(nm)} has left`)}</h1><p class="mute">${L('Het duel gaat niet door. Er is niets opgeslagen.', 'The duel is off. Nothing was saved.')}</p><button class="btn p" data-a="cancel">${L('Terug', 'Back')}</button>`); }
    if (r.start && ['wait', 'load', 'calib', 'calok'].includes(this.stage)) { if (this.stage !== 'wait') return this.leave(); if (this.asking) return; this.stage = 'count'; this.liveCount(); }
  }
  // Het verloop van het duel, en de momenten die ertoe doen: iemand neemt de leiding over. Hooguit één melding per paar tellen, anders is het gepraat.
  race(me, them, nm, q) {
    const t = Math.max(0, performance.now() - this.t0) / 1000, l = this.track ||= [[0, 0, 0]], z = l.at(-1); if (z[1] !== me || z[2] !== them) l.push([Math.min(t, this.cfg.secs), me, them]);
    const lead = me > them ? 'me' : me < them ? 'them' : ''; if (!lead || lead === this.ahead) return; const first = !this.ahead; this.ahead = lead; if (first) return; this.turns = (this.turns || 0) + 1; if (t - (this.saidAt ?? -9) < 4) return; this.saidAt = t;
    q.classList.remove('turn'); void q.offsetWidth; q.classList.add('turn'); this.moment = lead === 'me' ? L('Je neemt de leiding!', 'You take the lead!') : L(`${nm} gaat je voorbij`, `${nm} takes the lead`); clearTimeout(this.momT); this.momT = setTimeout(() => { this.moment = ''; if (this.alive) this.foe(); }, 2600);
    if (lead === 'me') { sfx.up(); buzz([30, 50, 90], 'win'); } else { sfx.down(); buzz(70, 'rep'); } speak(lead === 'me' ? L('Je ligt voor', "You're ahead") : L(`${nm} ligt voor`, `${nm} is ahead`));
  }
  // Aftellen op de klok van de server, zodat jullie op dezelfde tel beginnen.
  liveCount() {
    let shown = 9; const tick = () => { if (!this.alive || this.stage !== 'count') return; const left = this.room.left(), n = Math.ceil(left);
      if (left <= 0) { this.mid.hidden = true; sfx.go(); speak(L('Start!', 'Go!')); this.counter.reset(); if (this.tape) this.tape = new Tape(); this.still = null; this.stage = 'go'; this.start = Math.round(this.room.start - this.room.off); this.t0 = performance.now() + left * 1000; this.lastTick = performance.now(); this.endT = setTimeout(() => this.alive && this.stage === 'go' && (sfx.go(), this.stop()), Math.max(0, this.cfg.secs * 1000 + left * 1000)); return this.foe(); }
      if (n !== shown) { shown = n; this.show(n > 3 ? `<h1>${L('Daar gaan we', 'Here we go')}</h1><p>${L('Blijf klaarliggen', 'Hold your position')}</p>` : `<div class="big n">${n}</div><p>${L('Blijf klaarliggen', 'Hold your position')}</p>`); if (n <= 3) { sfx.tick(); speak(n); } } setTimeout(tick, Math.min(60, Math.max(8, (left - Math.floor(left - 0.001)) * 1000))); }; tick();
  }
  // Weggaan, of de app verdwijnt naar de achtergrond. Was het al begonnen, dan telt wat je tot nu toe hebt.
  leave() { if (this.stage === 'go') return this.stop(); return this.close(); }
  quitAsk() { this.asking = true; if (this.stage === 'wait') this.meetUp(false, performance.now()); this.show(`<h1>${L('Stoppen met het duel?', 'Leave the duel?')}</h1><p class="mute">${this.stage === 'go' ? L('De tijd loopt door. Wat je tot nu toe deed blijft staan.', 'The clock keeps running. What you did so far still counts.') : L('Dan gaat het duel niet door.', 'Then the duel is off.')}</p><button class="btn p" data-a="stay">${L('Doorgaan', 'Keep going')}</button><button class="btn" data-a="leave">${L('Stoppen', 'Leave')}</button>`); }

  // ---- Interval: het blok loopt door als een loopband, of je nu meedoet of niet. ----
  ivTick(step) {
    const [z, s] = this.cfg.blocks[this.b], pace = paceOf(z, this.speed), t = this.active - this.bAt, left = s - t / 1000, k = Math.ceil(left); this.iv[this.b][2] += (pace * step) / 60000;
    // Het ritme: laag is zakken, hoog is opdrukken. Het streepje naast je beeld beweegt mee.
    const half = 30000 / pace, h = Math.floor(t / half); if (h !== this.beatK) { this.beatK = h; if (this.s.beat !== false && left > 0.4) (h % 2 ? sfx.up : sfx.down)(); }
    this.q('.depth u').style.top = (50 - 50 * Math.cos((t / half) * Math.PI)).toFixed(1) + '%'; this.bars()[this.b].firstChild.style.width = Math.min(100, (t / s / 10)).toFixed(1) + '%';
    if (k !== this.lastK && k <= 3 && k > 0) sfx.tick(); this.lastK = k; if (left <= 0) this.nextBlock();
  }
  bars() { return (this.barEls ||= [...this.el.querySelectorAll('.prof i')]); }
  nextBlock() {
    this.bars()[this.b].firstChild.style.width = '100%'; this.b++; this.beatK = -1; const q = this.cfg.blocks[this.b]; if (!q) return this.stop(true);
    if (q[0]) return this.goBlock(); if (this.cur) this.closeSet();
    this.stage = 'rest'; this.restEnd = performance.now() + q[1] * 1000; this.restK = null; sfx.rest(); speak(L(`Rust. ${q[1]} seconden.`, `Rest. ${q[1]} seconds.`)); hushCue(this); this.paint(); this.restTick(performance.now());
  }
  goBlock() { const [z] = this.cfg.blocks[this.b]; this.bAt = this.active; this.beatK = -1; sfx.go(); buzz(60, 'rep'); speak(L(`${ZONES[z].name[0]}. ${paceOf(z, this.speed)} per minuut.`, `${ZONES[z].name[1]}. ${paceOf(z, this.speed)} per minute.`)); this.paint(); }
  setSpeed(d) { this.speed = Math.max(SPEED.min, Math.min(SPEED.max, this.speed + d)); this.bAt = Math.max(this.bAt, 0); this.beatK = -1; buzz(20, 'rep'); this.paint(); }
  countdown() {
    let n = 3; const go = () => { if (!this.alive || this.stage !== 'count') return; if (n > 0) { this.show(`<div class="big n">${n}</div><p>${L('Blijf klaarliggen', 'Hold your position')}</p>`); sfx.tick(); speak(n); n--; setTimeout(go, 1000); } else { this.mid.hidden = true; sfx.go(); speak(L('Start!', 'Go!')); this.counter.reset(); if (this.tape) this.tape = new Tape(); this.still = null; this.stage = 'go'; this.start = Date.now(); this.t0 = performance.now(); this.lastTick = this.t0; if (this.cfg.guide) this.paint(); if (document.hidden) this.vis(); } }; go();
  }
  rep(r, t) {
    // Nog aan het klaarleggen: geen geluid en geen kruis, want er ging niets fout. Hij staat wel in de training, zodat na te gaan is wat er gebeurde.
    if (r.reason === 'start') return void this.rows.push([Math.round(t / 100), Math.round(r.dur / 10), r.min, 0, 0, r.parts, REASONS.indexOf('start'), 0]);
    this.rows.push([Math.round(t / 100), Math.round(r.dur / 10), r.min, r.ok ? 1 : 0, r.score, r.parts, ...(r.ok ? [Math.min(99, Math.round(r.conf * 100)), r.max] : [Math.max(0, REASONS.indexOf(r.reason)), r.how | 0, ...(r.reason === 'body' && r.why ? [r.why] : [])])]); // bij 'lichaam' ook de gemeten verhoudingen, om na te kunnen gaan of dat terecht was
    const n = this.q('[data-n]');
    if (r.ok) {
      this.cur++; this.repAt = performance.now(); if (this.room) { this.room.count(this.counter.valid); this.foe(); } if (this.iv && this.stage === 'go') this.iv[this.b][3]++; sfx.rep(); buzz(35, 'rep'); speak(this.cfg.mode === 'sets' || this.sets.length ? this.cur : this.counter.valid);
      n.classList.remove('hit', 'miss'); void n.offsetWidth; n.classList.add('hit'); const f = this.q('.flash'); f.classList.remove('on'); void f.offsetWidth; f.classList.add('on');
    } else { sfx.miss(); buzz([25, 60, 25], 'miss'); n.classList.remove('hit', 'miss'); void n.offsetWidth; n.classList.add('miss'); }
    this.last(r); this.paint();
    // Elke push-up staat meteen veilig. Bij heel lange trainingen iets minder vaak, dat scheelt schrijfwerk.
    const at = performance.now(); if (this.source !== 'demo' && (this.rows.length < 120 || at - (this.savedAt || 0) > 5000)) { this.savedAt = at; saveLive(this.record()); }
    if (!r.ok) return;
    const c = this.cfg, total = this.counter.valid;
    // Je record op rij breken is een moment, in welke training je ook bezig bent. Eén keer per training, en niet bij je allereerste push-ups.
    if (this.source !== 'demo' && !c.test && !this.broke && this.cur === (this.pr ??= store.S.bestSet) + 1 && this.pr >= (c.mode === 'record' ? 1 : 5)) { this.broke = true; speak(L('Nieuw persoonlijk record!', 'New personal record!')); sfx.record(); buzz([40, 60, 120], 'win'); const b = document.createElement('div'); b.className = 'brk'; b.innerHTML = `${icon('trophy', 26)}<b>${L('Nieuw record', 'New record')}</b>`; this.el.append(b); setTimeout(() => b.remove(), 2600); }
    if ((c.mode === 'target' || c.mode === 'challenge') && c.target && total >= c.target) return this.stop();
    if (c.mode === 'sets' && this.cur >= c.list[this.k]) this.nextSet();
  }
  nextSet() { const c = this.cfg; if (this.cur < c.list[this.k]) this.missed = true; this.closeSet(); if (this.k >= c.list.length) return this.stop(!this.missed); this.rest(); }
  // Vlak boven de teller: telde hij, met welke score, of waarom niet en hoeveel het scheelde. Op de dieptemeter blijft even staan hoe ver je kwam.
  last(r) {
    const n = this.q('[data-last]'), m = this.q('.depth em'), how = r.ok ? '' : REASON_HOW[r.reason]?.(r.how) || '';
    n.innerHTML = r.ok ? `<span class="yes">${icon('check', 22)}<b class="num">${r.score}</b><small>score</small></span>` : `<span class="why">${icon(REASON_ICON[r.reason] || 'circle-alert', 24)}<span><b>${REASON_TEXT[r.reason]?.() || ''}</b>${how ? `<small>${how}</small>` : ''}</span></span>`;
    m.hidden = r.ok || r.reason !== 'depth'; if (!m.hidden) m.style.top = r.how + '%';
  }
  closeSet() { if (this.cur) this.sets.push(this.cur); this.cur = 0; this.k++; this.paint(); }
  rest() {
    const c = this.cfg, s = c.rests ? c.rests[this.k - 1] ?? 60 : c.rest; if (!s) { sfx.end(); return this.endRest(); }
    this.stage = 'rest'; this.restEnd = performance.now() + s * 1000; sfx.end(); speak(L(`Set klaar. ${s} seconden rust.`, `Set done. Rest ${s} seconds.`)); this.restK = null; hushCue(this); this.restTick(performance.now());
  }
  // Het rustscherm wordt één keer opgebouwd en telt daarna alleen af. Zo raakt een tik op een knop nooit kwijt.
  restTick(now) {
    const left = Math.ceil((this.restEnd - now) / 1000); if (left === this.restK) return; const first = this.restK == null; this.restK = left; if (left <= 0) return this.endRest();
    if (first) { this.restLen = left; this.restView(left); } if (left <= 3) sfx.tick(); else if (left === 10 && this.restLen >= 30) speak(L('Nog tien seconden', 'Ten seconds left'));
    const n = this.mid.querySelector('[data-left]'), c = this.mid.querySelector('[data-ring]'); if (n) n.textContent = left < 100 ? left : clock(left); if (c) c.style.strokeDashoffset = (RING * (1 - Math.max(0, left - 1) / this.restLen)).toFixed(1);
    if (this.iv) this.bars()[this.b].firstChild.style.width = Math.min(100, (1 - left / this.restLen) * 100) + '%';
  }
  restView() {
    const c = this.cfg, n = this.iv && c.blocks[this.b + 1], Z = n && ZONES[n[0]], did = this.sets.at(-1);
    this.show(`<div class="count"><svg viewBox="0 0 224 224" aria-hidden="true"><circle cx="112" cy="112" r="104"/><circle class="on" data-ring cx="112" cy="112" r="104" stroke-dasharray="${RING.toFixed(1)}" stroke-dashoffset="0"/></svg><div><b class="big num" data-left role="timer"></b><span>${L('Rust', 'Rest')}</span></div></div>
      ${n ? `<h2>${L('Straks', 'Next')}: <span style="color:${Z.color}">${T(Z.name)}</span></h2><p>${n[1]} s ${L('op', 'at')} ${paceOf(n[0], this.speed)} ${L('per minuut', 'per minute')}</p>${profile(c.blocks, 'mid-p')}` : `<h2>${L('Volgende', 'Next')}: ${c.list[this.k]} push-ups</h2><p>Set ${this.k + 1} ${L('van', 'of')} ${c.list.length}${did ? `. ${L(`Net deed je er ${did}`, `You just did ${did}`)}` : ''}</p>${segs(c.list, this.sets, this.k, 0, true)}`}
      <div class="rbtn"><button class="btn" data-a="less" aria-label="${L('15 seconden korter', '15 seconds less')}">-15 s</button><button class="btn p" data-a="skip">${icon('skip-forward')}${L('Overslaan', 'Skip rest')}</button><button class="btn" data-a="more" aria-label="${L('15 seconden langer', '15 seconds more')}">+15 s</button></div><button class="btn o" data-a="stop">${L('Training stoppen', 'End workout')}</button>`);
    if (n) this.mark(this.mid);
  }
  // Welk blok is klaar en welk is bezig, in het profiel onderin en in dat van het rustscherm.
  mark(root) { root.querySelectorAll('.prof i').forEach((n, i) => { n.className = i < this.b ? 'done' : i === this.b ? 'on' : ''; }); }
  endRest() { this.mid.hidden = true; this.stage = 'go'; if (this.iv) { this.b++; this.bAt = this.active; } if (this.deadCam) return this.pause(L('Je rust is klaar. Tik op doorgaan voor de volgende set.', 'Your rest is over. Tap resume for the next set.')); this.lastTick = performance.now(); this.again(); if (this.iv) return this.goBlock(); sfx.go(); speak(L(`Set ${this.k + 1}. Start!`, `Set ${this.k + 1}. Go!`)); this.paint(); }

  // Na een pauze eerst weer netjes de beginhouding zoeken.
  again() { this.still = null; this.counter.restart(this.source === 'demo' ? this.demoT || 0 : this.source === 'video' ? this.vt || 0 : performance.now() - this.t0); }

  // ---- Bediening ----
  on(a) {
    if (a === 'cancel') return this.close(); if (a === 'quit') return this.quitAsk(); if (a === 'stay') { this.asking = false; this.mid.hidden = true; return this.foe(); } if (a === 'leave') return this.leave();
    if (a === 'again') return this.retry();
    if (a === 'usevideo') { const f = this.pickVideo; this.close(); return f?.(); }
    if (a === 'pause') return this.stage === 'go' || this.stage === 'wait' ? this.pause() : null;
    if (a === 'resume') return this.resume();
    if (a === 'skip') return this.endRest();
    if (a === 'more' || a === 'less') { if (this.stage !== 'rest') return; const d = a === 'more' ? 15000 : -Math.min(15000, Math.max(0, this.restEnd - performance.now() - 1000)); this.restEnd += d; this.restLen = Math.max(this.restLen + d / 1000, Math.ceil((this.restEnd - performance.now()) / 1000)); return this.restTick(performance.now()); }
    if (a === 'slower') return this.setSpeed(-1); if (a === 'faster') return this.setSpeed(1);
    if (a === 'setdone') return this.stage === 'go' && this.cur ? this.nextSet() : null;
    if (a === 'recal') { this.calAt = null; return this.startCalib(); }
    if (a === 'nocalib') { this.cal = null; return this.afterCalib(); }
    if (a === 'flip') return this.flip();
    if (a === 'stop') return this.counter.valid || this.counter.partial ? this.stop() : this.close();
  }
  // Er komen geen nieuwe beelden meer, bijvoorbeeld omdat een andere app de camera pakte. Je ligt op de vloer, dus we starten hem eerst zelf opnieuw. Helpt dat niet, dan zeggen we het.
  async thaw(now) {
    if (this.thawing) return; const again = this.thawAt && now - this.thawAt < 20000; this.thawing = true; this.thawAt = now;
    try {
      if (again) { this.thawAt = null; if (this.room || this.stage === 'calib') return this.problem(Object.assign(new Error('frozen'), { name: 'NotReadableError' })); speak(L('Het camerabeeld staat stil. Je training is gepauzeerd.', 'The camera picture is frozen. Your workout is paused.')); return this.pause(L('Het camerabeeld staat stil. Sluit andere apps die de camera gebruiken en tik op doorgaan.', 'The camera picture is frozen. Close other apps that use the camera and tap resume.'), true); }
      speak(L('Het beeld staat stil. Ik start de camera opnieuw.', 'The picture is frozen. Restarting the camera.')); await this.openCamera(); this.counter.restart(Math.max(0, performance.now() - (this.t0 ?? performance.now())));
    } catch (e) { this.problem(e); } finally { this.thawing = false; }
  }
  // Opnieuw proberen na een fout. Was je nog niet begonnen, dan start alles van voren af aan. Anders gaat dezelfde training verder, met een vers model als dat vastliep.
  async retry() {
    const stuck = this.stuck; this.stuck = false; this.errs = 0; if (this.t0 == null || this.source !== 'camera') { this.drop0(); if (this.t0 != null) Object.assign(this, { t0: null, rows: [], sets: [], cur: 0, k: 0, active: 0, vt: undefined, base: undefined, still: null, lap: (this.lap || 0) + 1, counter: new RepCounter({ calib: this.lab ? null : this.s.calib }) }); this.stage = 'load'; return this.init(); }
    this.stage = 'pause'; this.deadCam = true; this.mid.querySelectorAll('button').forEach((b) => { b.disabled = true; });
    if (stuck) { try { this.drop0(); const eye = await (await import('../vision/eye.js')).openEye(() => {}, true); if (!this.alive) return eye.close(); this.eye = eye; this.counter.big = eye.big; } catch (e) { return this.problem(e); } }
    if (this.offRest) { this.offRest = false; if (this.iv && this.cfg.blocks[this.b + 1]) { this.b++; this.bAt = this.active; this.beatK = -1; } } await this.resume(); if (this.alive && this.stage !== 'error') this.paint();
  }
  drop0() { try { this.pose?.close(); this.eye?.close(); } catch { /* */ } this.pose = this.eye = null; }
  // Camera echt uit: het lampje gaat uit en de batterij wordt gespaard. Doorgaan zet hem weer aan.
  camOff() { if (this.source !== 'camera' || !this.stream) return; this.stream.getTracks().forEach((t) => t.stop()); this.deadCam = true; }
  pause(msg = '', dead = false) {
    if (this.room) return dead || this.stage === 'load' ? this.leave() : ['go', 'wait'].includes(this.stage) ? this.quitAsk() : null; // samen spelen kent geen pauze
    if (!['go', 'wait'].includes(this.stage)) return; clearTimeout(this.offT); this.offT = setTimeout(() => this.stage === 'pause' && this.camOff(), document.hidden ? 0 : 45000); this.was = this.stage; this.stage = 'pause'; this.deadCam = dead; this.wasPaused = true; hush(); if (this.source === 'video') this.video.pause();
    const n = this.counter.valid;
    this.show(`<h1>${L('Gepauzeerd', 'Paused')}</h1><p class="mute">${esc(msg || L('Neem even adem. Je push-ups blijven bewaard.', 'Catch your breath. Your push-ups are safe.'))}</p><div class="pz"><span><b class="num">${n}</b>push-ups</span><span><b class="num">${clock(this.active / 1000)}</b>${L('bezig', 'active')}</span>${this.kg ? `<span><b class="num">${num(this.kcal(), this.kcal() < 10 ? 1 : 0)}</b>kcal</span>` : ''}${this.sets.length || this.cfg.mode === 'sets' ? `<span><b class="num">${this.sets.length + (this.cur ? 1 : 0)}</b>${this.sets.length + (this.cur ? 1 : 0) === 1 ? 'set' : 'sets'}</span>` : ''}</div><button class="btn p" data-a="resume">${icon('play')}${L('Doorgaan', 'Resume')}</button><button class="btn" data-a="stop">${n ? L('Stoppen en opslaan', 'End and save') : L('Stoppen', 'End')}</button>${this.source === 'camera' ? `<button class="btn o" data-a="flip">${icon('switch-camera')}${L('Andere camera', 'Switch camera')}</button>` : ''}`);
  }
  async resume() {
    if (this.stage !== 'pause') return; clearTimeout(this.offT);
    if (this.deadCam || (this.source === 'camera' && this.stream?.getVideoTracks()[0]?.readyState !== 'live')) { try { await this.openCamera(); } catch (e) { return this.problem(e); } }
    if (this.source === 'camera' && this.video.paused) await this.video.play().catch(() => {}); if (this.source === 'video' && !this.stepping) this.video.play().catch(() => {});
    this.mid.hidden = true; this.stage = this.was === 'wait' ? 'wait' : 'go'; this.lastTick = performance.now(); if (this.frameAt) this.frameAt = this.lastTick; this.again(); this.deadCam = false;
  }
  async flip() { this.facing = this.facing === 'user' ? 'environment' : 'user'; try { await this.openCamera(); this.cv.classList.toggle('mir', !!this.mirror); this.video.classList.toggle('mir', !!this.mirror); this.resume(); } catch (e) { this.problem(e); } }
  record(done = false) {
    const c = this.counter, sets = [...this.sets, ...(this.cur ? [this.cur] : [])], end = Date.now(), cfg = this.cfg;
    return { id: this.id, v: 2, start: this.start, end, day: dayKey(this.start), hour: new Date(this.start).getHours(), mode: cfg.mode, cfg: { ...(cfg.secs && { secs: cfg.secs }), ...(cfg.target && { target: cfg.target }), ...(cfg.list && { list: cfg.list, rest: cfg.rest }), ...(cfg.rests && { rests: cfg.rests }), ...(cfg.tpl && { tpl: cfg.tpl, name: cfg.name }), ...(cfg.test && { test: 1 }), ...(cfg.plan && { plan: cfg.plan }), ...(cfg.duel && { duel: cfg.duel }), ...(cfg.live && { live: 1 }), ...(this.iv && { prog: cfg.prog, ppm: this.speed, iv: this.iv.map(([z, n, t, d]) => [z, n, Math.round(t * 10) / 10, d]) }) }, reps: c.valid, partial: c.partial, sets, best: Math.max(0, ...sets), secs: Math.round(this.active / 1000), r: this.rows.slice(), src: this.source === 'video' ? 'video' : 'camera', lvl: 'normal', seen: this.totalMs ? +(this.seenMs / this.totalMs).toFixed(2) : 1, ...(this.quiet.length && { q: this.quiet.slice() }), done, ...(this.wasPaused && { paused: 1 }), ...(this.hash && { vh: this.hash }) };
  }
  async stop(full = false) {
    if (this.stage === 'done') return; this.stage = 'done'; clearTimeout(this.endT); if (this.room) { this.room.count(this.counter.valid); this.room.finish(); } sfx.end();
    const w = this.record(full || this.cfg.mode !== 'sets'); let res = null;
    let saved = true; if (this.source !== 'demo' && w.reps) { res = addWorkout(w); saved = await res.saved; }
    if (this.source !== 'demo' && saved) await clearLive(); // lukt bewaren niet, dan blijft de noodkopie staan
    this.close(w, res);
  }
  close(w, res) {
    this.offRoom?.(); clearTimeout(this.endT); if (this.room && !w) { const r = this.room; r.finish().finally(() => r.close()); }
    this.alive = false; current = null; hush(); clearTimeout(this.offT); document.removeEventListener('visibilitychange', this.vis);
    this.stream?.getTracks().forEach((t) => t.stop()); this.video.pause(); this.video.onerror = this.video.onended = null; if (this.file) { const u = this.video.src; this.video.removeAttribute('src'); this.video.load(); URL.revokeObjectURL(u); } this.video.srcObject = null;
    if (this.eye && this.meet?.n > 20 && this.meet.gap > 5000) kv.set('oog', { fps: Math.round((this.meet.n / this.meet.gap) * 1e4) / 10, late: Math.round(this.meet.late / this.meet.n), ai: Math.round(this.meet.ai / this.meet.n), apart: this.eye.apart, big: this.eye.big, at: Date.now() });
    try { this.pose?.close(); this.eye?.close(); } catch { /* */ } stayAwake(false); kv.del('resume').catch(() => {}); cameraAsk(false);
    this.el.remove(); this.onDone?.(w?.calib ? { calib: w.calib } : w ? { w, res, ...(this.tape?.n > 20 && !w.calib && { tape: this.keep(w) }), measure: !!this.cfg.measure, demo: this.source === 'demo', lab: this.lab, test: !!this.cfg.test, guide: !!this.cfg.guide, ...(this.room && { room: this.room, foe: this.cfg.live, track: this.track, turns: this.turns || 0 }) } : null);
  }

  // De meting van deze training blijft op dit toestel. Wegschrijven doen we pas als de uitslag rustig op het scherm staat.
  keep(w) {
    const info = { camera: this.facing, breed: this.wh?.[0] | 0, hoog: this.wh?.[1] | 0, aspect: Math.round(this.aspect * 1000) / 1000, groot: !!this.counter.big || this.lightAt != null, ...(this.lightAt != null && { lichtNa: this.lightAt }), geteld: w.reps, fout: w.partial, modus: w.mode, reps: w.r, stil: w.q || [], ijk: this.counter.calib || null }, pack = this.tape.pack(); this.tape = null;
    setTimeout(() => keepTape(w.id, info, pack), 1200); return { info, pack };
  }

  // ---- Tekenen ----
  cue(id) { if (id === this.lastCue) return; this.lastCue = id; const n = this.q('[data-cue]'); n.textContent = CUES[id]?.() || ''; n.style.setProperty('--cl', CUE_COLOR[id] || '#ffc53d'); if (['go', 'wait', 'calib'].includes(this.stage)) cueVoice(id); }
  // Verbrande kcal tot nu toe, alleen als je een gewicht hebt ingevuld. Een schatting, dus nooit preciezer dan één cijfer achter de komma.
  kcal() { return burn(this.kg, this.active / 1000, this.rows); }
  time() { const c = this.cfg, k = this.kcal(), kc = this.q('[data-kc]'); kc.hidden = k == null; if (k != null) kc.textContent = `${num(k, k < 10 ? 1 : 0)} kcal`; if (this.iv) { const [, s] = c.blocks[Math.min(this.b, c.blocks.length - 1)], left = Math.max(0, s - (this.active - this.bAt) / 1000), rest = c.blocks.slice(this.b + 1).reduce((a, x) => a + x[1], 0); this.q('[data-tm]').textContent = clock(Math.ceil(left)); this.q('[data-tot]').textContent = `${L('nog', 'left')} ${clock(Math.ceil(left + rest))}`; this.q('[data-tot]').hidden = this.q('[data-set]').hidden = false; return; } this.q('[data-tm]').textContent = clock(c.mode === 'timed' ? Math.max(0, c.secs - this.active / 1000) : this.active / 1000); }
  paintIv() {
    const c = this.cfg, b = Math.min(this.b, c.blocks.length - 1), [z] = c.blocks[b], Z = ZONES[z], pace = paceOf(z, this.speed), want = Math.max(1, Math.round((pace * c.blocks[b][1]) / 60)); this.time(); this.mark(this.el.querySelector('.bot'));
    this.q('[data-n]').textContent = this.counter.valid; this.q('[data-set]').textContent = `${b + 1} / ${c.blocks.length}`; this.q('[data-spd]').textContent = pace || paceOf(3, this.speed); this.q('[data-goal]').innerHTML = `<b style="color:${Z.color};font-size:22px;font-weight:800;font-stretch:112%">${T(Z.name)}</b>${z ? `<span class="mute" style="margin-left:10px">${this.iv[b][3]} ${L('van', 'of')} ${want}</span>` : ''}`;
  }
  paint() {
    if (this.iv) return this.paintIv();
    const c = this.cfg, total = this.counter.valid, multi = c.mode === 'sets' || this.sets.length > 0; this.time();
    this.q('[data-n]').textContent = multi ? this.cur : total;
    this.q('[data-set]').textContent = c.mode === 'sets' ? `Set ${Math.min(this.k + 1, c.list.length)}/${c.list.length}` : `Set ${this.sets.length + 1}`;
    this.q('[data-tot]').textContent = `${total} ${L('totaal', 'total')}`; this.q('[data-set]').hidden = this.q('[data-tot]').hidden = !multi;
    const pr = store.S?.bestSet || 0; let goal = '', p = 0;
    if (c.mode === 'sets') { const all = c.list.reduce((a, b) => a + b, 0); const k = Math.min(this.k, c.list.length - 1); goal = L(`van ${c.list[k]} in deze set`, `of ${c.list[k]} in this set`); p = total / all; this.q('[data-segs]').innerHTML = segs(c.list, this.sets, this.k, this.cur); }
    else if (this.room) { goal = this.stage === 'go' ? L(`tegen ${c.live.name}`, `against ${c.live.name}`) : L('Het aftellen begint als jullie allebei klaarliggen', "The countdown starts when you're both in position"); p = this.stage === 'go' ? this.active / 1000 / c.secs : 0; }
    else if (c.test) { goal = L('Zoveel als je netjes kunt, stop daarna', 'As many as you can with good form, then stop'); }
    else if (c.mode === 'record') { goal = pr ? (this.cur > pr ? L('Nieuw record!', 'New record!') : L(`Nog ${pr + 1 - this.cur} tot een nieuw record`, `${pr + 1 - this.cur} to a new record`)) : L('Zet je eerste record neer', 'Set your first record'); p = pr ? this.cur / (pr + 1) : 0; }
    else if (c.guide && this.stage !== 'go') { goal = L('Ga in de beginhouding liggen, dan tel ik af', 'Get into the starting position and I count down'); }
    else if (c.target) { goal = c.title ? T(c.title) : L(`Doel: ${c.target}`, `Goal: ${c.target}`); p = total / c.target; }
    else { const g = store.S?.now?.goals?.daily || 20, have = (store.S?.now?.reps || 0) + (this.source === 'demo' ? 0 : total); goal = this.source === 'demo' ? L('Demo: telt niet mee', "Demo: doesn't count") : have >= g ? L('Dagdoel gehaald!', 'Daily goal reached!') : L(`Nog ${g - have} tot je dagdoel`, `${g - have} to your daily goal`); p = have / g; }
    this.q('[data-goal]').textContent = goal; const bar = this.q('.bot .pb i'); if (bar) bar.style.width = Math.min(100, p * 100) + '%';
  }
  draw(lm, aspect, o) {
    const c = this.cv, x = this.ctx, dpr = this.easy ? 1 : Math.min(2, devicePixelRatio || 1), W = c.clientWidth, H = c.clientHeight;
    if (c.width !== Math.round(W * dpr)) c.width = Math.round(W * dpr); if (c.height !== Math.round(H * dpr)) c.height = Math.round(H * dpr);
    x.setTransform(dpr, 0, 0, dpr, 0, 0); x.clearRect(0, 0, W, H); if (!lm || (!this.s.skeleton && this.source !== 'demo')) return;
    let s, ox, oy; if (this.source === 'demo') { s = Math.min(H * 0.9, W / aspect); ox = (W - s * aspect) / 2; oy = (H - s) / 2 - H * 0.06; } else { s = this.wide ? Math.min(H, W / aspect) : Math.max(H, W / aspect); ox = (W - s * aspect) / 2; oy = (H - s) * (this.wide ? 0.3 : 0.5); }
    const P = (i) => { const q = lm[i], a = Array.isArray(q); return [ox + (a ? q[0] : q.x) * s * aspect, oy + (a ? q[1] : q.y) * s, a ? q[3] : q.visibility ?? 1]; };
    const good = o.plank, arm = o.depth >= 0.98 ? '#39ff6a' : good ? '#c9ffd8' : '#ffffff', body = o.cue === 'back_straight' || o.cue === 'hips' ? '#ff6673' : good ? '#39ff6a' : 'rgba(255,255,255,.75)', w = Math.max(3.5, W / 100);
    if (this.source === 'demo' && (!this.lab || !['diag', 'front', 'floor'].includes(this.lab.view))) { x.strokeStyle = '#39433f'; x.lineWidth = 2; x.beginPath(); const fy = P(15)[1] + 12; x.moveTo(0, fy); x.lineTo(W, fy); x.stroke(); }
    x.lineCap = 'round'; const L2 = (a, b, col, k = 1) => { const p = P(a), q = P(b); if (p[2] < 0.35 || q[2] < 0.35) return; x.strokeStyle = 'rgba(0,0,0,.45)'; x.lineWidth = w * k + 4; x.beginPath(); x.moveTo(p[0], p[1]); x.lineTo(q[0], q[1]); x.stroke(); x.strokeStyle = col; x.lineWidth = w * k; x.stroke(); };
    const thick = this.source === 'demo' ? 2.6 : 1;
    for (const [a, b] of [[11, 12], [23, 24], [11, 23], [12, 24], [23, 25], [24, 26], [25, 27], [26, 28]]) L2(a, b, body, thick);
    for (const [a, b] of [[12, 14], [14, 16], [11, 13], [13, 15]]) L2(a, b, arm, 1.35 * thick);
    if (this.source === 'demo') { const h = P(0); x.fillStyle = body; x.beginPath(); x.arc(h[0], h[1], w * 4, 0, 7); x.fill(); }
    for (const i of [11, 12, 13, 14, 15, 16, 23, 24, 25, 26, 27, 28]) { const p = P(i); if (p[2] < 0.35) continue; x.fillStyle = '#06110a'; x.beginPath(); x.arc(p[0], p[1], w * 1.35, 0, 7); x.fill(); x.fillStyle = '#fff'; x.beginPath(); x.arc(p[0], p[1], w * 0.8, 0, 7); x.fill(); }
  }
}
