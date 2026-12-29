// A time trial, recorded, packed and checked the way the arcade's referee does it. Fakes must fail.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { loadTrack } from '../js/track.js';
import { createRace, copyRace, step, packInput } from '../js/sim.js';
import { encodeReplay, scoreOf } from '../js/replay.js';
import { COURSES } from '../js/courses.js';
let src = readFileSync(new URL('../arcade/verify.js', import.meta.url), 'utf8'); const js = new URL('../js/', import.meta.url).href; src = src.replaceAll("'./js/", "'" + js); const V = (await import('data:text/javascript,' + encodeURIComponent(src))).default;
assert.deepEqual(Object.keys(V.boards), COURSES.map(c => c.id));
await Promise.all(COURSES.map(async (C, n) => {
  const T = loadTrack((await import(`../js/tracks/${C.id}.js`)).default), seed = String(n + 1).repeat(32), mk = s => createRace(T, s, [{ dog: n, human: true }], { cls: n % 3, trial: true }), G = mk('f'.repeat(32)); for (let i = 0; i < 40; i++) step(G, [0]); copyRace(G, mk(seed)); const K = G.karts[0], tape = [];      // the referee's seed came late
  while (!K.done && G.t < 420) { const j = (K.i + 5 + Math.floor(Math.max(0, K.v) * .25)) % T.n, p = T.pos(j, T.line[j] * .7), e = Math.atan2(p.x - K.x, p.z - K.z) - K.hd, r = Math.atan2(Math.sin(e), Math.cos(e)), u = packInput({ steer: -r * 3, gas: 1, brake: 0, drift: Math.abs(r) > .3, item: G.tick % 900 > 890, gear: n === 2 ? Math.min(6, 1 + Math.floor(K.v / 6)) : 0 }); tape.push(u); step(G, [u]); }
  const rep = JSON.parse(JSON.stringify(await encodeReplay({ board: C.id, seed, dog: n, cls: n % 3, inputs: tape }))), score = scoreOf(tape.length), stats = { lap: Math.round(K.best * 60) }, ask = (r = rep, claim = { score, stats }, s = seed, b = C.id) => V.quickCheck({ board: b, seed: s, replay: r, claim });
  const q = await ask(), v = await V.verify({ board: C.id, seed, replay: rep }); assert(v.finished); assert.equal(v.score, score); assert.deepEqual(v.stats, stats); assert.equal(q.score, score); assert.ok(Math.abs((36000 - score) / 60 - K.done) < 1e-6, 'the board shows the same time as the game');
  await assert.rejects(ask(rep, { score: score + 1, stats })); await assert.rejects(ask(rep, { score, stats: { lap: 9 } })); await assert.rejects(ask(rep, undefined, 'a'.repeat(32))); await assert.rejects(ask({ ...rep, n: rep.n - 60 })); await assert.rejects(ask({ ...rep, dog: 99 }));
  const other = await V.verify({ board: C.id, seed, replay: { ...rep, dog: (n + 4) % 15 } }); assert(!other.finished || other.score !== score, 'another dog is another run'); const more = await encodeReplay({ board: C.id, seed, dog: n, cls: n % 3, inputs: [...tape, tape[0]] }); assert(!(await V.verify({ board: C.id, seed, replay: more })).finished);
  console.log(C.id, K.done.toFixed(2), 's,', rep.u.length, 'characters');
}));
