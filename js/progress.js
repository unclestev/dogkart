// What a player has earned: medals (skill) open new things, bones (playing) buy looks. No screen and no storage here, so tests can check it.
// Medals also open kart tuning (tune.js). The leaderboards never look at any of it.
import { TIMES } from './times.js';
import { TUNE_AT } from './tune.js';

/** Order matters: transfer codes store medals and things by their place in these lists. Only ever add at the end. */
export const MEDAL_COURSES = ['springlake', 'addison', 'bensenville', 'oswego', 'yorkville', 'lakeshore'];
export const MEDALS = ['', 'bronze', 'silver', 'gold'], TRIAL = 3;         // a course's medals: one per speed class (0, 1, 2) and one for the clock (3)
export const LADDER = [
  { at: 6, id: 'bulldog', kind: 'dog', name: 'American Bulldog', say: 'a new dog' },
  { at: 12, id: 'rowboat', kind: 'kart', name: 'Rowboat', say: 'a new kart' },
  { at: 20, id: 'reverse', kind: 'reverse', name: 'Reverse courses', say: 'drive the towns backward for double bones' },
  { at: TUNE_AT, id: 'tuning', kind: 'tuning', name: 'Kart tuning', say: 'swap tires, gears and frame' },
  { at: 30, id: 'rainbow', kind: 'flame', name: 'Rainbow boost', say: 'boost flames in every color' },
  { at: 45, id: 'champion', kind: 'paint', name: 'Champion paint', say: 'black with gold trim' },
  { at: 72, id: 'gold', kind: 'kart', name: 'Gold kart', say: 'every medal there is' },
];
export const MAX_POINTS = MEDAL_COURSES.length * 4 * 3;
/** Looks for bones. slot: what it changes; c: its colours; `at` instead of a price means the ladder gives it. */
export const SHOP = [
  { id: 'cherry', slot: 'paint', name: 'Cherry red', price: 40, c: ['#c62828', '#ffe9c7'] }, { id: 'lake', slot: 'paint', name: 'Lake blue', price: 40, c: ['#1769aa', '#e8f6ff'] }, { id: 'pine', slot: 'paint', name: 'Pine green', price: 40, c: ['#1f6b3a', '#f4d35e'] }, { id: 'sunset', slot: 'paint', name: 'Sunset', price: 60, c: ['#ef6c1a', '#7a2f8f'] }, { id: 'bubblegum', slot: 'paint', name: 'Bubblegum', price: 60, c: ['#f06aa6', '#7fe0e6'] }, { id: 'midnight', slot: 'paint', name: 'Midnight', price: 90, c: ['#1b2340', '#6fd3ff'] },
  { id: 'c-red', slot: 'cloth', name: 'Red', price: 25, c: ['#c9252d', '#ffffff'] }, { id: 'c-blue', slot: 'cloth', name: 'Blue', price: 25, c: ['#1f5fc4', '#ffffff'] }, { id: 'c-orange', slot: 'cloth', name: 'Hunter orange', price: 25, c: ['#ff6a13', '#1c1f24'] }, { id: 'c-green', slot: 'cloth', name: 'Lime', price: 25, c: ['#8bc926', '#17342b'] }, { id: 'c-black', slot: 'cloth', name: 'Black and gold', price: 50, c: ['#17181c', '#ffc81f'] },
  { id: 'r-white', slot: 'rim', name: 'White', price: 30, c: ['#f4f4ef'] }, { id: 'r-red', slot: 'rim', name: 'Red', price: 30, c: ['#d32f2f'] }, { id: 'r-blue', slot: 'rim', name: 'Blue', price: 30, c: ['#2f7fe0'] }, { id: 'r-gold', slot: 'rim', name: 'Gold', price: 80, c: ['#e2ab25'] },
  { id: 'f-blue', slot: 'flame', name: 'Blue', price: 50, c: ['#1f55ff', '#45b8ff', '#e6fbff'] }, { id: 'f-green', slot: 'flame', name: 'Green', price: 50, c: ['#0fa53c', '#7dea4a', '#f2ffdc'] }, { id: 'f-pink', slot: 'flame', name: 'Pink', price: 50, c: ['#e01e8c', '#ff7ac8', '#fff0f8'] },
  { id: 'rainbow', slot: 'flame', name: 'Rainbow', at: 30, c: ['#ff3b3b', '#ffd21f', '#4ff0ff'], cycle: 1 }, { id: 'champion', slot: 'paint', name: 'Champion', at: 45, c: ['#141418', '#e2ab25'] },
];
export const SLOTS = [['paint', 'Paint'], ['cloth', 'Bandana'], ['rim', 'Wheels'], ['flame', 'Boost']];

