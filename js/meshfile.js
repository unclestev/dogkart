// One small file per model: a JSON header, then packed arrays. Written by tools/build-*.mjs, read by the game.
// part: { name, n (vertices), ni (indices), at: [x,y,z], lo, k (position scale), paint, uv }
export function pack(meta, parts) {
  const head = { ...meta, parts: [] }, bufs = []; let off = 0;
  const put = a => { const b = new Uint8Array(a.buffer, a.byteOffset, a.byteLength), o = off; bufs.push([o, b]); off += b.length + (4 - b.length % 4) % 4; return o; };
  for (const p of parts) {
    const n = p.pos.length / 3; let m = 1e-6; for (const v of p.pos) m = Math.max(m, Math.abs(v)); const k = m / 32767, q = { name: p.name, at: p.at || [0, 0, 0], n, ni: p.idx.length, k, ...(p.extra || {}) };
    q.p = put(Int16Array.from(p.pos, v => Math.round(v / k))); q.nn = put(Int8Array.from(p.nor, v => Math.max(-127, Math.min(127, Math.round(v * 127))))); if (p.col) q.c = put(Uint8Array.from(p.col, v => Math.max(0, Math.min(255, Math.round(v * 255))))); if (p.uv) q.u = put(Uint16Array.from(p.uv, v => Math.max(0, Math.min(65535, Math.round(v * 65535)))));
    q.i = put(n > 65535 ? Uint32Array.from(p.idx) : Uint16Array.from(p.idx)); head.parts.push(q);
  }
  const J = new TextEncoder().encode(JSON.stringify(head)), jl = J.length + (4 - J.length % 4) % 4, out = new Uint8Array(4 + jl + off).fill(32, 0, 4 + jl); new DataView(out.buffer).setUint32(0, jl, true); out.set(J, 4); for (const [o, b] of bufs) out.set(b, 4 + jl + o); return out;
}
/** Colours are 4 numbers per vertex: red, green, blue (already linear, square-rooted) and how much of the kart's own paint shows there. */
export function unpack(buf) {
  const jl = new DataView(buf).getUint32(0, true), head = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, jl))), b = 4 + jl;
  for (const q of head.parts) { q.pos = Float32Array.from(new Int16Array(buf, b + q.p, q.n * 3), v => v * q.k); q.nor = Float32Array.from(new Int8Array(buf, b + q.nn, q.n * 3), v => v / 127); if (q.c !== undefined) q.col = Float32Array.from(new Uint8Array(buf, b + q.c, q.n * 4), v => v / 255); if (q.u !== undefined) q.uv = Float32Array.from(new Uint16Array(buf, b + q.u, q.n * 2), v => v / 65535); q.idx = q.n > 65535 ? new Uint32Array(buf, b + q.i, q.ni) : new Uint16Array(buf, b + q.i, q.ni); }
  return head;
}
