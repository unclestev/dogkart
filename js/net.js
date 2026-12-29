// Online races. Every device runs the same repeatable race; only steering travels. Two copies are kept:
//   sure:  as far as everybody's steering is known. The same on every device.
//   shown: from there up to now, guessing that the others keep steering as they did. A wrong guess is redone from `sure`.
// NetRace has no socket, clock or page in it (tests/net.test.mjs). Room is the line to the server (rooms/README.md).
import { createRace, step, copyRace, hashRace, packInput, IDLE, TICK, RULES } from './sim.js';

/** What everybody in a room must share: the race rules and the numbers in tune.js. Bump the last part when only those change. */
export const ROOM_RULES = +RULES * 100 + 1;
const COAST = packInput({ steer: 0, gas: 1, brake: 0 }), CHECK = 600, CHUNK = 60;
export class NetRace {
  /** go: the server's start message; slot: my place in go.grid; now(): the server's clock in ms; send(msg); perf(): ms, for the time budget */
  constructor(T, go, slot, { now, send, perf = () => 0, laps, before = () => {}, nudge = () => {} }) {
    Object.assign(this, { T, go, slot, now, send, perf, laps, before, nudge }); this.shown = this.fresh(); this.hashes = new Map(); this.theirs = []; this.reset();
  }
  fresh() { return createRace(this.T, this.go.seed, this.go.grid.map(g => ({ dog: g.dog, human: g.id > 0, tune: g.tune })), { cls: this.go.cls, laps: this.laps, wait: 45 }); }
  reset() {
    this.sure = this.fresh(); this.inp = this.go.grid.map(() => []); this.last = this.go.grid.map(() => -1); this.ctl = this.go.grid.map(g => [[0, g.id > 0]]);
    this.sent = 0; this.dirty = true; this.asked = 0; this.fired = new Map(); this.events = []; this.catching = false; this.ended = false; this.split = 0; this.redone = -9;
  }
  human(s, t) { const c = this.ctl[s]; let i = c.length - 1; while (i > 0 && c[i][0] > t) i--; return c[i][1]; }
  live(s) { return this.ctl[s].at(-1)[1]; }
  guess(s) { const l = this.last[s]; return l < 0 ? IDLE : this.inp[s][l] ?? COAST; }
  /** The tick everybody should be at. */
  target() { return Math.floor((this.now() - this.go.at) / 1000 / TICK); }

  /** How far between two ticks it is now, for smooth drawing. */
  part() { const f = (this.now() - this.go.at) / 1000 / TICK; return Math.max(0, Math.min(1, f - Math.floor(f))); }

  take(m) {
    if (m.t === 'i') {
      const s = m.s, I = this.inp[s], g = this.guess(s), mine = s === this.slot; if (m.f !== this.last[s] + 1) return;
      m.u.forEach((v, i) => { const t = m.f + i; if (t < this.shown.tick && (mine ? I[t] : g) !== v) this.dirty = true; I[t] = v; }); this.last[s] = m.f + m.u.length - 1; if (mine) this.sent = Math.max(this.sent, this.last[s] + 1);
    } else if (m.t === 'a') this.last[this.slot] = Math.max(this.last[this.slot], m.k);
    else if (m.t === 'gone') { this.ctl[m.s].push([m.k, false]); this.inp[m.s].length = Math.min(this.inp[m.s].length, m.k); if (m.k < this.shown.tick) this.dirty = true; if (m.s === this.slot) this.asked = 0; }
    else if (m.t === 'ok') { this.ctl[m.s].push([m.k, true]); this.last[m.s] = m.k - 1; if (m.k < this.shown.tick) this.dirty = true; if (m.s === this.slot) { this.sent = m.k; this.asked = 0; } }
    else if (m.t === 'x') { this.theirs.push(m); this.compare(); }
  }
  compare() { this.theirs = this.theirs.filter(m => { const h = this.hashes.get(m.k); if (h === undefined) return true; if (h !== m.h && !this.split) { this.split = m.k; console.warn('Race differs from racer', m.s, 'at tick', m.k); } return false; }); }

