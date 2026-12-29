// Online saves: keeps this device's progress in step with the player's other devices, through saves/ (a small Cloudflare Worker).
// Off until the player turns it on. The game never waits for it: everything is saved on the device first and sent when there is a connection.
const LIVE = 'https://dogkart-saves.sfailla.workers.dev';                                                          // the save server's address, https://…; empty = not online yet, and online saves stay hidden
const local = typeof location !== 'undefined' && location.hostname === 'localhost';
export const SAVES = local ? 'http://localhost:8789' : LIVE;
const hex = b => Array.from(new Uint8Array(b), v => v.toString(16).padStart(2, '0')).join(''), sha = async t => hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t))), b64 = t => btoa(String.fromCharCode(...new TextEncoder().encode(t)));
class Refused extends Error { constructor(status, text) { super(text); this.status = status; } }

/** io: { get(), set(token | ''), pack() -> save, take(save), change() }. state: 'off' | 'busy' | 'ok' | 'away' (no connection) */
export class Cloud {
  constructor(io, server = SAVES, get = (...a) => fetch(...a)) { Object.assign(this, { io, server, get, state: io.get() ? 'busy' : 'off', devices: 0, nostr: false, busy: null, again: false, timer: 0 }); }
  get on() { return !!this.io.get(); }
  to(state) { this.state = state; this.io.change(); }
  async call(path, body = {}, auth) {
    const text = JSON.stringify(body), h = { 'Content-Type': 'application/json' }; if (auth) h.Authorization = await auth(this.server + path, text);
    let r; try { r = await this.get(this.server + path, { method: 'POST', body: text, headers: h, credentials: 'omit', cache: 'no-store', signal: AbortSignal.timeout(12000) }); } catch { throw new Refused(0, 'No connection. Try again in a moment.'); }
    let j = {}; try { j = await r.json(); } catch { /* not ours */ } if (!r.ok) throw new Refused(r.status, typeof j.error === 'string' ? j.error.slice(0, 160) : 'The save server had a problem. Try again in a moment.'); return j;
  }
  mine = () => 'Save ' + this.io.get();
  /** Soon, not now: a race or a purchase often comes with others. */
  soon(ms = 1500) { if (!this.on || !this.server) return; clearTimeout(this.timer); this.timer = setTimeout(() => this.sync(), ms); }
  /** Sends what is here and takes in what the other devices did. Never throws. */
  sync() {
    if (!this.on || !this.server) return Promise.resolve(); if (this.busy) { this.again = true; return this.busy; }
    const token = this.io.get(); clearTimeout(this.timer);
    this.busy = this.call('/sync', { data: this.io.pack() }, this.mine).then(j => { if (this.io.get() !== token) return; this.devices = j.devices | 0; this.nostr = !!j.nostr; this.io.take(j.data); this.to('ok'); },
      e => { if (this.io.get() !== token) return; if (e.status === 401) { this.io.set(''); this.ended = true; this.to('off'); } else { this.to('away'); this.soon(60000); } })
      .finally(() => { this.busy = null; if (this.again) { this.again = false; this.soon(100); } }); return this.busy;
  }
  async settle(token) { const old = this.on && this.io.get() !== token ? this.mine() : ''; await this.busy; this.io.set(token); this.ended = false; await this.sync(); if (old && this.state === 'ok') this.call('/leave', {}, () => old).catch(() => {}); }
  async start() { await this.settle((await this.call('/new', { data: this.io.pack() })).token); }
  /** A code for another device: { code, until } */
  pair() { return this.call('/pair', {}, this.mine); }
  async join(code) { await this.settle((await this.call('/join', { code })).token); }
  /** Ties the save to a Nostr account, or finds the save that already is. The key stays in the player's signer; it only signs this one request. */
  async signIn(signer) {
    const j = await this.call('/nostr', { token: this.io.get() || '', data: this.io.pack() }, async (u, text) => 'Nostr ' + b64(JSON.stringify(await signer.sign({ kind: 27235, created_at: Math.floor(Date.now() / 1000), tags: [['u', u], ['method', 'POST'], ['payload', await sha(text)]], content: '' }))));
    await this.settle(j.token); return j.found;
  }
  /** Stops here; the save and the other devices carry on. */
  async leave() { await this.call('/leave', {}, this.mine).catch(e => { if (e.status !== 401) throw e; }); this.io.set(''); this.to('off'); }
  /** Deletes the online save for every device. What is on each device stays there. */
  async wipe() { await this.call('/wipe', {}, this.mine).catch(e => { if (e.status !== 401) throw e; }); this.io.set(''); this.to('off'); }
}
/** Tells a device code (8) from a progress code (26). */
export const tidy = t => String(t).toUpperCase().replace(/[^0-9A-Z]/g, '');
