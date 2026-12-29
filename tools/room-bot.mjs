// Test players for a room: node tools/room-bot.mjs <CODE> [how many] [seconds] [extra lag ms]. Local server by default (SERVER=wss://… for another).
import { loadTrack } from '../js/track.js';
import { packInput, hashRace } from '../js/sim.js';
import { NetRace, cleanCode, ROOM_RULES } from '../js/net.js';
const code = cleanCode(process.argv[2]), n = +process.argv[3] || 1, secs = +process.argv[4] || 600, lag = +process.argv[5] || 0, server = process.env.SERVER || 'ws://localhost:8788', origin = process.env.ORIGIN || 'http://localhost:8020', NAMES = ['Biscuit', 'Waffles', 'Pickles', 'Gravy', 'Noodle', 'Tater', 'Mabel'];
const drive = (T, K, k) => { const j = (K.i + 5 + Math.floor(Math.max(0, K.v) * .25)) % T.n, p = T.pos(j, T.line[j] * .7), e = Math.atan2(p.x - K.x, p.z - K.z) - K.hd, err = Math.atan2(Math.sin(e), Math.cos(e)); return packInput({ steer: -err * 3, gas: 1, brake: 0, drift: Math.abs(err) > .3, item: Math.floor(Date.now() / 1500 + k) % 3 === 0, gear: 0 }); };
for (let k = 0; k < n; k++) {
  const ws = new WebSocket(`${server}/r/${code}?key=ROOMBOT${process.pid}XXXXXXXXXX${k}`, { headers: { origin } }), later = f => (lag ? setTimeout(f, lag) : f()), send = m => later(() => ws.readyState === 1 && ws.send(JSON.stringify(m))); let id = 0, net = null, q = [], off = 0, best = 1e9, done = null;
  ws.onopen = () => { send({ t: 'h', n: NAMES[k % 7], dog: (k * 3 + 2) % 15, kart: (k + 2) % 6, tune: (k * 7 + 5) % 27, v: ROOM_RULES }); setInterval(() => { send({ t: 'c', c: performance.now() }); }, 700); };
  ws.onmessage = e => later(async () => { const m = JSON.parse(e.data); if (m.t === 'you') id = m.id; else if (m.t === 'c') { const t = performance.now(); if (t - m.c < best) { best = t - m.c; off = m.s - (m.c + t) / 2; } } else if (m.t === 'go') { q = []; net = null; done = null; const T = loadTrack((await import(`../js/tracks/${m.course}.js`)).default); net = new NetRace(T, m, m.grid.findIndex(g => g.id === id), { now: () => performance.now() + off, send, perf: () => performance.now() }); } else if (m.t === 'stop') net = null; else if (m.t !== 'who') q.push(m); });
  ws.onclose = e => console.log(NAMES[k % 7], 'closed', e.code, e.reason); ws.onerror = e => console.log('error', e.message);
  setInterval(() => { if (!net) return; for (const m of q.splice(0)) net.take(m); net.frame(drive(net.T, net.shown.karts[net.slot], k)); if (net.ended && !done) { done = 1; const S = net.sure; console.log(NAMES[k % 7], 'finished', S.karts[net.slot].place, 'race', hashRace(S), 'differs:', net.split); } }, 16);
}
setTimeout(() => process.exit(), secs * 1000);
