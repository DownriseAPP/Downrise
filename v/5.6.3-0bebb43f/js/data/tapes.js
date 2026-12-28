// De metingen van je laatste drie trainingen, zodat je achteraf kunt nagaan waarom een push-up wel of niet telde. Alleen lichaamspunten, geen beeld.
// Ze staan los van je trainingen: ze gaan niet mee in je reservekopie en niet naar de server. Pas als jij er een stuurt, gaat hij weg.
import { kv } from './idb.js';
const KEEP = 3, LIST = 'metingen', at = (id) => 'meting:' + id; let line = Promise.resolve();
const next = (f) => (line = line.then(f, f).catch((e) => { console.warn('meting', e?.name || e); })); // één tegelijk, anders raakt de lijst in de war
const read = async () => { const l = await kv.get(LIST); return Array.isArray(l) ? l.filter((x) => x && typeof x.id === 'string') : []; };
export const tapes = () => next(read);
export const keepTape = (id, info, pack) => next(async () => { const l = [...(await read()).filter((x) => x.id !== id), { id, ts: Date.now(), info }], old = l.splice(0, Math.max(0, l.length - KEEP)); await kv.put({ [at(id)]: pack, [LIST]: l, ...Object.fromEntries(old.map((x) => [at(x.id), undefined])) }); });
export const markTape = (id, patch) => next(async () => { const l = await read(), x = l.find((q) => q.id === id); if (!x) return; Object.assign(x, patch); await kv.set(LIST, l); });
export const tapeOf = (id) => next(async () => { const x = (await read()).find((q) => q.id === id), pack = x && (await kv.get(at(id))); return pack?.n > 0 ? { ...x, pack } : null; });
export const dropTape = (id) => next(async () => { const l = await read(); if (l.some((x) => x.id === id)) await kv.put({ [at(id)]: undefined, [LIST]: l.filter((x) => x.id !== id) }); });
export const wipeTapes = () => next(async () => { const l = await read(); await kv.del(LIST, ...l.map((x) => at(x.id))); });
