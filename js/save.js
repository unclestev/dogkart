// What an online save holds and how two of them become one. The game and the save server (saves/) both use this file.
// Merging is safe in any order and any number of times: medals keep the best, bones are counted per device, records keep the fastest.
import { MEDAL_COURSES, SHOP, SLOTS, MAX_DEVICES, readProgress } from './progress.js';
import { cleanTune } from './tune.js';
const WORD = /^[a-z]{2,16}$/, RECORD = new RegExp(`^(${MEDAL_COURSES.join('|')})(:rev)?:(0|1|2|trial)$`);
/** Any input at all in, a proper save out: { medals, earned, own, best, look: { at, dog, kart, tune, use } } */
export function cleanSave(raw, now = Date.now()) {
  const { medals, earned, own } = readProgress(raw), best = {}, look = { at: 0, dog: '', kart: '', tune: 0, use: {} }, l = raw?.look;
  if (raw?.best && typeof raw.best === 'object') for (const [k, v] of Object.entries(raw.best).slice(0, 200)) if (RECORD.test(k) && Number.isFinite(v) && v > 20 && v < 3600) best[k] = v;
  if (l && Number.isFinite(l.at) && l.at > 0) { look.at = Math.min(Math.floor(l.at), now + 60000); if (WORD.test(l.dog)) look.dog = l.dog; if (WORD.test(l.kart)) look.kart = l.kart; look.tune = cleanTune(l.tune); for (const [slot] of SLOTS) if (SHOP.some(s => s.slot === slot && s.id === l.use?.[slot])) look.use[slot] = l.use[slot]; }
  return { medals, earned, own, best, look };
}
export function mergeSave(a, b) {
  const o = { medals: {}, earned: { ...a.earned }, own: SHOP.filter(s => a.own.includes(s.id) || b.own.includes(s.id)).map(s => s.id), best: { ...a.best }, look: b.look.at > a.look.at ? b.look : a.look };
  for (const id of MEDAL_COURSES) o.medals[id] = a.medals[id].map((v, k) => Math.max(v, b.medals[id][k]));
  for (const [k, v] of Object.entries(b.earned)) if (k in o.earned || Object.keys(o.earned).length < MAX_DEVICES) o.earned[k] = Math.max(o.earned[k] || 0, v);
  for (const [k, v] of Object.entries(b.best)) o.best[k] = Math.min(o.best[k] ?? Infinity, v); return o;
}