  run(G, mineToo) {
    const t = G.tick, I = []; G.karts.forEach((K, s) => { K.human = this.human(s, t); if (K.human) I[s] = t <= this.last[s] || (mineToo && s === this.slot) ? this.inp[s][t] ?? COAST : this.guess(s); }); step(G, I);
  }
  fire(G, now, redo) {
    for (const e of G.ev) { const id = e.type + e.k + (e.type === 'bone' || e.k < 0 ? '' : e.lap ?? e.n ?? ''), was = this.fired.get(id) ?? -999, few = e.type === 'bone' || e.k < 0;
      if (redo ? few || now - G.tick > 30 || Math.abs(G.tick - was) < 30 : Math.abs(G.tick - was) < (few ? 2 : 12)) continue; this.fired.set(id, G.tick); this.events.push(e); }
  }
  /** Once per frame. steer: my packed steering now. Returns true when `shown` moved on. */
  frame(steer) {
    const end = this.perf() + 10, S = this.sure, P = this.shown, goal = Math.max(0, this.target()); this.events = [];
    // 1. what is certain
    let lim = Infinity; this.go.grid.forEach((_, s) => { if (this.live(s)) lim = Math.min(lim, this.last[s]); }); if (lim === Infinity) lim = goal - 60; let n = 0;
    while (S.tick <= lim && !S.over) { this.run(S); if (S.tick % CHECK === 0) { const h = hashRace(S); this.hashes.set(S.tick, h); this.send({ t: 'x', r: this.go.r, k: S.tick, h }); this.compare(); } if (++n % 32 === 0 && this.perf() > end) break; }
    this.catching = S.tick <= lim - 120 && !S.over; if (this.catching) { this.dirty = true; return false; }
    if (S.over) { if (!this.ended) { this.ended = true; copyRace(P, S); this.before(); this.send({ t: 'end', r: this.go.r }); } return false; }
    // 2. my steering up to now (none while the computer drives for me)
    const me = this.slot, on = this.live(me); if (on && P.tick - this.last[me] > 240) return false;      // the line is down: wait
    if (!on && !this.asked && goal - S.tick < 200) { this.asked = 1; this.send({ t: 'back', r: this.go.r }); }
    if (P.tick >= goal && P.tick >= S.tick) return false;
    // 3. redo a wrong guess
    if ((this.dirty && (goal - this.redone >= 3 || goal < this.redone)) || P.tick < S.tick) {      // at most 20 times a second: phones have better things to do
      this.redone = goal;
      const to = P.tick, old = P.karts.map(K => [K.x, K.y, K.z, K.hd]); copyRace(P, S); this.dirty = false; const e = to - P.tick;
      while (P.tick < to && !P.over) { this.run(P, true); this.fire(P, to, true); }
      if (e >= 0) P.karts.forEach((K, i) => { const o = old[i], d = o[3] - K.hd; if (K.x !== o[0] || K.z !== o[2]) this.nudge(i, o[0] - K.x, o[1] - K.y, o[2] - K.z, Math.atan2(Math.sin(d), Math.cos(d))); });
    }
    // 4. on to now
    let moved = false; for (let q = 0; P.tick < goal && !P.over && q < 240; q++) { const t = P.tick; if (this.human(me, t) && t > this.last[me]) this.inp[me][t] ??= steer; if (goal - t <= 3) this.before(); this.run(P, true); if (goal - t < 12) this.fire(P, P.tick, false); moved = true; }
    // 5. tell the others
    if (on) while (P.tick - this.sent >= (P.over ? 1 : 4)) { const u = this.inp[me].slice(this.sent, Math.min(P.tick, this.sent + CHUNK)); if (!u.length || u.includes(undefined)) break; this.send({ t: 'i', r: this.go.r, f: this.sent, u }); this.sent += u.length; }
    return moved;
  }
}

