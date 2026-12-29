// Whole online races between simulated phones: slow lines, jitter, dropped lines, a hidden tab, a late loader. node tests/net.test.mjs [scene]
import assert from 'node:assert/strict';
import { loadTrack } from '../js/track.js';
import { packInput, hashRace } from '../js/sim.js';
import { NetRace } from '../js/net.js';
import { RoomCore } from '../rooms/src/core.js';
const T = loadTrack((await import('../js/tracks/springlake.js')).default);
const bot = (K, seed, t) => { const j = (K.i + 5 + Math.floor(Math.max(0, K.v) * .25)) % T.n, p = T.pos(j, T.line[j] * .7), e = Math.atan2(p.x - K.x, p.z - K.z) - K.hd, err = Math.atan2(Math.sin(e), Math.cos(e)); return packInput({ steer: Math.max(-1, Math.min(1, -err * 3 + Math.sin(t / 700 + seed) * .25)), gas: 1, brake: 0, drift: Math.abs(err) > .3, item: Math.floor(t / 1500 + seed) % 3 === 0, gear: 0 }); };
const SCENES = {
  good: { tune: true, n: 3, lag: [15, 25, 30], jit: 8 },
  phones: { n: 8, lag: [30, 60, 90, 120, 45, 70, 150, 25], jit: 45, laps: 1 },
  bad: { n: 4, lag: [40, 200, 80, 350], jit: 150, laps: 2 },
  drops: { n: 4, lag: [30, 50, 80, 40], jit: 25, laps: 2, at: { 12000: s => s.cut(1), 13500: s => s.join(1), 20000: s => { s.C[2].hidden = true; }, 27000: s => { s.C[2].hidden = false; }, 30000: s => s.cut(3) } },
  late: { n: 3, lag: [30, 50, 80], jit: 20, laps: 1, load: [0, 9000, 0] },
  alone: { n: 1, lag: [40], jit: 10, laps: 1, at: { 15000: s => s.cut(0), 17000: s => s.join(0) } },
};
function play(name, o) {
  let now = 1e6, seq = 0; const Q = [], at = (t, f) => { Q.push([t, seq++, f]); }, socks = []; let rs = 7; const random = n => { rs = (Math.imul(rs, 1103515245) + 12345) >>> 0; return Math.floor(rs / 4294967296 * n); }, rand = () => random(1e6) / 1e6;
  const R = new RoomCore(() => socks.filter(s => s.readyState === 1), () => now, random), C = [], stat = { redo: 0, shift: 0, far: 0, msgs: 0 };
  const S = { C, cut: i => { const c = C[i]; c.sock.dead = true; c.up = false; const w = c.sock; at(now + 400, () => { R.drop(w); w.readyState = 3; }); },
    join: i => { const c = C[i], w = { readyState: 1, att: null, dead: false, q: 0, p: 0, serializeAttachment(a) { this.att = JSON.stringify(a); }, deserializeAttachment() { return this.att && JSON.parse(this.att); }, close() { this.readyState = 3; }, send(s) { this.q = Math.max(this.q, now + o.lag[i] + rand() * o.jit); at(this.q, () => { if (!this.dead) c.take(JSON.parse(s)); }); } }; socks.push(w); c.sock = w; c.up = true; R.enter(w, 'PLAYERKEY' + i); c.send({ t: 'h', n: 'P' + i, dog: i, tune: 5 + i * 9, v: 3 }); } };
  for (let i = 0; i < o.n; i++) { const c = { id: 0, queue: [], net: null, hidden: false, off: (rand() - .5) * 16,
    send(m) { const w = c.sock; if (w.dead) return; stat.msgs++; w.p = Math.max(w.p, now + o.lag[i] + rand() * o.jit); at(w.p, () => { if (w.readyState === 1) R.message(w, JSON.stringify(m)); }); },
    start(go) { c.net = new NetRace(T, go, go.grid.findIndex(g => g.id === c.id), { now: () => now + c.off, send: m => c.send(m), laps: o.laps || 3, perf: () => (c.p = (c.p || 0) + 1), nudge: (k, x, y, z) => { stat.shift += Math.hypot(x, z); stat.redo++; if (Math.hypot(x, z) > 3) stat.far++; } }); },
    take(m) { if (m.t === 'you') c.id = m.id; else if (m.t === 'go') { c.ready = now + (o.load?.[i] || 300); c.go = m; c.queue = []; } else if (m.t === 'log') { if (m.first) { if (c.net) c.net.reset(); c.queue = []; } c.queue.push(...m.L); } else if ('iagokgonex'.includes(m.t) || m.t === 'ok') c.queue.push(m); },
    frame() { if (c.hidden) return; if (!c.net && c.go && now >= c.ready) c.start(c.go); if (!c.net) return; for (const m of c.queue.splice(0)) c.net.take(m); const K = c.net.shown.karts[c.net.slot]; c.net.frame(bot(K, i, now)); } }; C.push(c); S.join(i); }
  const evs = Object.entries(o.at || {}).map(([t, f]) => [now + 2000 + +t, f]); at(now + 1500, () => { C[0].send({ t: 'set', course: 'springlake', cls: 1, tune: !!o.tune }); C[0].send({ t: 'go' }); }); const t0 = performance.now(), stopAt = now + 420e3; let f = 0;
  for (; now < stopAt; now += 1000 / 60) { Q.sort((a, b) => a[0] - b[0] || a[1] - b[1]); while (Q.length && Q[0][0] <= now) Q.shift()[2](); for (const e of evs) if (e[1] && e[0] <= now) { const g = e[1]; e[1] = null; g(S); } C.forEach(c => c.frame()); f++; if (evs.every(e => !e[1]) && C.every(c => !c.up || c.net?.ended)) break; }
  for (const q of Q.splice(0).sort((a, b) => a[0] - b[0])) q[2]();
  const L = C.filter(c => c.up); for (const c of L) { assert(c.net.ended, `${name}: racer ${c.id} never finished (sure ${c.net.sure.tick}, shown ${c.net.shown.tick})`); assert.equal(c.net.split, 0); assert.equal(hashRace(c.net.sure), hashRace(L[0].net.sure), name + ': races differ'); }
  const G = L[0].net.sure, ms = (performance.now() - t0) / f / C.length; console.log(name.padEnd(7), `${o.n} racers, race ${G.t.toFixed(0)} s, places ${C.map(c => G.karts[C[0].net.slot === undefined ? 0 : L[0].net.go.grid.findIndex(g => g.id === c.id)]?.place).join(' ')}, corrections ${(stat.shift / Math.max(1, stat.redo) * 100).toFixed(0)} cm average, over 3 m: ${(stat.far / Math.max(1, stat.redo) * 100).toFixed(1)}%, ${ms.toFixed(2)} ms a frame, ${(stat.msgs / C.length / (f / 60)).toFixed(0)} messages/s each`); return { C, G, L, R };
}
const only = process.argv[2]; for (const [n, o] of Object.entries(SCENES)) if (!only || n === only) { const { L, C, R } = play(n, o);
  if (n === 'drops') { assert(L.length === 3); const c = L[0].net; assert(c.ctl[c.go.grid.findIndex(g => g.id === C[1].id)].at(-1)[1], 'the one who came back should be driving'); assert(c.ctl[c.go.grid.findIndex(g => g.id === C[2].id)].length >= 3, 'the hidden one should lose and regain the wheel'); assert(!c.ctl[c.go.grid.findIndex(g => g.id === C[3].id)].at(-1)[1], 'the one who left is driven by the computer'); }
  if (n === 'good') assert.deepEqual(L[0].net.go.grid.filter(g => g.id).map(g => g.tune).sort((x, y) => x - y), [5, 14, 23]); else assert(L[0].net.go.grid.every(g => g.tune === 0), 'a stock room let parts in'); if (n === 'good') assert(L.every(c => c.net.ctl.every(q => q.length === 1)), 'nobody should lose the wheel on a good line'); assert(R.race.over); }
