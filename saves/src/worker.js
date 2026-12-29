/* Dog Kart saves: a Cloudflare Worker (README.md). core.js says what it does; this file is only the door. */
import { DurableObject } from 'cloudflare:workers';
import { Vault, handle, No, MAX_BODY } from './core.js'; import { whoSigned } from './auth.js';

export class Save extends DurableObject {
  constructor(ctx, env) { super(ctx, env); this.v = new Vault(ctx.storage); }
  run(what, ...args) { return this.v[what](...args); }
  alarm() { return this.v.take(); }                                       /* a device code nobody used */
}
const at = env => name => { const o = env.SAVES.getByName(name); return new Proxy({}, { get: (_, what) => (...args) => o.run(what, ...args) }); };
const LIMITS = { '/new': 'NEW', '/join': 'TRY', '/nostr': 'TRY' };

export default {
  async fetch(req, env) {
    const u = new URL(req.url), from = req.headers.get('Origin') || '', ok = env.ALLOWED_ORIGINS.split(',').map(s => s.trim()).includes(from), h = { Vary: 'Origin', 'Cache-Control': 'no-store', ...(ok ? { 'Access-Control-Allow-Origin': from } : {}) };
    if (u.pathname === '/' && req.method === 'GET') return new Response('Dog Kart saves', { headers: h }); if (!ok) return new Response('Not from here', { status: 403, headers: h });
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: { ...h, 'Access-Control-Allow-Methods': 'POST', 'Access-Control-Allow-Headers': 'Content-Type, Authorization', 'Access-Control-Max-Age': '86400' } });
    const say = (o, status = 200) => Response.json(o, { status, headers: h });
    try {
      if (req.method !== 'POST') throw new No(405, 'Not found.'); const key = req.headers.get('CF-Connecting-IP') || 'local';
      for (const n of ['ANY', LIMITS[u.pathname]]) if (n && env[n] && !(await env[n].limit({ key })).success) throw new No(429, 'Too many tries. Wait a minute.');
      if (+req.headers.get('Content-Length') > MAX_BODY) throw new No(413, 'Too much data.');
      return say(await handle({ path: u.pathname, url: u.origin + u.pathname, auth: req.headers.get('Authorization') || '', text: await req.text(), at: at(env), whoSigned }));
    } catch (e) { if (e instanceof No) return say({ error: e.message }, e.status); console.error(e); return say({ error: 'The save server had a problem. Try again in a moment.' }, 500); }
  },
};