// ---------- the line to the server ----------
const LIVE = 'wss://dogkart-rooms.sfailla.workers.dev';                                                          // the room server's address, wss://…; empty = not online yet, and Online stays hidden
const local = /^(localhost|127\.0\.0\.1)$/.test(globalThis.location?.hostname || ''), ABC = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export const SERVER = local ? 'ws://localhost:8788' : LIVE;
const rnd = n => Array.from(crypto.getRandomValues(new Uint8Array(n)), q => ABC[q % 32]).join('');
export const newCode = () => rnd(8), pretty = c => c.slice(0, 4) + '-' + c.slice(4);
/** What somebody typed or pasted, as a code, or null (a whole link works too). */
export function cleanCode(s) { s = String(s || ''); const m = /#room=([\w-]+)/.exec(s); s = (m ? m[1] : s).toUpperCase().replace(/[^A-Z0-9]/g, ''); return s.length === 8 && [...s].every(c => ABC.includes(c)) ? s : null; }
const ss = (k, v) => { try { if (v === undefined) return sessionStorage.getItem(k); if (v === null) sessionStorage.removeItem(k); else sessionStorage.setItem(k, v); } catch { /* private mode */ } return null; };
export const lastRoom = () => cleanCode(ss('dogkart-room'));
let fixedKey = null; const myKey = () => { let k = ss('dogkart-key') || fixedKey; if (!k) { k = fixedKey = rnd(24); ss('dogkart-key', k); } return k; };

/** on: { change(), go(go, first), race(m), stop(), closed(why) } */
export class Room {
  constructor(code, hello, on) { Object.assign(this, { code, hello, on, state: 'wait', id: 0, max: 8, list: [], host: 0, set: { course: 'springlake', cls: 0, tune: false }, race: false, offset: 0, pings: [], tries: 0, dead: false }); ss('dogkart-room', code); this.beat = setInterval(() => this.pulse(), 2500); this.connect(); }
  now() { return performance.now() + this.offset; }
  get isHost() { return !!this.id && this.host === this.id; }
  send(m) { if (this.sock?.readyState === 1) this.sock.send(JSON.stringify(m)); }
  ping() { this.send({ t: 'c', c: performance.now() }); }
  pulse() { const s = this.sock; if (!s || s.readyState !== 1) return; if (performance.now() - this.heard > 9000 && !document.hidden) { this.lost(); try { s.close(); } catch { /* gone */ } return; } s.send('p'); this.ping(); }
  sayHello() { this.send({ t: 'h', v: ROOM_RULES, ...this.hello() }); }
  connect() {
    clearTimeout(this.timer); if (this.dead) return; let s; try { s = this.sock = new WebSocket(`${SERVER}/r/${this.code}?key=${myKey()}`); } catch { return this.lost(); } this.heard = performance.now();
    s.onmessage = e => { if (s !== this.sock) return; this.heard = performance.now(); if (e.data === 'q') return; let m; try { m = JSON.parse(e.data); } catch { return; } this.take(m); };
    s.onclose = e => { if (s !== this.sock) return; if (e.code === 4001) return this.end('You joined this room from another window'); if (e.code === 4003) return this.end('That room is full'); this.lost(); };
  }
  lost() { this.sock = null; this.state = 'lost'; this.tries++; this.on.change(); this.timer = setTimeout(() => this.connect(), Math.min(15000, 500 * 1.8 ** this.tries) * (.8 + Math.random() * .4)); }
  take(m) {
    if (m.t === 'you') { this.id = m.id; this.max = m.max; this.state = 'on'; this.tries = 0; this.pings = []; for (let i = 0; i < 5; i++) setTimeout(() => this.ping(), i * 150); this.sayHello(); this.on.change(); }
    else if (m.t === 'c') { const t = performance.now(), rtt = t - m.c; this.pings.push([rtt, m.s - (m.c + t) / 2]); if (this.pings.length > 10) this.pings.shift(); this.offset = this.pings.reduce((a, b) => (b[0] < a[0] ? b : a))[1]; this.rtt = rtt; }
    else if (m.t === 'who') { Object.assign(this, { list: m.list, host: m.host, set: m.set, race: m.race }); this.on.change(); }
    else if (m.t === 'go') this.on.go(m); else if (m.t === 'log') { if (m.first) this.on.go(m.go, true); for (const q of m.L) this.on.race(q); }
    else if (m.t === 'stop') this.on.stop(); else if (m.t === 'no') this.on.no(m.why); else this.on.race(m);
  }
  end(why) { this.leave(); this.on.closed(why); }
  leave() { this.dead = true; clearTimeout(this.timer); clearInterval(this.beat); ss('dogkart-room', null); const s = this.sock; this.sock = null; try { s?.close(1000); } catch { /* gone */ } }
}
