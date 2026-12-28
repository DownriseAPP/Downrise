// Het oog van de app: geeft een camerabeeld door en krijgt je houding terug. Het liefst op een aparte rekenkern (worker.js), zodat het scherm vloeiend blijft.
// Kan een toestel dat niet, of valt het onderweg stil, dan gaat het vanzelf verder op het scherm zelf, zoals in eerdere versies.
import { createPose } from './pose.js';
import { lighten } from './night.js';

const LOAD_MS = 15000, FIRST_MS = 9000, NEXT_MS = 3500;
const able = () => typeof Worker === 'function' && typeof OffscreenCanvas === 'function' && typeof createImageBitmap === 'function';
const webgl = () => { try { return !!document.createElement('canvas').getContext('webgl2'); } catch { return false; } };

function openWorker(onProgress, light) {
  return new Promise((ok, no) => {
    let w; try { w = new Worker(new URL('./worker.js', import.meta.url)); } catch (e) { return no(e); }
    const stop = (e) => { clearTimeout(t); w.terminate(); no(e instanceof Error ? e : new Error(String(e?.message || e))); }; const late = () => setTimeout(() => stop('traag'), LOAD_MS); let t = late(); // zolang er voortgang is, wachten we
    w.onerror = (e) => { e.preventDefault?.(); stop(e); };
    // Rekent hij daar op de gewone processor terwijl het scherm een grafische chip heeft, dan is het scherm sneller.
    w.onmessage = ({ data: d }) => { if (d.p != null) { clearTimeout(t); t = late(); return onProgress?.(d.p); } if (d.fail) return stop(d.fail); if (d.ready) { if (d.ready === 'CPU' && webgl()) return stop('geen grafische chip in de worker'); clearTimeout(t); ok(w); } };
    w.postMessage({ open: 1, light });
  });
}

export async function openEye(onProgress, light = false) {
  let w = null, pose = null, wait = null, id = 0, closed = false, cv = null, moving = false;
  const eye = {
    apart: false, busy: false, why: '', big: !light,
    // Houdt dit toestel het grote model niet bij, dan verder met het lichte. Dat laadt op de achtergrond terwijl het grote gewoon doorkijkt, en wisselt pas als free() ja zegt: nooit midden in een push-up.
    async lighter(free = () => true) {
      if (!eye.big || closed || moving) return false; moving = true;
      try {
        const apart = !!w, n = apart ? await openWorker(null, true) : await createPose('VIDEO', null, true), drop = () => (apart ? n.terminate() : n.close());
        while (!closed && (eye.busy || !free())) await new Promise((r) => setTimeout(r, 12)); if (closed || apart !== !!w) { drop(); return false; }
        if (apart) { const q = w; w = n; q.terminate(); } else { const p = pose; pose = n; p?.close(); } eye.big = false; return true;
      } catch (e) { eye.why = String(e?.message || e); return false; } finally { moving = false; }
    },
    // Geeft {lm, world, ms}. Altijd één beeld tegelijk: vraag pas het volgende als busy weer uit is. gain: zoveel keer lichter kijken, zie night.js.
    async detect(video, ts, gain = 0) {
      eye.busy = true;
      try {
        if (w) { const img = await createImageBitmap(video); if (closed) { img.close(); return null; } const r = await ask(img, ts, gain); if (r) return r; await swap(); }
        if (closed || !pose) return null; const t = performance.now(), r = pose.detectForVideo(gain && video.videoWidth ? lighten(cv ||= document.createElement('canvas'), video, video.videoWidth, video.videoHeight, gain) : video, ts); return { lm: r.landmarks[0] || null, world: r.worldLandmarks[0] || null, ms: performance.now() - t };
      } finally { eye.busy = false; }
    },
    close() { closed = true; wait?.(null); try { pose?.close(); } catch { /* */ } if (w) { const q = w; w = null; q.postMessage({ close: 1 }); setTimeout(() => q.terminate(), 1500); } },
  };
  const ask = (img, ts, gain) => new Promise((ok) => { const n = ++id, t = setTimeout(() => done(null), n < 3 ? FIRST_MS : NEXT_MS), done = (r) => { clearTimeout(t); wait = null; ok(r); }; wait = done; w.onmessage = ({ data: d }) => { if (d.id !== n) return; if (d.fail) eye.why = d.fail; done(d.fail ? null : { lm: d.lm, world: d.world, ms: d.ms }); }; w.onerror = () => done(null); w.postMessage({ id: n, img, ts, gain }, [img]); });
  // De worker antwoordt niet meer: opruimen en op het scherm verder, midden in je training.
  const swap = async () => { if (closed) return; const q = w; w = null; q?.terminate(); eye.apart = false; eye.why ||= 'geen antwoord'; pose = await createPose('VIDEO', null, !eye.big); if (closed) pose.close(); };
  if (able()) try { w = await openWorker(onProgress, light); eye.apart = true; return eye; } catch (e) { eye.why = String(e?.message || e); }
  pose = await createPose('VIDEO', onProgress, light); return eye;
}
