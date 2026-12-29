// Het herkennen van je houding op een eigen rekenkern. Het scherm, de teller en het geluid hoeven er dan niet op te wachten.
// Een gewone (geen module-)worker, want MediaPipe laadt zijn rekenkern met importScripts. Er gaat niets naar buiten: beelden komen binnen, punten gaan terug.
let pose = null, night = null, cv = null;
self.onmessage = async ({ data: d }) => {
  if (d.open) {
    try {
      const m = await import('./pose.js'); night = await import('./night.js'); pose = await m.createPose('VIDEO', (p) => self.postMessage({ p }), !!d.light);
      // Eén leeg beeld vooraf. Het eerste beeld kost altijd veel meer tijd, en dat merk je nu niet tijdens je eerste push-up.
      try { const b = await createImageBitmap(new ImageData(64, 48)); pose.detectForVideo(b, 1); b.close(); } catch { /* dan maar bij het eerste echte beeld */ }
      self.postMessage({ ready: pose.delegate });
    } catch (e) { self.postMessage({ fail: String(e?.message || e) }); } return;
  }
  if (d.close) { try { pose?.close(); } catch { /* */ } self.close(); return; }
  const t = performance.now(); let r; try { r = pose.detectForVideo(d.gain ? night.lighten(cv ||= new OffscreenCanvas(1, 1), d.img, d.img.width, d.img.height, d.gain) : d.img, d.ts); } catch (e) { self.postMessage({ id: d.id, fail: String(e?.message || e) }); return; } finally { d.img.close?.(); }
  self.postMessage({ id: d.id, ms: performance.now() - t, lm: r.landmarks?.[0] || null, world: r.worldLandmarks?.[0] || null });
};
