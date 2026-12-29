// Kart tuning: stock really is stock, time trials ignore parts, and no set of parts is best for everybody. node tests/tune.test.mjs <course> [all = more dogs, every set listed]
import assert from 'node:assert/strict'; import { loadTrack } from '../js/track.js'; import { DOGS } from '../js/dogs.js';
import { createRace, step, packInput, hashRace, copyRace, dogStats, COUNT, RULES } from '../js/sim.js'; import { PARTS, TUNES, TUNE_AT, cleanTune, split, join, tuned, allowed } from '../js/tune.js';
const id = process.argv[2] || 'springlake', T = loadTrack((await import(`../js/tracks/${id}.js`)).default), seed = 'ab'.repeat(16);
// the numbers
assert.equal(TUNES, 3 ** PARTS.length); for (let t = 0; t < TUNES; t++) assert.equal(join(split(t)), t); for (const v of [-1, 27, 1.5, '3', null, undefined, NaN, {}]) assert.equal(cleanTune(v), 0);
assert.equal(allowed(26, TUNE_AT - 1), 0); assert.equal(allowed(26, TUNE_AT), 26); assert.equal(allowed(99, 72), 0); for (const P of PARTS) { assert(!P.o[0].d && P.o.length === 3); for (const o of P.o.slice(1)) assert(Object.values(o.d).some(v => v > 0) && Object.values(o.d).some(v => v < 0) && o.good && o.bad, o.name + ' is not a trade-off'); }
DOGS.forEach((d, k) => { const s = dogStats(k); assert.equal(tuned(s, 0), s); for (let t = 1; t < TUNES; t++) { const q = tuned(s, t); assert(q.off > .3 && q.off < .95 && q.acc > 5 && q.mass > .4 && q.turn > 1, d.id + ' ' + t); } });
// drivers: a tidy one (clean line) and an untidy one (weaves over the edge and loses its speed now and then, as if hit)
const bot = (K, G, o) => { const j = (K.i + 5 + Math.floor(Math.max(0, K.v) * .25)) % T.n, p = T.pos(j, T.line[j] * o.cut + Math.sin(G.t * .9 + o.ph) * o.wob), e = Math.atan2(p.x - K.x, p.z - K.z) - K.hd, err = Math.atan2(Math.sin(e), Math.cos(e)); return packInput({ steer: -err * 3, gas: G.phase === 'count' ? (G.t > COUNT - 1.2 ? 1 : 0) : 1, brake: 0, drift: o.drift && Math.abs(T.cv[(K.i + 8) % T.n]) > .025, item: G.tick % 90 === 0, gear: 0 }); };
const TIDY = [{ cut: .7, wob: 0, ph: 0, drift: 1 }, { cut: .7, wob: 0, ph: 0 }], UNTIDY = [{ cut: .8, wob: 5, ph: 1, drift: 1, hit: 11 }, { cut: .8, wob: 5, ph: 3, hit: 13 }];
const run = (dog, tune, o, trial) => { const G = createRace(T, seed, [{ dog, human: true, tune }], { cls: 1, trial }), K = G.karts[0]; if (!trial) G.boxes = []; G.haz = []; while (!K.done && G.t < 420) { step(G, [bot(K, G, o)]); if (o.hit && G.phase === 'race' && G.tick % (o.hit * 60) === 0) { K.v *= .15; K.boost = 0; } } assert(K.done, 'never finished'); return trial ? hashRace(G) : K.done; };
// a time trial is the same race whatever is bolted on; a normal race is not
assert.equal(run(3, 26, TIDY[0], true), run(3, 0, TIDY[0], true)); assert.equal(run(3, 13, TIDY[0], true), run(3, 0, TIDY[0], true)); assert.equal(RULES, '5');
// a tuned race replays the same, and its copy goes on the same (online races rely on both)
{ const f = Array.from({ length: 8 }, (_, k) => ({ dog: k, human: k < 3, tune: k < 3 ? 7 * k + 5 : 0 })), A = createRace(T, seed, f, { cls: 2 }), B = createRace(T, seed, f, { cls: 2 }), C = createRace(T, seed, f.map(q => ({ ...q, tune: 0 })), { cls: 2 }), go = G => step(G, G.karts.map(K => bot(K, G, UNTIDY[0]))); for (let i = 0; i < 1500; i++) go(A); copyRace(B, A); for (let i = 0; i < 1500; i++) { go(A); go(B); } assert.equal(hashRace(A), hashRace(B)); for (let i = 0; i < 3000; i++) go(C); assert.notEqual(hashRace(A), hashRace(C)); }
// balance, in percent of the race time against stock (minus = faster)
const dogs = process.argv[3] ? [0, 3, 12] : [3], cost = (t, L) => L.reduce((s, o) => s + dogs.reduce((q, d) => q + (run(d, t, o) / (base[`${d} ${L.indexOf(o)} ${o.hit || 0}`] ||= run(d, 0, o)) - 1) * 100, 0) / dogs.length, 0) / L.length, base = {}, R = [];
for (let t = 1; t < TUNES; t++) { const a = cost(t, TIDY), b = cost(t, UNTIDY); R.push({ t: split(t).join(''), a, b }); assert(a > -2.5 && b > -4.5 && a < 3 && b < 7, `${split(t)} is out of proportion: ${a.toFixed(2)} ${b.toFixed(2)}`); }
const top = k => R.reduce((m, r) => (r[k] < m[k] ? r : m)), say = r => `${r.t} ${r.a.toFixed(1)}% / ${r.b.toFixed(1)}%`; assert.notEqual(top('a').t, top('b').t, 'one set is best for everybody');
console.log('tune ok', id.padEnd(11), 'tidy best', say(top('a')), '| untidy best', say(top('b')));
if (process.argv[3]) console.log(R.map(say).join('\n'));