const whole = (v, max) => (Number.isInteger(v) && v > 0 ? Math.min(v, max) : 0);
/** Bones are never stored as one number: `earned` counts what each device picked up and the price of everything owned comes off.
 * Two devices can then play apart and be added together without losing or doubling any. So never raise a price in SHOP. */
export const MAX_DEVICES = 64, DEVICE = /^([0-9a-f]{8}|me)$/; const MOST = 1e6;
export const spent = own => SHOP.reduce((s, q) => s + (q.price && own.includes(q.id) ? q.price : 0), 0);
export const total = earned => Object.values(earned).reduce((a, b) => a + b, 0);
/** Whatever was saved, made safe to use. `won` is how courses were remembered before there were medals; `me` names this device. */
export function readProgress(raw, won, me = 'me') {
  const p = { medals: {}, earned: {}, own: [], use: {} }; Object.defineProperty(p, 'me', { value: me }); Object.defineProperty(p, 'bones', { get: () => Math.max(0, Math.min(65535, total(p.earned) - spent(p.own))) });
  for (const id of MEDAL_COURSES) p.medals[id] = [0, 1, 2, 3].map(k => whole(raw?.medals?.[id]?.[k], 3));
  p.own = SHOP.filter(s => s.price && Array.isArray(raw?.own) && raw.own.includes(s.id)).map(s => s.id);
  if (raw?.earned && typeof raw.earned === 'object') { for (const [k, v] of Object.entries(raw.earned).slice(0, MAX_DEVICES)) if (DEVICE.test(k) && whole(v, MOST)) p.earned[k] = whole(v, MOST); } else if (whole(raw?.bones, 65535)) p.earned[me] = whole(raw.bones, 65535) + spent(p.own);
  for (const id of MEDAL_COURSES) if (won?.[id] && !p.medals[id].slice(0, 3).includes(3)) p.medals[id][0] = 3;
  for (const [slot] of SLOTS) { const s = SHOP.find(q => q.id === raw?.use?.[slot] && q.slot === slot); if (s && has(p, s)) p.use[slot] = s.id; }
  return p;
}
export const points = p => MEDAL_COURSES.reduce((s, id) => s + p.medals[id].reduce((a, b) => a + b, 0), 0);
export const has = (p, s) => (s.at ? points(p) >= s.at : p.own.includes(s.id));
/** Is this dog, kart or extra open? Everything that is not on the ladder always is. */
export const open = (p, id) => { const L = LADDER.find(q => q.id === id); return !L || points(p) >= L.at; };
/** First place in any speed class on `after` opens the course behind it. */
export const courseOpen = (p, C) => !C.after || p.medals[C.after].slice(0, 3).includes(3);
/** Seconds to beat for bronze, silver and gold. */
export const targets = (course, cls) => { const t = TIMES[course]?.[cls]; return t ? [t * 1.12, t * 1.05, t].map(v => Math.round(v * 10) / 10) : null; };
export const timeMedal = (course, cls, t) => { const g = targets(course, cls); return !g || !t ? 0 : t <= g[2] ? 3 : t <= g[1] ? 2 : t <= g[0] ? 1 : 0; };

