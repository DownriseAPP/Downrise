// Steun je op je tenen of op je knieën? Recht van voren zie je dat niet aan je armen en schouders, wel onder je lichaam door.
// Daarom kijkt een klein eigen model nog eens scherp naar één stuk van het beeld: van je schouders tot je handen, met je benen ertussen. Dat gebeurt alleen als je boven bent, en net als de rest op je telefoon zelf.
// Het bouwt voort op het houdingsmodel van MediaPipe en leerde van duizend 3D-mensen op tenen en knieën (zie docs/GRONDMODEL.md).
import { ImageEmbedder } from '../../vendor/mediapipe/vision_bundle.js';
import { FILES, SAFARI, readModel } from './pose.js';

export const SIDE = 192; const POINTS = [11, 12, 15, 16, 23, 24, 25, 26, 27, 28], OUT = 0.06;
// Het vierkant om armen en benen heen, in beeldpunten. Precies zo leerde het model het ook.
export function square(lm, w, h) {
  let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; for (const i of POINTS) { const p = lm[i], x = Math.max(-OUT, Math.min(1 + OUT, p.x ?? p[0])) * w, y = Math.max(-OUT, Math.min(1 + OUT, p.y ?? p[1])) * h; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  const s = Math.max(x1 - x0, y1 - y0) * 1.18; return { x: (x0 + x1 - s) / 2, y: (y0 + y1 - s) / 2 - 0.02 * s, s };
}

// Zijn je schouders in dit beeld hoog genoeg boven je handen? Lager heeft kijken geen zin.
export const isUp = (lm, min) => (lm[15].y + lm[16].y - lm[11].y - lm[12].y) / 2 >= min;

export async function createGround() {
  const data = (await readModel('pose_ground')).data, cv = typeof OffscreenCanvas === 'function' && !SAFARI ? new OffscreenCanvas(SIDE, SIDE) : Object.assign(document.createElement('canvas'), { width: SIDE, height: SIDE }), c = cv.getContext('2d', { alpha: false, willReadFrequently: true });
  const net = await ImageEmbedder.createFromOptions(FILES, { baseOptions: { modelAssetBuffer: data, delegate: 'CPU' }, runningMode: 'IMAGE', l2Normalize: false, quantize: false, ...(SAFARI && { canvas: document.createElement('canvas') }) });
  return {
    // Boven 0: het lijkt op knieën. Onder 0: tenen. Hoe verder van 0, hoe zekerder. null: niet te zeggen.
    look(img, w, h, lm, min = 0) {
      if (min && !isUp(lm, min)) return null; const q = square(lm, w, h); if (!(q.s > 40)) return null; c.fillStyle = '#000'; c.fillRect(0, 0, SIDE, SIDE); c.imageSmoothingEnabled = true; c.imageSmoothingQuality = 'high'; const k = SIDE / q.s;
      c.drawImage(img, 0, 0, w, h, -q.x * k, -q.y * k, w * k, h * k); const v = net.embed(cv).embeddings?.[0]?.floatEmbedding; return v ? v[0] : null;
    },
    close() { net.close(); },
  };
}
