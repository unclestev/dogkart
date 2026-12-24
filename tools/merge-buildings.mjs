// Adds real building shapes (as rotated boxes) and river outlines from an OpenStreetMap API download to tools/osm/<id>.json.
// node tools/merge-buildings.mjs <folder with <id>.json downloads> <id>...
import fs from 'node:fs';
const [, , dir, ...ids] = process.argv, r = (x, k = 1e6) => Math.round(x * k) / k;
for (const id of ids) {
  const raw = JSON.parse(fs.readFileSync(`${dir}/${id}.json`)), N = {}, W = {}; for (const e of raw.elements) (e.type === 'node' ? N : e.type === 'way' ? W : {})[e.id] = e;
  const ll = w => (w?.nodes || []).map(n => N[n]).filter(Boolean).map(n => [n.lat, n.lon]), file = new URL(`./osm/${id}.json`, import.meta.url);
  const out = JSON.parse(fs.readFileSync(file)).filter(e => !e.b && !(e.t.building && !e.t.amenity && !e.t.tourism) && !(e.m && e.t.natural === 'water')); let nb = 0, nw = 0;
  for (const e of raw.elements) {
    const t = e.tags || {}; if (e.type === 'relation' && (t.natural === 'water' || t.waterway === 'riverbank')) { const m = e.members.filter(m => m.role !== 'inner' && W[m.ref]).map(m => ll(W[m.ref]).map(p => p.map(v => r(v)))); if (m.length) { out.push({ t: { natural: 'water', name: t.name }, m }); nw++; } }
    const g = t.building && (e.type === 'way' ? ll(e) : e.type === 'relation' ? ll(W[(e.members.find(m => m.role === 'outer') || {}).ref]) : []); if (!g || g.length < 4) continue;
    const k = Math.cos(g[0][0] * Math.PI / 180) * 111320, q = g.map(p => [(p[1] - g[0][1]) * k, (p[0] - g[0][0]) * 110950]); let a = 0, L = 0; q.forEach((p, i) => { const s = q[(i + 1) % q.length], l = Math.hypot(s[0] - p[0], s[1] - p[1]); if (l > L) { L = l; a = Math.atan2(s[1] - p[1], s[0] - p[0]); } });
    const c = Math.cos(a), s = Math.sin(a), u = q.map(p => p[0] * c + p[1] * s), v = q.map(p => -p[0] * s + p[1] * c), u0 = Math.min(...u), u1 = Math.max(...u), v0 = Math.min(...v), v1 = Math.max(...v), mu = (u0 + u1) / 2, mv = (v0 + v1) / 2;
    if ((u1 - u0) * (v1 - v0) < 45) continue; const o = { t: { building: t.building }, b: [r(g[0][0] + (mu * s + mv * c) / 110950), r(g[0][1] + (mu * c - mv * s) / k), r(u1 - u0, 10), r(v1 - v0, 10), r(a, 1000), +(t['building:levels'] || 0)] }; if (t.name) o.t.name = t.name; for (const x of ['amenity', 'shop', 'office', 'tourism']) if (t[x]) o.t[x] = t[x]; out.push(o); nb++;
  }
  for (const e of raw.elements) if (e.type === 'way' && e.tags?.highway && !e.tags.name && /IL 71|US 34|IL 47/.test(e.tags.ref || '')) { const g = ll(e), k = r(g[0][0]) + ',' + r(g[0][1]); for (const o of out) if (o.t.highway && !o.t.name && o.g?.length === g.length && o.g[0].join() === k) o.t.name = /IL (\d+)/.test(e.tags.ref) ? 'Route ' + RegExp.$1 : 'US 34'; }
  fs.writeFileSync(file, JSON.stringify(out)); console.log(id, 'buildings', nb, 'water areas', nw, fs.statSync(file).size);
}
