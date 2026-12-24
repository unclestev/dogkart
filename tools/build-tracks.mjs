// Turns a real route into a course: js/tracks/<id>.js. Run: node tools/build-tracks.mjs springlake
// Real road shape, hills, water, houses, side roads and street names; distances shrunk to `lap` metres.
import fs from 'node:fs';
import { ROUTES } from './routes.mjs';
import { loadOsm, followRoute } from './route.mjs';
import { EXTRAS } from './extras.mjs';

const DS = 2, WALL = 13, VEXAG = 1.7, MINR = 21;
const hyp = Math.hypot, cm = v => Math.round(v * 100), dm = v => Math.round(v * 10);
for (const id of process.argv.slice(2)) build(id);

function build(id) {
  const R = ROUTES[id], osm = loadOsm(id), f = followRoute(R, osm), S = R.lap / f.len;
  const xs = f.pts.map(p => p.x), zs = f.pts.map(p => p.z);
  const ox = (Math.min(...xs) + Math.max(...xs)) / 2, oz = (Math.min(...zs) + Math.max(...zs)) / 2;
  const T = ll => { const [x, z] = f.proj(ll); return [(x - ox) * S, (z - oz) * S]; };
  // ---- centre line ----
  let P = f.pts.map(p => ({ x: (p.x - ox) * S, z: (p.z - oz) * S, road: p.road }));
  P = resample(P);
  P = smooth(P, 5);
  for (let it = 0; it < 400; it++) {           // open out corners tighter than a kart can take
    const n = P.length, tight = [];
    for (let i = 0; i < n; i++) if (radius(P, i) < MINR) tight.push(i);
    if (!tight.length) break;
    const hit = new Set(); for (const i of tight) for (let k = -8; k <= 8; k++) hit.add((i + k + n) % n);
    const Q = P.map(p => ({ ...p })); for (const i of hit) { const a = P[(i + n - 1) % n], b = P[(i + 1) % n]; Q[i].x = P[i].x * .5 + (a.x + b.x) * .25; Q[i].z = P[i].z * .5 + (a.z + b.z) * .25; }
    P = Q; if (it % 10 === 9) P = resample(P);
  }
  P = resample(P);
  const start = nearest(P, ...T(EXTRAS[id].start)); P = P.slice(start.i).concat(P.slice(0, start.i));
  const n = P.length;
  // ---- real heights ----
  const E = JSON.parse(fs.readFileSync(new URL(`./elev/${id}.json`, import.meta.url)));
  const smoothE = blur(E.h, E.n), base = Math.min(...smoothE);
  const elev = (x, z) => { // game metres -> real height above the lowest point, exaggerated a little
    const X = x / S + ox, Z = z / S + oz, u = clamp((X - E.x0) / (E.x1 - E.x0), 0, .9999) * (E.n - 1), v = clamp((Z - E.z0) / (E.z1 - E.z0), 0, .9999) * (E.n - 1);
    const i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, g = (i, j) => smoothE[j * E.n + i];
    return ((g(i, j) * (1 - a) + g(i + 1, j) * a) * (1 - b) + (g(i, j + 1) * (1 - a) + g(i + 1, j + 1) * a) * b - base) * S * VEXAG;
  };
  const waters = [];
  for (const e of osm) {
    if (e.t.natural !== 'water') continue;
    for (const ring of e.g ? [e.g] : rings(e.m)) {
      const g = simplify(ring.map(T), .6); if (g.length < 4) continue;
      const area = Math.abs(polyArea(g)); if (area < 60) continue;
      const hs = g.map(p => elev(...p)).sort((a, b) => a - b); waters.push({ name: e.t.name || '', g, lvl: hs[Math.floor(hs.length * .15)] });
    }
  }
  let Y = P.map(p => elev(p.x, p.z)); Y = blurLoop(Y, 9);
  for (const w of waters) P.forEach((p, i) => { const d = inPoly(w.g, p.x, p.z) ? 0 : polyDist(w.g, p.x, p.z); if (d < 26) Y[i] = Math.max(Y[i], w.lvl + 1.4); });
  Y = blurLoop(Y, 7); P.forEach((p, i) => { p.y = Y[i]; });
  // ---- terrain grid ----
  const GN = 120, pad = 90, bx = P.map(p => p.x), bz = P.map(p => p.z);
  const half = Math.max(Math.max(...bx) - Math.min(...bx), Math.max(...bz) - Math.min(...bz)) / 2 + pad, gx = (Math.max(...bx) + Math.min(...bx)) / 2 - half, gz = (Math.max(...bz) + Math.min(...bz)) / 2 - half, cell = half * 2 / (GN - 1);
  const H = [];
  for (let j = 0; j < GN; j++) for (let i = 0; i < GN; i++) {
    const x = gx + i * cell, z = gz + j * cell; let h = elev(x, z), wsum = 0, ysum = 0, dmin = 1e9;
    for (const p of P) { const d = hyp(p.x - x, p.z - z); if (d < dmin) dmin = d; if (d < 70) { const w = 1 / (1 + d ** 4 / 1e3); wsum += w; ysum += w * p.y; } }
    let shore = 1e9, lvl = 0, wet = false;
    for (const w of waters) { const inn = inPoly(w.g, x, z), d = polyDist(w.g, x, z); if (inn && dmin > WALL + 3) { wet = true; h = w.lvl - Math.min(5, .5 + d * .22); } else if (d < shore) { shore = d; lvl = w.lvl; } }
    if (!wet && shore < 30) h = Math.max(lvl + .35 + shore * .02, h * (shore / 30) + (lvl + .5) * (1 - shore / 30));
    if (wsum) { const k = 1 - smoothstep(WALL + 3, wet ? WALL + 14 : 60, dmin); h = h * (1 - k) + (ysum / wsum - .55) * k; }
    H.push(h);
  }
  const ground = (x, z) => { const u = clamp((x - gx) / cell, 0, GN - 1.001), v = clamp((z - gz) / cell, 0, GN - 1.001), i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j; return (H[j * GN + i] * (1 - a) + H[j * GN + i + 1] * a) * (1 - b) + (H[(j + 1) * GN + i] * (1 - a) + H[(j + 1) * GN + i + 1] * a) * b; };
  // ---- real houses, side roads, street names ----
  const inside = (x, z, m = 6) => x > gx + m && z > gz + m && x < gx + 2 * half - m && z < gz + 2 * half - m;
  const wetAt = (x, z, m) => waters.some(w => inPoly(w.g, x, z) || polyDist(w.g, x, z) < m);
  const houses = [];
  for (const e of osm) {
    if (!e.t.building || !e.g) continue; const g = e.g.map(T), x = g.reduce((s, p) => s + p[0], 0) / g.length, z = g.reduce((s, p) => s + p[1], 0) / g.length;
    const q = nearest(P, x, z); if (!inside(x, z, 12) || q.d < WALL + 9 || q.d > 130 || wetAt(x, z, 7) || houses.some(h => hyp(h[0] - x, h[1] - z) < 15)) continue;
    const t = P[q.i], u = P[(q.i + 1) % n]; houses.push([x, z, Math.atan2(t.x - x, t.z - z), q.d]);
  }
  const names = [], roads = [], on = new Set(P.map(p => p.road).filter(Boolean));
  for (const e of osm) {
    if (!e.t.highway || !e.g || e.g.length < 2) continue;
    const g = resampleOpen(e.g.map(T), 4), dirt = /unpaved|dirt|gravel|ground/.test(e.t.surface || '') || e.t.highway === 'track'; let run = [];
    const flush = () => { if (run.length > 3) roads.push({ d: dirt ? 1 : 0, g: run }); run = []; };
    for (const p of g) { const q = nearest(P, ...p); if (inside(...p, 2) && q.d > 8 && q.d < 170 && !wetAt(...p, 1)) run.push(p); else flush(); } flush();
    if (e.t.name && !on.has(e.t.name) && !/Trail Trail/.test(e.t.name)) { let b = { d: 1e9 }; for (const p of g) { const q = nearest(P, ...p); if (q.d < b.d) b = { ...q, p }; } if (b.d < 7) names.push({ i: b.i, a: P[b.i].road, b: e.t.name }); }
  }
  P.forEach((p, i) => { const q = P[(i + n - 1) % n]; if (p.road && p.road !== q.road) names.push({ i, a: q.road, b: p.road }); });
  const uniq = []; for (const s of names.sort((a, b) => (on.has(b.b) - on.has(a.b)))) if (!uniq.some(u => u.b === s.b || Math.min(Math.abs(u.i - s.i), n - Math.abs(u.i - s.i)) < 12)) uniq.push(s);
  // ---- game layer ----
  const X = EXTRAS[id], trailA = P.findIndex(p => p.road === null), trailB = P.findLastIndex(p => p.road === null);
  const at = v => typeof v === 'number' ? Math.round(v * n) % n : (trailA + v.trail + n) % n;
  const roadList = [...new Set(P.map(p => p.road || ''))];
  const out = {
    id, name: R.name, place: R.place, ds: DS, n, wall: WALL, scale: +S.toFixed(4),
    x: P.map(p => cm(p.x)), z: P.map(p => cm(p.z)), y: P.map(p => cm(p.y)),
    roads: roadList, road: runs(P.map(p => roadList.indexOf(p.road || ''))),
    trail: trailA < 0 ? null : [trailA, trailB],
    ramps: X.ramps.map(r => ({ i: at(r.at), len: r.len, h: cm(r.h) })), pads: X.pads.map(r => [at(r[0]), cm(r[1])]),
    boxes: X.boxes.map(at), bones: X.bones.map(r => [at(r[0]), cm(r[1]), r[2]]),
    grid: { n: GN, x: dm(gx), z: dm(gz), cell: +cell.toFixed(4), h: H.map(dm) },
    water: waters.map(w => ({ name: w.name, lvl: dm(w.lvl), g: w.g.flatMap(p => p.map(dm)) })),
    houses: houses.sort((a, b) => a[3] - b[3]).slice(0, 150).map(h => [dm(h[0]), dm(h[1]), Math.round(h[2] * 100)]),
    side: roads.map(r => ({ d: r.d, g: r.g.flatMap(p => p.map(dm)) })), signs: uniq.map(s => [s.i, s.a || '', s.b]), look: X.look,
    marks: (X.marks || []).map(m => ({ k: m.k, t: m.t || '', p: T(m.ll).map(dm) })),
  };
  fs.writeFileSync(new URL(`../js/tracks/${id}.js`, import.meta.url), `// Generated by tools/build-tracks.mjs from OpenStreetMap data (© OpenStreetMap contributors, ODbL). Do not edit.\nexport default ${JSON.stringify(out)};\n`);
  let minR = 1e9, slope = 0, close = 1e9; for (let i = 0; i < n; i++) { minR = Math.min(minR, radius(P, i)); slope = Math.max(slope, Math.abs(P[(i + 1) % n].y - P[i].y) / DS); for (let j = i + 40; j < n && j < i + n - 40; j++) close = Math.min(close, hyp(P[i].x - P[j].x, P[i].z - P[j].z)); }
  console.log(id, { n, lap: n * DS, S: +S.toFixed(3), minR: +minR.toFixed(1), maxSlope: +slope.toFixed(3), nearestOtherPart: +close.toFixed(1), houses: out.houses.length, side: roads.length, signs: out.signs.map(s => s[2]).join(', '), waters: waters.map(w => w.name).join(','), trail: out.trail, y: [Math.min(...Y), Math.max(...Y)].map(v => +v.toFixed(1)) });
}
function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
function smoothstep(a, b, v) { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }
function resample(P) { let L = 0; const n = P.length, c = [0]; for (let i = 0; i < n; i++) { const q = P[(i + 1) % n]; L += hyp(q.x - P[i].x, q.z - P[i].z); c.push(L); } const m = Math.round(L / DS), o = []; let k = 0; for (let j = 0; j < m; j++) { const s = L * j / m; while (c[k + 1] <= s) k++; const t = (s - c[k]) / (c[k + 1] - c[k] || 1), a = P[k], b = P[(k + 1) % n]; o.push({ x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t, road: a.road }); } return o; }
function resampleOpen(g, d) { const o = [g[0]]; for (let i = 1; i < g.length; i++) { const a = g[i - 1], b = g[i], m = Math.max(1, Math.round(hyp(b[0] - a[0], b[1] - a[1]) / d)); for (let k = 1; k <= m; k++) o.push([a[0] + (b[0] - a[0]) * k / m, a[1] + (b[1] - a[1]) * k / m]); } return o; }
function smooth(P, sig) { const n = P.length, w = []; for (let k = -3 * sig; k <= 3 * sig; k++) w.push([k, Math.exp(-k * k / 2 / sig / sig)]); const W = w.reduce((s, q) => s + q[1], 0); return P.map((p, i) => { let x = 0, z = 0; for (const [k, a] of w) { const q = P[(i + k + n) % n]; x += q.x * a; z += q.z * a; } return { ...p, x: x / W, z: z / W }; }); }
function blurLoop(a, r) { for (let t = 0; t < 3; t++) a = a.map((_, i) => { let s = 0; for (let k = -r; k <= r; k++) s += a[(i + k + a.length) % a.length]; return s / (2 * r + 1); }); return a; }
function blur(h, n) { return h.map((_, q) => { const i = q % n, j = Math.floor(q / n); let s = 0, c = 0; for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) if (i + a >= 0 && j + b >= 0 && i + a < n && j + b < n) { const w = a || b ? 1 : 3; s += h[(j + b) * n + i + a] * w; c += w; } return s / c; }); }
function radius(P, i) { const n = P.length, a = P[(i + n - 3) % n], b = P[i], c = P[(i + 3) % n], A = hyp(b.x - c.x, b.z - c.z), B = hyp(a.x - c.x, a.z - c.z), C = hyp(a.x - b.x, a.z - b.z), K = Math.abs((b.x - a.x) * (c.z - a.z) - (b.z - a.z) * (c.x - a.x)) / 2; return K < 1e-6 ? 1e9 : A * B * C / 4 / K; }
function nearest(P, x, z) { let d = 1e9, i = 0; P.forEach((p, k) => { const e = hyp(p.x - x, p.z - z); if (e < d) { d = e; i = k; } }); return { d, i }; }
function polyArea(g) { let s = 0; g.forEach((p, i) => { const q = g[(i + 1) % g.length]; s += p[0] * q[1] - q[0] * p[1]; }); return s / 2; }
function inPoly(g, x, z) { let c = false; for (let i = 0, j = g.length - 1; i < g.length; j = i++) if ((g[i][1] > z) !== (g[j][1] > z) && x < (g[j][0] - g[i][0]) * (z - g[i][1]) / (g[j][1] - g[i][1]) + g[i][0]) c = !c; return c; }
function polyDist(g, x, z) { let d = 1e9; for (let i = 0, j = g.length - 1; i < g.length; j = i++) { const a = g[j], b = g[i], dx = b[0] - a[0], dz = b[1] - a[1], t = clamp(((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1), 0, 1); d = Math.min(d, hyp(a[0] + dx * t - x, a[1] + dz * t - z)); } return d; }
function simplify(g, e) { const o = [g[0]]; for (const p of g) if (hyp(p[0] - o.at(-1)[0], p[1] - o.at(-1)[1]) > e * 3) o.push(p); return o; }
function rings(m) { const L = m.map(g => g.slice()), out = [], k = p => p.join(); while (L.length) { let r = L.shift(), go = true; while (go && k(r[0]) !== k(r.at(-1))) { go = false; for (let i = 0; i < L.length; i++) { const g = L[i]; if (k(g[0]) === k(r.at(-1))) r = r.concat(g.slice(1)); else if (k(g.at(-1)) === k(r.at(-1))) r = r.concat(g.slice(0, -1).reverse()); else continue; L.splice(i, 1); go = true; break; } } out.push(r); } return out; }
function runs(a) { const o = []; a.forEach((v, i) => { if (!i || v !== a[i - 1]) o.push([i, v]); }); return o; }
