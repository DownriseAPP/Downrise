// Het herkennen van je houding op een eigen rekenkern. Het scherm, de teller en het geluid hoeven er dan niet op te wachten.
// Een gewone (geen module-)worker, want MediaPipe laadt zijn rekenkern met importScripts. Er gaat niets naar buiten: beelden komen binnen, punten gaan terug.
let pose = null, night = null, cv = null, ground = null;
self.onmessage = async ({ data: d }) => {
  if (d.open) {
    try {
      const m = await import('./pose.js'); night = await import('./night.js'); pose = await m.createPose('VIDEO', (p) => self.postMessage({ p }), !!d.light);
      // Eén leeg beeld vooraf. Het eerste beeld kost altijd veel meer tijd, en dat merk je nu niet tijdens je eerste push-up.
      try { const b = await createImageBitmap(new ImageData(64, 48)); pose.detectForVideo(b, 1); b.close(); } catch { /* dan maar bij het eerste echte beeld */ }
      try { ground = await (await import('./ground.js')).createGround(); } catch { /* zonder dit oordeel telt hij gewoon door, alleen minder streng op knieën */ }
      self.postMessage({ ready: pose.delegate, ground: !!ground });
    } catch (e) { self.postMessage({ fail: String(e?.message || e) }); } return;
  }
  if (d.close) { try { ground?.close(); pose?.close(); } catch { /* */ } self.close(); return; }
  const t = performance.now(), w = d.img.width, h = d.img.height; let r, ms, g = null, gms = 0;
  try {
    const pic = d.gain ? night.lighten(cv ||= new OffscreenCanvas(1, 1), d.img, w, h, d.gain) : d.img; r = pose.detectForVideo(pic, d.ts); ms = performance.now() - t;
    // Sta je boven, dan kijken we in hetzelfde beeld ook of je op je tenen steunt.
    if (d.look && ground && r.landmarks?.[0]) try { g = ground.look(pic, pic.width, pic.height, r.landmarks[0], d.look); gms = performance.now() - t - ms; } catch { ground = null; }
  } catch (e) { self.postMessage({ id: d.id, fail: String(e?.message || e) }); return; } finally { d.img.close?.(); }
  self.postMessage({ id: d.id, ms, g, gms, lm: r.landmarks?.[0] || null, world: r.worldLandmarks?.[0] || null });
};
