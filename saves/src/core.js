// What the save server does with a save, a device code and a Nostr link, without anything of Cloudflare in it (tests/saves.test.mjs).
// `s` is a Durable Object's storage: get, put, deleteAll, setAlarm. One object per save, per code and per Nostr account.
import { cleanSave, mergeSave } from '../../js/save.js';
export const MAX_DEVICES = 10, CODE_MS = 10 * 60000, MAX_BODY = 16384, ABC = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ', CODE = /^[2-9A-HJ-NP-Z]{8}$/, TOKEN = /^([0-9a-f]{32})\.([0-9a-f]{64})$/;
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

export class Vault {
  constructor(s, now = () => Date.now()) { this.s = s; this.now = now; }
  // ---- a save: { data, devices: [{ h: fingerprint of the device's token, at: last seen }], pk: Nostr account or '' } ----
  async open(h) { const v = await this.s.get('save'), d = v?.devices.find(q => q.h === h); return d ? { v, d } : null; }
  async create(h, data) { if (await this.s.get('save')) return false; await this.s.put('save', { data: cleanSave(data, this.now()), devices: [{ h, at: this.now() }], pk: '' }); return true; }
  /** One more device; the one unseen the longest makes room when there are too many. */
  async addDevice(h) { const v = await this.s.get('save'); if (!v) return false; v.devices.push({ h, at: this.now() }); while (v.devices.length > MAX_DEVICES) v.devices.splice(v.devices.reduce((o, d, i) => (d.at < v.devices[o].at ? i : o), 0), 1); await this.s.put('save', v); return true; }
  async sync(h, data) {
    const o = await this.open(h); if (!o) return null; const { v, d } = o, next = mergeSave(v.data, cleanSave(data, this.now()));
    if (!same(next, v.data) || this.now() - d.at > 86400000) { v.data = next; d.at = this.now(); await this.s.put('save', v); } return { data: next, devices: v.devices.length, nostr: !!v.pk };
  }
  async knows(h) { return !!(await this.open(h)); }
  /** Returns the Nostr account that was tied to it before, if any. */
  async tie(h, pk) { const o = await this.open(h); if (!o) return ''; const was = o.v.pk; o.v.pk = pk; await this.s.put('save', o.v); return was === pk ? '' : was; }
  /** Nobody could ever reach a save without devices and without an account, so it goes. */
  async leave(h) { const o = await this.open(h); if (!o) return false; o.v.devices = o.v.devices.filter(q => q !== o.d); if (o.v.devices.length || o.v.pk) await this.s.put('save', o.v); else await this.s.deleteAll(); return true; }
  async wipe(h) { const o = await this.open(h); if (!o) return null; await this.s.deleteAll(); return { pk: o.v.pk }; }
  // ---- a device code: works once, for ten minutes ----
  async offer(id) { if (await this.s.get('pair')) return 0; const until = this.now() + CODE_MS; await this.s.put('pair', { id, until }); await this.s.setAlarm?.(until + 1000); return until; }
  async take() { const p = await this.s.get('pair'); if (!p) return ''; await this.s.deleteAll(); return p.until > this.now() ? p.id : ''; }
  // ---- a Nostr account: which save is mine? ----
  async mine() { return (await this.s.get('nostr')) || ''; }
  async point(id) { await this.s.put('nostr', id); }
  async forget(id) { if ((await this.s.get('nostr')) === id) await this.s.deleteAll(); }
}

export class No extends Error { constructor(status, text) { super(text); this.status = status; } }
const hex = b => Array.from(new Uint8Array(b), v => v.toString(16).padStart(2, '0')).join(''), rnd = n => hex(crypto.getRandomValues(new Uint8Array(n)));
export const sha = async t => hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t)));
const fresh = async id => { const secret = rnd(32); return { token: id + '.' + secret, h: await sha(secret) }; };
const GONE = 'This device is not linked to a save.';

/** One request. at(name) -> the Vault of that name; whoSigned(header, url, text) -> the Nostr account that signed it, or throws. */
export async function handle({ path, url, auth = '', text, at, whoSigned }) {
  if (text.length > MAX_BODY) throw new No(413, 'Too much data.'); let body; try { body = JSON.parse(text); } catch { throw new No(400, 'Bad request.'); } if (!body || typeof body !== 'object') throw new No(400, 'Bad request.');
  const who = async t => { const m = TOKEN.exec(String(t || '')); return m ? { id: m[1], h: await sha(m[2]) } : null; }, need = async () => { const w = await who(/^Save (.+)$/.exec(auth)?.[1]); if (!w) throw new No(401, GONE); return w; };
  const make = async () => { const id = rnd(16), f = await fresh(id); await at('save:' + id).create(f.h, body.data); return { id, ...f }; }, enter = async id => { const f = await fresh(id); return (await at('save:' + id).addDevice(f.h)) ? f.token : ''; };
  switch (path) {
    case '/new': return { token: (await make()).token };
    case '/sync': { const w = await need(), r = await at('save:' + w.id).sync(w.h, body.data); if (!r) throw new No(401, GONE); return r; }
    case '/pair': { const w = await need(); if (!(await at('save:' + w.id).knows(w.h))) throw new No(401, GONE); for (let i = 0; i < 4; i++) { const code = Array.from(crypto.getRandomValues(new Uint8Array(8)), b => ABC[b & 31]).join(''), until = await at('pair:' + code).offer(w.id); if (until) return { code, until }; } throw new No(503, 'Try again.'); }
    case '/join': { const code = String(body.code || ''); if (!CODE.test(code)) throw new No(400, 'That code does not look right.'); const id = await at('pair:' + code).take(), token = id && await enter(id); if (!token) throw new No(404, 'That code is wrong or too old. Make a new one on your other device.'); return { token }; }
    case '/nostr': {
      const pk = await whoSigned(auth, url, text), link = at('nostr:' + pk), w = await who(body.token), mine = w && await at('save:' + w.id).knows(w.h), id = await link.mine();
      if (id && mine && id === w.id) return { token: body.token, found: false }; if (id) { const token = await enter(id); if (token) return { token, found: true }; }
      const n = mine ? { ...w, token: body.token } : await make(); await link.point(n.id); const was = await at('save:' + n.id).tie(n.h, pk); if (was) await at('nostr:' + was).forget(n.id); return { token: n.token, found: false };
    }
    case '/leave': { const w = await need(); if (!(await at('save:' + w.id).leave(w.h))) throw new No(401, GONE); return { ok: true }; }
    case '/wipe': { const w = await need(), r = await at('save:' + w.id).wipe(w.h); if (!r) throw new No(401, GONE); if (r.pk) await at('nostr:' + r.pk).forget(w.id); return { ok: true }; }
  }
  throw new No(404, 'Not found.');
}
