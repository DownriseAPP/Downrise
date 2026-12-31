// Laadt MediaPipe Pose Landmarker volledig lokaal: er gaat geen camerabeeld naar een server.
import { PoseLandmarker } from '../../vendor/mediapipe/vision_bundle.js';

const base = new URL('../../', import.meta.url).href;
export const FILES = {
  wasmLoaderPath: base + 'vendor/mediapipe/vision_wasm_internal.js',
  wasmBinaryPath: base + 'vendor/mediapipe/vision_wasm_internal.wasm',
};
// Twee maten van hetzelfde model. Het grote ziet je heupen en benen beter, ook als je recht voor de telefoon ligt. Het lichte is er voor toestellen die het grote niet bijhouden.
const PARTS = { big: ['pose_detector', 'pose_landmarks_full'], light: ['pose_detector', 'pose_landmarks_detector'] };
const PART_SIZE = { pose_detector: 3945700, pose_landmarks_detector: 3758100, pose_landmarks_full: 8585216 };

async function readText(url, onBytes) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(url.split('/').pop() + ' ' + res.status);
  if (!res.body?.getReader) return res.text();
  const reader = res.body.getReader(), dec = new TextDecoder();
  let s = '';
  for (;;) {
    const { done, value } = await reader.read();
    if (done) return s + dec.decode();
    s += dec.decode(value, { stream: true }); onBytes?.(value.length);
  }
}

// Op internet is ook de rekenkern groot (15 MB). Die halen we vooraf binnen met voortgang, want MediaPipe laat onderweg niets horen en dan lijkt het alsof er niets gebeurt. In de app zelf staat hij al op de telefoon.
const WEB = /\/v\/[^/]+\/$/.test(base), CORE = 14936533;
async function fetchCore(onBytes) { if (!WEB) return; const res = await fetch(FILES.wasmBinaryPath); if (!res.ok) throw new Error('rekenkern ' + res.status); if (!res.body?.getReader) return void await res.arrayBuffer(); const reader = res.body.getReader(); for (;;) { const { done, value } = await reader.read(); if (done) return; onBytes(value.length); } }

// Staan de bestanden van deze versie nog online? false: er is intussen een nieuwere, true: ja, null: geen internet. Alleen voor de webversie.
export async function stillThere() { try { return (await fetch(base + 'config.js?nu=' + Date.now(), { cache: 'no-store' })).ok; } catch { return null; } }

const CRC = new Uint32Array(256).map((_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c; });
const crc32 = (b) => { let c = ~0; for (let i = 0; i < b.length; i++) c = CRC[(c ^ b[i]) & 255] ^ (c >>> 8); return ~c >>> 0; };

// MediaPipe verwacht beide modellen samen in één ongecomprimeerd pakket, uitgelijnd op 4 bytes.
function bundle(files) {
  const enc = new TextEncoder(), chunks = [], central = [];
  let off = 0;
  for (const { name, data } of files) {
    const n = enc.encode(name), crc = crc32(data);
    const pad = (4 - ((off + 30 + n.length) % 4)) % 4;
    const h = new DataView(new ArrayBuffer(30));
    h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint32(14, crc, true);
    h.setUint32(18, data.length, true); h.setUint32(22, data.length, true);
    h.setUint16(26, n.length, true); h.setUint16(28, pad, true);
    const c = new DataView(new ArrayBuffer(46));
    c.setUint32(0, 0x02014b50, true); c.setUint16(4, 20, true); c.setUint16(6, 20, true); c.setUint32(16, crc, true);
    c.setUint32(20, data.length, true); c.setUint32(24, data.length, true); c.setUint16(28, n.length, true); c.setUint32(42, off, true);
    chunks.push(new Uint8Array(h.buffer), n, new Uint8Array(pad), data);
    central.push(new Uint8Array(c.buffer), n);
    off += 30 + n.length + pad + data.length;
  }
  const size = central.reduce((a, b) => a + b.length, 0), e = new DataView(new ArrayBuffer(22));
  e.setUint32(0, 0x06054b50, true); e.setUint16(8, files.length, true); e.setUint16(10, files.length, true);
  e.setUint32(12, size, true); e.setUint32(16, off, true);
  const all = [...chunks, ...central, new Uint8Array(e.buffer)];
  const out = new Uint8Array(all.reduce((a, b) => a + b.length, 0));
  let p = 0; for (const c of all) { out.set(c, p); p += c.length; }
  return out;
}

// Safari kan niet altijd tekenen op een los doek. Op het scherm zelf geven we daarom een gewoon doek mee; in de worker kiest het model zijn eigen.
export const SAFARI = typeof document === 'object' && /Safari/.test(navigator.userAgent) && !/Chrom|Android/.test(navigator.userAgent);
// De modellen staan als tekst in de app, want niet elke plek waar de app draait geeft losse bestanden door.
export async function readModel(name, step) {
  const j = JSON.parse(await readText(`${base}models/${name}.json`, step)), bin = atob(j.base64), data = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) data[i] = bin.charCodeAt(i); return { name: j.name, data };
}
const models = {};
function loadModel(size, onProgress) {
  return models[size] ||= (async () => {
    let got = 0; const total = PARTS[size].reduce((a, p) => a + PART_SIZE[p], WEB ? CORE : 0), step = (n) => { got += n; onProgress?.(Math.min(1, got / total)); };
    const [files] = await Promise.all([Promise.all(PARTS[size].map((p) => readModel(p, step))), fetchCore(step)]);
    return bundle(files);
  })().catch((e) => { delete models[size]; throw e; });
}

export async function createPose(runningMode = 'VIDEO', onProgress, light = false) {
  const model = await loadModel(light ? 'light' : 'big', onProgress);
  const make = (delegate) => PoseLandmarker.createFromOptions(FILES, {
    baseOptions: { modelAssetBuffer: model.slice(), delegate },
    runningMode, numPoses: 1, ...(SAFARI && { canvas: document.createElement('canvas') }),
    minPoseDetectionConfidence: 0.3, minPosePresenceConfidence: 0.5, minTrackingConfidence: 0.5,
  });
  // GPU is op telefoons veel sneller; valt terug op CPU als WebGL ontbreekt.
  for (const delegate of ['GPU', 'CPU']) {
    try { const lm = await make(delegate); lm.delegate = delegate; lm.big = !light; return lm; }
    catch (e) { if (delegate === 'CPU') throw e; }
  }
}