/** A finished race. Changes p and says what was new: { bones, medal (0 = none or not better), slot, opened: [names] } */
export function reward(p, { course, cls, trial, reverse, place, time, bones, courses }) {
  const was = points(p), shut = courses.filter(C => !courseOpen(p, C)), slot = trial ? TRIAL : cls, got = reverse ? 0 : trial ? timeMedal(course, cls, time) : place <= 3 ? 4 - place : 0, M = p.medals[course];
  const earned = Math.round((whole(bones, 10) + (trial ? 3 : [0, 10, 7, 5][place] || 2)) * (reverse ? 2 : 1)); p.earned[p.me] = Math.min(MOST, (p.earned[p.me] || 0) + earned);
  const better = M && got > M[slot]; if (better) M[slot] = got; const now = points(p);
  return { bones: earned, medal: better ? got : 0, slot, opened: [...shut.filter(C => courseOpen(p, C)).map(C => C.name), ...LADDER.filter(q => q.at > was && q.at <= now).map(q => q.name)] };
}
/** Buys a look if there are enough bones, and puts it on. */
export function buy(p, id) { const s = SHOP.find(q => q.id === id); if (!s) return false; if (!has(p, s)) { if (!s.price || p.bones < s.price) return false; p.own.push(s.id); } p.use[s.slot] = s.id; return true; }
/** What the player's kart and dog wear: { paint, cloth, rim, flame, cycle } */
export function styleOf(p) { const o = {}; for (const [slot] of SLOTS) { const s = SHOP.find(q => q.id === p.use[slot]); if (s && has(p, s)) { o[slot] = s.c; if (s.cycle) o.cycle = 1; } } return o; }

// ---- moving to another device: medals, bones and bought looks as a code short enough to type ----
const ABC = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ', ROOM = 8, THINGS = 32, VERSION = 1;    // no 0, 1, I or O
const check = bits => { let h = 0x5a17; for (const b of bits) { h = (h ^ b) & 0xffff; h = (h * 0x6255 + 0x3d) & 0xffff; h ^= h >> 7; } return h & 0x3fff; };
const put = (bits, v, n) => { for (let i = n - 1; i >= 0; i--) bits.push((v >>> i) & 1); };
export function toCode(p) {
  const b = []; put(b, VERSION, 4); for (let i = 0; i < ROOM; i++) for (let k = 0; k < 4; k++) put(b, p.medals[MEDAL_COURSES[i]]?.[k] || 0, 2); put(b, p.bones, 16); for (let i = 0; i < THINGS; i++) b.push(SHOP[i] && p.own.includes(SHOP[i].id) ? 1 : 0); put(b, check(b), 14);
  let s = ''; for (let i = 0; i < b.length; i += 5) s += ABC[parseInt(b.slice(i, i + 5).join(''), 2)]; return s.match(/.{1,4}/g).join('-');
}
/** Reads a code; null when it is mistyped or from a newer game. */
export function fromCode(text) {
  const s = String(text).toUpperCase().replace(/[^0-9A-Z]/g, ''); if (s.length !== 26) return null; const b = []; for (const c of s) { const v = ABC.indexOf(c); if (v < 0) return null; put(b, v, 5); }
  let o = 0; const take = n => { let v = 0; for (let i = 0; i < n; i++) v = v * 2 + b[o++]; return v; }; if (check(b.slice(0, 116)) !== parseInt(b.slice(116).join(''), 2) || take(4) !== VERSION) return null;
  const raw = { medals: {}, own: [] }; for (let i = 0; i < ROOM; i++) { const m = [0, 1, 2, 3].map(() => take(2)); if (MEDAL_COURSES[i]) raw.medals[MEDAL_COURSES[i]] = m; } raw.bones = take(16); for (let i = 0; i < THINGS; i++) if (take(1) && SHOP[i]) raw.own.push(SHOP[i].id); return readProgress(raw);
}
/** Adds a code to a save, keeping the best of both, so a code can never take anything away and using one twice adds nothing. */
export function merge(p, q) { for (const id of MEDAL_COURSES) p.medals[id] = p.medals[id].map((v, k) => Math.max(v, q.medals[id][k])); const want = Math.max(p.bones, q.bones); p.own = [...new Set([...p.own, ...q.own])]; const lack = want + spent(p.own) - total(p.earned); if (lack > 0) p.earned[p.me] = (p.earned[p.me] || 0) + lack; return p; }
