// Follows real roads between a course's via points. Shared by the course builder and the route map.
import fs from 'node:fs';
export const loadOsm = id => JSON.parse(fs.readFileSync(new URL(`./osm/${id}.json`, import.meta.url)));
export function projector([la0, lo0]) {
  const k = Math.cos(la0 * Math.PI / 180) * 111320;
  return ([la, lo]) => [(lo - lo0) * k, -(la - la0) * 110950]; // x east, z south, metres
}
const key = p => p[0].toFixed(6) + ',' + p[1].toFixed(6);

export function followRoute(route, osm) {
  const proj = projector(route.via[0].p), G = new Map(), P = new Map();
  const link = (a, b, name) => { if (!G.has(a)) G.set(a, []); G.get(a).push([b, name]); };
  for (const e of osm) {
    if (!e.t.highway || !e.g || e.g.length < 2 || e.t.access === 'private' || e.t.highway === 'track') continue;
    e.g.forEach((p, i) => {
      const k = key(p); if (!P.has(k)) P.set(k, proj(p));
      if (i) { const q = key(e.g[i - 1]), n = e.t.name || ''; link(k, q, n); link(q, k, n); }
    });
  }
  const near = ll => {
    const t = proj(ll); let best, bd = 1e9;
    for (const [k, p] of P) { const d = Math.hypot(p[0] - t[0], p[1] - t[1]); if (d < bd) { bd = d; best = k; } }
    if (bd > 60) throw new Error('no road near ' + ll);
    return best;
  };
  const pts = route.via.map(v => near(v.p)), out = [], segs = [];
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i], j = (i + 1) % pts.length, b = pts[j];
    if (route.via[j].jump) {
      const A = P.get(a), B = P.get(b), n = Math.ceil(Math.hypot(B[0] - A[0], B[1] - A[1]) / 10);
      for (let q = 0; q < n; q++) out.push({ x: A[0] + (B[0] - A[0]) * q / n, z: A[1] + (B[1] - A[1]) * q / n, road: null });
      segs.push('(jump)'); continue;
    }
    const D = new Map([[a, 0]]), prev = new Map(), open = new Set([a]);
    while (open.size) {
      let u, ud = 1e18; for (const k of open) if (D.get(k) < ud) { ud = D.get(k); u = k; }
      open.delete(u); if (u === b) break;
      const pu = P.get(u);
      for (const [v, name] of G.get(u) || []) {
        const pv = P.get(v), d = ud + Math.hypot(pu[0] - pv[0], pu[1] - pv[1]);
        if (d < (D.get(v) ?? 1e18)) { D.set(v, d); prev.set(v, [u, name]); open.add(v); }
      }
    }
    if (!D.has(b)) throw new Error('no road from via ' + i);
    const leg = []; for (let k = b; k !== a;) { const [u, name] = prev.get(k); leg.push({ x: P.get(u)[0], z: P.get(u)[1], road: name }); k = u; }
    leg.reverse(); out.push(...leg); for (const l of leg) if (segs.at(-1) !== l.road) segs.push(l.road);
  }
  let len = 0; out.forEach((p, i) => { const q = out[(i + 1) % out.length]; len += Math.hypot(p.x - q.x, p.z - q.z); });
  return { pts: out, roads: segs, len, proj };
}
