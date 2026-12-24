// Plays whole races without a screen. node tests/sim.test.mjs [course]
import assert from 'node:assert/strict';
import { loadTrack } from '../js/track.js';
import { DOGS } from '../js/dogs.js';
import { createRace, step, packInput, CLASSES, COUNT } from '../js/sim.js';
const id = process.argv[2] || 'springlake', T = loadTrack((await import(`../js/tracks/${id}.js`)).default), seed = '0123456789abcdef0123456789abcdef';
const field = (h, off = 0) => Array.from({ length: 8 }, (_, k) => ({ dog: (k + off) % DOGS.length, human: h.includes(k) }));
// a scripted "human" that follows the road, optionally drifting
export function bot(K, G, o = {}) { const j = (K.i + 5 + Math.floor(Math.max(0, K.v) * .25)) % T.n, p = T.pos(j, T.line[j] * .7), e = Math.atan2(p.x - K.x, p.z - K.z) - K.hd, err = Math.atan2(Math.sin(e), Math.cos(e)); return packInput({ steer: -err * 3, gas: G.phase === 'count' ? (G.t > COUNT - 1.2 ? 1 : 0) : 1, brake: 0, drift: o.drift && Math.abs(T.cv[(K.i + 8) % T.n]) > .025, item: G.tick % 90 === 0, gear: o.gear ? o.gear(K) : 0 }); }
function run(cls, humans, opt = {}, off = 0) { const G = createRace(T, seed, field(humans, off), { cls, trial: opt.trial }), ev = {}; const log = []; let hash = 0;
  while (!G.over && G.t < 420) { const inp = []; for (const k of humans) inp[k] = bot(G.karts[k], G, opt); step(G, inp); for (const e of G.ev) ev[e.type] = (ev[e.type] || 0) + 1; for (const K of G.karts) { assert(Number.isFinite(K.x + K.z + K.y + K.v + K.hd), 'NaN at tick ' + G.tick); assert(Math.abs(K.lat) <= T.wall, 'outside fence'); if (T.gap[K.i]) assert(K.air, 'driving on the river');  } if (G.tick % 60 === 0) for (const K of G.karts) hash = (Math.imul(hash, 31) + Math.round(K.x * 1e6) + Math.round(K.z * 1e6)) | 0; }
  return { G, ev, hash }; }
const fmt = v => v.toFixed(1);
for (const c of [0, 1, 2]) { const { G, ev } = run(c, [7], { drift: true }); assert(G.over, 'race never ended'); const h = G.karts[7]; console.log(CLASSES[c].name.padEnd(13), 'human laps', h.laps.map(fmt).join(' '), 'place', h.fin, '| field', G.karts.slice().sort((a, b) => a.fin - b.fin).map(K => DOGS[K.dog].id + ' ' + fmt(K.done)).join(', ')); if (c === 1) console.log('  events', JSON.stringify(ev)); for (const e of ['jump', 'land', 'box', 'use', 'hit', 'bone', 'pad', 'lap', ...(T.gapAt ? ['glide'] : [])]) assert(ev[e], 'never happened: ' + e); }
const a = run(1, [0], { drift: true }), b = run(1, [0], { drift: true }); assert.equal(a.hash, b.hash, 'race did not replay the same'); console.log('replays identically', a.hash);
const auto = run(1, [7]), man = run(1, [7], { gear: K => (K.rpm > .92 && K.gear < 6 ? K.gear + 1 : K.rpm < .4 && K.gear > 1 ? K.gear - 1 : K.gear) });
console.log('no drift', fmt(auto.G.karts[7].done), '| with drift', fmt(run(1, [7], { drift: true }).G.karts[7].done), '| manual gears', fmt(man.G.karts[7].done), 'good shifts', man.ev.shift);
// every dog, alone on the clock: nobody should be hopeless or unbeatable (without hazards, or luck would decide it)
const solo = DOGS.map((d, k) => { const G = createRace(T, seed, [{ dog: k, human: true }], { trial: true }); G.haz = []; while (!G.karts[0].done && G.t < 420) step(G, [bot(G.karts[0], G, { drift: true })]); return [d.id, G.karts[0].done]; }).sort((x, y) => x[1] - y[1]);
console.log('solo', solo.map(([n, t]) => n + ' ' + fmt(t)).join(', ')); assert(solo.at(-1)[1] / solo[0][1] < 1.08, 'dogs too far apart');
// hazards: all planned kinds found room, stay on or beside the road, and do hit people
{ const G = createRace(T, seed, field([]), { cls: 1 }), n = {}; for (const h of G.haz) n[h.k] = (n[h.k] || 0) + 1; assert(Object.keys(n).length >= 4, 'too few kinds of hazard: ' + JSON.stringify(n)); let hits = {}; while (!G.over && G.t < 420) { step(G, []); for (const h of G.haz) assert(Number.isFinite(h.at.x) && Math.abs(h.at.lat) < T.wall + 2, 'hazard lost'); for (const e of G.ev) if (e.type === 'hit' && e.by < 0 || e.type === 'bonk') hits[e.how || 'barrel'] = (hits[e.how || 'barrel'] || 0) + 1; } console.log('hazards', JSON.stringify(n), 'hits on computer drivers in 3 laps x 8', JSON.stringify(hits)); }
// a computer-only race (the title screen) must run its full distance
{ const G = createRace(T, seed, field([]), { cls: 1 }); while (!G.over && G.t < 420) step(G, []); assert(G.over && G.karts.every(K => K.laps.length === 3), 'demo race stopped early'); console.log('demo race ok', fmt(G.t)); }
