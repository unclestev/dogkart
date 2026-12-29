/* What a Dog Kart room does, with nothing from Cloudflare in it, so it can be tested (tests/rooms.test.mjs).
   Rooms follow the pattern of explorer3D's rooms: private, joined by code, nothing saved, every message rebuilt field by field.

   The server never runs the race. Every device runs the same repeatable race (js/sim.js); the server passes on everybody's steering, in one
   order for all, and decides the only thing devices could disagree about: from which tick a lost player is driven by the computer.

   Players send  h {n,dog,kart,tune,v}   set {course,cls,tune}*   go*   stop*   i {r,f,u:[…]}   back {r}   end {r}   x {r,k,h}   c {c}        (* host only)
   Players get   you {id,max}  who {list,host,set,race}  go {…}  i {s,f,u}  a {k}  gone {s,k}  ok {s,k}  log {go,L,more}  stop {}  no {why}  x {s,k,h}  c {c,s} */
export const MAX_PLAYERS = 8, MAX_BYTES = 1000, DOG_COUNT = 15, TUNE_COUNT = 27, COURSE_IDS = ['springlake', 'addison', 'bensenville', 'oswego', 'yorkville', 'lakeshore'];
export const TICKS = 60, LAG = 110, SETTLE = 200, LEAD = 2500, RETURN = 45;
const PER_SEC = 30, BURST = 90, MAX_IN = 60, LIMIT = 15 * 60 * TICKS;

export const CODE = /^[A-HJ-NP-Z2-9]{8}$/;                      /* no I, O, 0 or 1 */
export const okOrigin = (origin, allowed) => !!origin && String(allowed || '').split(',').map(s => s.trim()).filter(Boolean).includes(origin);
const int = (v, lo, hi) => Number.isInteger(v) && v >= lo && v <= hi ? v : null;
export function cleanName(v) {
  const s = String(typeof v === 'string' ? v : '').normalize('NFC').replace(/[\p{C}\p{Zl}\p{Zp}<>&"'`\\]/gu, '').replace(/\s+/g, ' ').trim();
  return Array.from(s).slice(0, 14).join('') || 'Racer';
}
const cleanSet = m => ({ course: COURSE_IDS.includes(m?.course) ? m.course : COURSE_IDS[0], cls: int(m?.cls, 0, 2) ?? 0, tune: m?.tune === true });      /* tune: may karts have parts on (js/tune.js), or is everybody stock? */

/* sockets(): the room's open sockets. Who somebody is hangs on their socket, which outlives a nap of the server; the race itself is only in memory. */
export class RoomCore {
  constructor(sockets, now, random) { this.sockets = sockets; this.now = now || Date.now; this.random = random || (n => { const a = crypto.getRandomValues(new Uint32Array(1)); return a[0] % n; }); this.rate = new WeakMap(); this.race = null; }
  who(ws) { try { return ws.deserializeAttachment() || null; } catch { return null; } }
  save(ws, a) { try { ws.serializeAttachment(a); } catch { /* closed */ } }
  list() { return this.sockets().filter(ws => { const a = this.who(ws); return ws.readyState === 1 && a && !a.gone; }); }
  send(ws, o) { try { ws.send(typeof o === 'string' ? o : JSON.stringify(o)); } catch { /* closed meanwhile */ } }
  tell(o, not) { const s = JSON.stringify(o); for (const ws of this.list()) if (ws !== not) this.send(ws, s); return s; }
  host() { let b = null; for (const ws of this.list()) { const a = this.who(ws); if (a.h && (!b || a.seq < b.seq)) b = { ws, seq: a.seq, a }; } return b; }
  full(key) { return this.list().filter(ws => this.who(ws).key !== key).length >= MAX_PLAYERS ? 'full' : null; }
  running() { return !!this.race && !this.race.over && this.clock() < LIMIT; }

  enter(ws, key) {
    const old = this.list().find(o => this.who(o).key === key), was = old && this.who(old);      /* the same player back after a dropped line: takes their own place */
    if (old) { this.drop(old, true); try { old.close(4001, 'replaced'); } catch { /* gone already */ } }
    const L = this.list().map(o => this.who(o)); if (!L.length && this.race && !this.race.slots.some(s => s.key === key)) this.race = null; let id = 1;      /* nobody of the old race is left */
    while (L.some(a => a.id === id)) id++;
    this.save(ws, { id: was ? was.id : id, key, seq: was ? was.seq : Math.max(0, ...L.map(a => a.seq)) + 1, h: null, set: was ? was.set : null });
    this.send(ws, { t: 'you', id: was ? was.id : id, max: MAX_PLAYERS });
  }
  roster() { const H = this.host(), L = this.list().map(ws => this.who(ws)).filter(a => a.h).sort((a, b) => a.seq - b.seq); this.tell({ t: 'who', list: L.map(a => ({ id: a.id, n: a.h.n, dog: a.h.dog, kart: a.h.kart || 0, v: a.h.v })), host: H ? H.a.id : 0, set: cleanSet(H?.a.set), race: this.running() }); }

  allow(ws) { const t = this.now(), r = this.rate.get(ws) || { n: BURST, t, bad: 0 }; r.n = Math.min(BURST, r.n + (t - r.t) / 1000 * PER_SEC); r.t = t; this.rate.set(ws, r);
    if (r.n >= 1) { r.n--; return true; } if (++r.bad > 300) { try { ws.close(4008, 'too much'); } catch { /* closed */ } } return false; }

  message(ws, raw) {
    const a = this.who(ws); if (!a || a.gone || typeof raw !== 'string' || raw.length > MAX_BYTES || !this.allow(ws)) return;
    let m; try { m = JSON.parse(raw); } catch { return; } if (!m || typeof m !== 'object') return;
    const R = this.race, slot = R ? R.slots.findIndex(s => s.key === a.key) : -1, mine = R && m.r === R.r && slot >= 0 ? R.slots[slot] : null;
    if (m.t === 'c') { if (typeof m.c === 'number' && Number.isFinite(m.c)) this.send(ws, { t: 'c', c: m.c, s: this.now() }); return; }
    if (m.t === 'h') {
      const first = !a.h; a.h = { n: cleanName(m.n), dog: int(m.dog, 0, DOG_COUNT - 1) ?? 0, kart: int(m.kart, 0, 31) ?? 0, tune: int(m.tune, 0, TUNE_COUNT - 1) ?? 0, v: int(m.v, 0, 1e6) ?? 0 }; this.save(ws, a); this.roster();
      if (first && slot >= 0 && !R.over) this.replay(ws); return;
    }
    if (!a.h) return;
    if (m.t === 'i') { if (mine && mine.live) this.input(ws, slot, mine, m); return; }
    if (m.t === 'back') { if (mine && !mine.live && !R.over) this.back(slot, mine); return; }
    if (m.t === 'x') { const k = int(m.k, 0, LIMIT), h = int(m.h, -2147483648, 2147483647); if (mine && k !== null && h !== null) this.tell({ t: 'x', s: slot, k, h }, ws); return; }
    if (m.t === 'end') { if (mine && !R.over && R.max > SETTLE) { R.over = true; R.log = []; this.roster(); } return; }
    if (this.host()?.ws !== ws) return;
    if (m.t === 'set') { a.set = cleanSet(m); this.save(ws, a); this.roster(); }
    else if (m.t === 'go') this.go(ws, a);
    else if (m.t === 'stop' && this.running()) { this.race = null; this.tell({ t: 'stop' }); this.roster(); }
  }

  go(ws, a) {
    if (this.running()) return; const P = this.list().map(w => this.who(w)).filter(p => p.h);
    if (P.some(p => p.h.v !== P[0].h.v)) { this.send(ws, { t: 'no', why: 'version' }); return; }
    const shuffle = L => { for (let i = L.length - 1; i > 0; i--) { const j = this.random(i + 1); [L[i], L[j]] = [L[j], L[i]]; } return L; };
    const spare = shuffle(Array.from({ length: DOG_COUNT }, (_, i) => i).filter(d => !P.some(p => p.h.dog === d))), set = cleanSet(a.set), S = P.map(p => ({ key: p.key, id: p.id, n: p.h.n, dog: p.h.dog, kart: p.h.kart || 0, tune: set.tune ? p.h.tune || 0 : 0, live: true, last: -1 }));
    while (S.length < MAX_PLAYERS) S.push({ key: null, id: 0, n: '', dog: spare.pop(), kart: 0, tune: 0, live: false, last: -1 }); shuffle(S);
    const seed = Array.from({ length: 4 }, () => this.random(4294967296).toString(16).padStart(8, '0')).join('');
    this.race = { r: 1 + this.random(1e9), slots: S, at: this.now() + LEAD, max: -1, over: false, log: [] };
    this.race.go = { t: 'go', r: this.race.r, seed, at: this.race.at, ...set, grid: S.map(s => ({ id: s.id, n: s.n, dog: s.dog, kart: s.kart, tune: s.tune })) };
    this.tell(this.race.go); this.roster();
  }
  clock() { return Math.floor((this.now() - this.race.at) / 1000 * TICKS); }
  input(ws, slot, s, m) {
    const R = this.race, u = m.u; let f = int(m.f, 0, LIMIT); if (f === null || !Array.isArray(u) || !u.length || u.length > MAX_IN || u.some(v => int(v, 0, 4194303) === null)) return;
    const skip = s.last + 1 - f; if (skip < 0 || skip >= u.length) return; const v = skip ? u.slice(skip) : u; f += skip;      /* no holes, nothing twice */
    if (f + v.length > this.clock() + 180) return;                                                                          /* from the future */
    s.last = f + v.length - 1; R.max = Math.max(R.max, s.last); if (!R.over) R.log.push(this.tell({ t: 'i', s: slot, f, u: v }, ws)); else this.tell({ t: 'i', s: slot, f, u: v }, ws);
    this.send(ws, { t: 'a', k: s.last });
    if (R.max > SETTLE) R.slots.forEach((o, i) => { if (o.live && R.max - o.last > LAG) this.lose(i, o); });
  }
  lose(slot, s) { s.live = false; this.race.log.push(this.tell({ t: 'gone', s: slot, k: s.last + 1 })); }
  back(slot, s) { const R = this.race, k = Math.max(R.max, this.clock(), s.last) + RETURN; s.live = true; s.last = k - 1; R.max = Math.max(R.max, 0); R.log.push(this.tell({ t: 'ok', s: slot, k })); }
  /* the whole race so far, for somebody whose line dropped: their device runs it again from the start in a moment */
  replay(ws) { const L = this.race.log, N = 400; for (let i = 0; i === 0 || i < L.length; i += N) this.send(ws, `{"t":"log","go":${JSON.stringify(this.race.go)},"first":${i === 0},"more":${i + N < L.length},"L":[${L.slice(i, i + N).join(',')}]}`); }

  drop(ws, quiet) {
    const a = this.who(ws); if (!a || a.gone) return; a.gone = true; this.save(ws, a); const R = this.race, i = R ? R.slots.findIndex(s => s.key === a.key) : -1;
    if (i >= 0 && R.slots[i].live) this.lose(i, R.slots[i]);
    if (!quiet) this.roster();
  }
}
