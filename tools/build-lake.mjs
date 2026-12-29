// The unlockable course around Spring Lake itself: js/tracks/lakeshore.js. Run: node tools/build-lake.mjs
// Real: the shoreline and creek (OpenStreetMap), the buildings, docks, raft, island and depths (USGS aerial photo, read 2026-12-29).
// Invented: the path. It hugs the shore, wades the shallows where the photo shows sand flats, and fords the creek.
import fs from 'node:fs';
import { projector } from './route.mjs';
import { clamp, smoothstep, resample, resampleOpen, smooth, blurLoop, blur, radius, nearest, inPoly, polyDist, rings, runs } from './geom.mjs';
const DS = 2, WALL = 13, MINR = 21, LAP = 1700, LVL = 3, hyp = Math.hypot, cm = v => Math.round(v * 100), dm = v => Math.round(v * 10);
const osm = JSON.parse(fs.readFileSync(new URL('./osm/springlake.json', import.meta.url))), lake = osm.find(e => e.t.name === 'Spring Lake' && e.t.natural === 'water');
const ring = rings(lake.m)[0].slice(0, -1), la = ring.map(p => p[0]), lo = ring.map(p => p[1]), mid = [(Math.min(...la) + Math.max(...la)) / 2, (Math.min(...lo) + Math.max(...lo)) / 2], proj = projector(mid);
// places read off the photos: A = the whole lake (2378 x 1568 dots), B = the west end close up (2000 x 1640)
const A = (x, y) => [44.6638 - y / 1568 * .0068, -85.5085 + x / 2378 * .0145], B = (x, y) => [44.6602 - y / 1640 * .0021, -85.5071 + x / 2000 * .0036];
// how far the middle of the path keeps from the water (game metres; less than 0 = in it), by place: [spot, real metres around it, distance]
const NEAR = 9, KEEP = [[A(2005, 470), 105, -8], [A(1960, 640), 60, -5], [A(1400, 1075), 85, -6], [B(560, 300), 40, 9], [B(860, 470), 60, 25], [B(1220, 640), 55, 23]];
const ISLES = [[A(1975, 480), 21, 1.5], [A(1330, 1062), 11, .6], [A(1672, 312), 9, .5], [A(1942, 672), 9, .5]];

let S = .78, P, G; for (let k = 0; k < 7; k++) { ({ P, G } = path(S)); const L = P.length * DS; if (Math.abs(L - LAP) < 5) break; S *= LAP / L; }
function path(S) {
  const T = ll => proj(ll).map(v => v * S), G = ring.map(T); if (area(G) < 0) G.reverse(); const keep = KEEP.map(([ll, r, d]) => [...T(ll), r * S, d]);
  const sd = (x, z) => (inPoly(G, x, z) ? -1 : 1) * polyDist(G, x, z), want = (x, z) => { let w = NEAR, k = 0; for (const [a, b, r, d] of keep) { const q = 1 - smoothstep(r * .65, r * 1.35, hyp(x - a, z - b)); if (q > k) { k = q; w = NEAR + (d - NEAR) * q; } } return w; };
  let P = smooth(resample(G.map(([x, z]) => ({ x, z }))), 9);
  for (let it = 0; it < 150; it++) { const n = P.length; P = P.map((p, i) => { const a = P[(i + n - 2) % n], b = P[(i + 2) % n], l = hyp(b.x - a.x, b.z - a.z) || 1, nx = (b.z - a.z) / l, nz = -(b.x - a.x) / l, e = clamp(want(p.x, p.z) - sd(p.x, p.z), -6, 6) * .3; return { x: p.x + nx * e, z: p.z + nz * e }; }); P = resample(smooth(P, 2)); }
  P = smooth(P, 6);
  for (let it = 0; it < 900; it++) { const n = P.length, t = []; for (let i = 0; i < n; i++) if (radius(P, i) < MINR) t.push(i); if (!t.length) break; const hit = new Set(); for (const i of t) for (let k = -8; k <= 8; k++) hit.add((i + k + n) % n); const Q = P.map(p => ({ ...p })); for (const i of hit) { const a = P[(i + n - 1) % n], b = P[(i + 1) % n]; Q[i] = { x: P[i].x * .5 + (a.x + b.x) * .25, z: P[i].z * .5 + (a.z + b.z) * .25 }; } P = Q; if (it % 10 === 9) P = resample(P); }
  return { P: resample(P), G };
}
function area(g) { let s = 0; g.forEach((p, i) => { const q = g[(i + 1) % g.length]; s += p[0] * q[1] - q[0] * p[1]; }); return s / 2; }
const T = ll => proj(ll).map(v => v * S), sd = (x, z) => (inPoly(G, x, z) ? -1 : 1) * polyDist(G, x, z);
{ const s = nearest(P, ...T(A(1155, 1108))).i; P = P.slice(s).concat(P.slice(0, s)); }        // the start: on the long straight of the south shore
const n = P.length, hd = P.map((_, i) => { const a = P[(i + n - 1) % n], b = P[(i + 1) % n]; return Math.atan2(b.x - a.x, b.z - a.z); }), pos = (i, lat) => [P[i].x - Math.cos(hd[i]) * lat, P[i].z + Math.sin(hd[i]) * lat];

// ---- the creek that drains the lake at its west tip ----
const near = g => Math.min(...g.map(p => hyp(...T(p)))) < 620, cr = osm.filter(e => e.t.waterway === 'stream' && near(e.g)).map(e => e.g); let creek = cr.sort((a, b) => Math.max(...b.map(p => p[1])) - Math.max(...a.map(p => p[1])))[0]; creek.used = 1; creek = creek.slice();
for (let go = true; go;) { go = false; for (const g of cr) { const e = creek.at(-1), s = p => p[0] === e[0] && p[1] === e[1]; if (g !== creek && (s(g[0]) || s(g.at(-1))) && !g.used) { g.used = 1; creek = creek.concat((s(g[0]) ? g : g.slice().reverse()).slice(1)); go = true; break; } } if (creek.length > 90) break; }
creek = creek.map(T); { const e = creek[0], q = G.reduce((b, p) => (hyp(p[0] - e[0], p[1] - e[1]) < hyp(b[0] - e[0], b[1] - e[1]) ? p : b)); creek.unshift([q[0] * .9, q[1] * .9 + e[1] * .1]); } creek = resampleOpen(creek, 2);
const toCreek = (x, z) => { let d = 1e9; for (const p of creek) d = Math.min(d, hyp(p[0] - x, p[1] - z)); return d; };
const ford = P.map((p, i) => i).sort((a, b) => toCreek(P[a].x, P[a].z) - toCreek(P[b].x, P[b].z))[0];

// ---- heights ----
const E = JSON.parse(fs.readFileSync(new URL('./elev/springlake.json', import.meta.url))), eh = blur(blur(E.h, E.n), E.n), org = projector([44.65999, -85.51090]), off = org(mid);
const elev = (x, z) => { const X = x / S + off[0], Z = z / S + off[1], u = clamp((X - E.x0) / (E.x1 - E.x0), 0, .9999) * (E.n - 1), v = clamp((Z - E.z0) / (E.z1 - E.z0), 0, .9999) * (E.n - 1), i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, g = (i, j) => eh[j * E.n + i]; return (g(i, j) * (1 - a) + g(i + 1, j) * a) * (1 - b) + (g(i, j + 1) * (1 - a) + g(i + 1, j + 1) * a) * b; };
const real = G.map(p => elev(...p)).sort((a, b) => a - b)[Math.floor(G.length / 2)], hill = (x, z) => Math.max(0, elev(x, z) - real) * S * 1.15;
let hi = P.map((p, i) => LVL + 1.1 + Math.min(1.6, hill(p.x, p.z) * .3) + .3 * Math.sin(i * .17) + .25 * Math.sin(i * .083 + 1)); hi = blurLoop(hi, 4);
hi = hi.map((h, i) => { let d = Math.abs(i - ford); d = Math.min(d, n - d); return LVL - .38 + (h - LVL + .38) * smoothstep(2.4, 7, d); });
// where the water begins, metres right of the middle (the lake is always on the right); 30 = out of reach
let shore = P.map((_, i) => { for (let lat = -16; lat < 30; lat += .5) { const q = pos(i, lat); if (inPoly(G, ...q) && inPoly(G, ...pos(i, lat + 1.5))) return lat; } return 30; }); shore = blurLoop(shore, 2);
const ground = (i, lat) => { const u = clamp((lat - shore[i] + 3.5) / 7, 0, 1), k = u * u * (3 - 2 * u); return hi[i] + (Math.min(hi[i], LVL - .45) - hi[i]) * k; };   // same sum as T.bank in js/track.js
const py = P.map((_, i) => ground(i, 0));

// ---- the land and the lake floor ----
const GN = 180, pad = 85, bx = P.map(p => p.x), bz = P.map(p => p.z), half = Math.max(Math.max(...bx) - Math.min(...bx), Math.max(...bz) - Math.min(...bz)) / 2 + pad, gx = (Math.max(...bx) + Math.min(...bx)) / 2 - half, gz = (Math.max(...bz) + Math.min(...bz)) / 2 - half, cell = half * 2 / (GN - 1), isles = ISLES.map(([ll, r, h]) => [...T(ll), r * S, h]), H = [];
const [dx0] = T(A(1000, 0)), [dx1] = T(A(1330, 0));                         // west of the first: deep blue; east of the second: knee deep over white sand
for (let j = 0; j < GN; j++) for (let i = 0; i < GN; i++) {
  const x = gx + i * cell, z = gz + j * cell, s = sd(x, z), c = nearest(P, x, z), p = P[c.i], lat = -((x - p.x) * Math.cos(hd[c.i]) - (z - p.z) * Math.sin(hd[c.i])); let h;
  if (s < 0) { const e = smoothstep(dx0, dx1, x); h = LVL - Math.min(9 * (1 - e) + 1.9 * e, .35 + -s * (.24 * (1 - e) + .07 * e)); for (const [a, b, r, t] of isles) { const d = hyp(x - a, z - b); h = Math.max(h, LVL + t - (t + 1.6) * smoothstep(r * .7, r * 1.3, d)); } }
  else h = LVL + .75 + Math.min(1.2, s * .03) + hill(x, z) * smoothstep(12, 70, s) + (Math.sin(x * .07) * Math.sin(z * .06) + 1) * .5;
  if (s >= 0 || c.d < WALL + 3) h = Math.max(h, s >= 0 ? LVL + .5 : -99);
  const k = 1 - smoothstep(WALL + 4, WALL + 13, c.d), g = ground(c.i, clamp(lat, -17, 17)) - .55; h = h * (1 - k) + g * k; if (s >= 0 && c.d > WALL + 1.5) h = Math.max(h, LVL + .3);
  if (s > -2) { const w = toCreek(x, z); if (w < 9 && c.d > WALL + 1) h = Math.min(h, LVL - .75 + Math.max(0, w - 2.6) * .42); }
  H.push(h);
}

// ---- what stands around the lake ----
const face = (x, z) => { const p = P[nearest(P, x, z).i]; return Math.atan2(p.x - x, p.z - z); };
const clear = (x, z, r) => { for (let t = 0; t < 40; t++) { const q = nearest(P, x, z), need = WALL + r - q.d; if (need <= 0) break; const p = P[q.i], l = hyp(x - p.x, z - p.z) || 1; x += (x - p.x) / l * (need + .1); z += (z - p.z) / l * (need + .1); } return [x, z]; };
// [spot, wide, deep, kind, real turn or null = looks at the lake]; sizes from the photo or a small shed where trees hide it
const BUILT = [['house', B(1020, 1010), 15, 9, 6], ['garage', B(432, 802), 8, 6, 4.6], ['cabin', B(318, 272), 8, 6, 5], ['cottage', [44.662572 - 349 / 110950, -85.506455 - 60 / 79100], 7.5, 6, 5], ['shed', [44.662572 - 376 / 110950, -85.506455 - 83 / 79100], 4.5, 3.6, 3.2], ['shed', B(488, 892), 4, 3.4, 3], ['shed', B(590, 868), 4, 3.4, 3]];
const built = BUILT.map(([k, ll, w, d, r]) => { const [a, b] = T(ll), [x, z] = clear(a, b, r + 2); console.log(' ', k, 'moved', hyp(x - a, z - b).toFixed(1)); return [k, dm(x), dm(z), dm(w), dm(d), Math.round(face(x, z) * 100)]; });
for (let a = 0; a < built.length; a++) for (let b = 0; b < a; b++) { const d = hyp(built[a][1] - built[b][1], built[a][2] - built[b][2]) / 10; if (d < 8.5) console.log('  too close:', built[a][0], built[b][0], d.toFixed(1)); }
const dock = (a, b) => { const p = T(a), q = T(b), l = hyp(q[0] - p[0], q[1] - p[1]), ux = (q[0] - p[0]) / l, uz = (q[1] - p[1]) / l; let s = -8; while (s < 20 && !inPoly(G, p[0] + ux * s, p[1] + uz * s)) s += .25; s -= 2; while (nearest(P, p[0] + ux * s, p[1] + uz * s).d < WALL + 1) s += .25; return [dm(p[0] + ux * s), dm(p[1] + uz * s), Math.round(Math.atan2(ux, uz) * 100), dm(Math.max(8, l))]; };
const out = {
  id: 'lakeshore', name: 'Spring Lake Shore', place: 'Traverse City, Michigan', ds: DS, n, wall: WALL, scale: +S.toFixed(4), look: 'lake', off: 1,
  x: P.map(p => cm(p.x)), z: P.map(p => cm(p.z)), y: py.map(cm), lvl: cm(LVL), hi: hi.map(cm), shore: shore.map(cm), ford,
  roads: ['Shoreline trail (not a real road)'], road: [[0, 0]], trail: null, ...layer(),
  grid: { n: GN, x: dm(gx), z: dm(gz), cell: +cell.toFixed(4), h: H.map(dm) }, water: [{ name: 'Spring Lake', lvl: dm(LVL), g: G.flatMap(p => p.map(dm)) }],
  houses: [], side: [], signs: [], marks: [], built, docks: [dock(B(530, 300), B(608, 262)), dock(B(1068, 533), B(1142, 526))], deck: T(B(1340, 757)).map(dm), raft: T(B(1465, 482)).map(dm), fire: T(B(893, 945)).map(dm), isles: isles.map(([x, z, r]) => [dm(x), dm(z), dm(r)]), creek: creek.filter((_, i) => i % 3 === 0).flatMap(p => p.map(dm)),
};
/** The kart racing layer: fractions of the lap; a plank ramp before the creek lets the quick ones jump it. */
function layer() {
  const at = v => Math.round(v * n) % n, F = ford / n, arc = (a, lat, k = 5) => [at(a), cm(lat), k];
  return { ramps: [{ i: (ford - 9 + n) % n, len: 5, h: 170 }, ...[.405, .55].map(a => ({ i: at(a), len: 5, h: 210 }))], pads: [[at(.05), 300], [(ford - 17 + n) % n, 0], [at(.345), -300], [at(.392), 0], [at(.535), 0], [at(.66), -300], [at(.80), 300], [at(.93), -300]], boxes: [.09, .27, .455, .615, .75, .88].map(at), bones: [arc(.03, 0), arc(.125, 5), arc(F + .035, 0, 4), arc(.31, -3), arc(.365, 3), arc(.49, 0), arc(.595, -3), arc(.70, 4), arc(.77, 0), arc(.85, 4), arc(.965, -4)] };
}
fs.writeFileSync(new URL('../js/tracks/lakeshore.js', import.meta.url), `// Generated by tools/build-lake.mjs from OpenStreetMap data (© OpenStreetMap contributors, ODbL) and USGS aerial photos (public domain). Do not edit.\nexport default ${JSON.stringify(out)};\n`);
{ const xs = P.map(p => p.x), zs = P.map(p => p.z), k = 100 / Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...zs) - Math.min(...zs)), cx = (Math.max(...xs) + Math.min(...xs)) / 2, cz = (Math.max(...zs) + Math.min(...zs)) / 2, f = new URL('../js/outlines.js', import.meta.url), d = 'M' + P.filter((_, i) => i % 6 === 0).map(p => [((p.x - cx) * k + 60).toFixed(1), ((p.z - cz) * k + 60).toFixed(1)].join(' ')).join('L') + 'Z', o = (await import('../js/outlines.js')).OUTLINES; o.lakeshore = d; fs.writeFileSync(f, `// Generated by tools/build-outlines.mjs from OpenStreetMap data (© OpenStreetMap contributors, ODbL).\nexport const OUTLINES = ${JSON.stringify(o, null, 1)};\n`); }
let minR = 1e9, close = 1e9; for (let i = 0; i < n; i++) { minR = Math.min(minR, radius(P, i)); for (let j = i + 30; j < i + n - 30 && j < n; j++) close = Math.min(close, hyp(P[i].x - P[j].x, P[i].z - P[j].z)); }
console.log({ n, lap: n * DS, S: +S.toFixed(3), minR: +minR.toFixed(1), closest: +close.toFixed(1), ford: (ford / n).toFixed(3), wade: runs(shore.map(s => (s < 3 ? 1 : 0))).map(([i, v]) => (i / n).toFixed(3) + (v ? ' in' : ' out')).join(' '), cell: +cell.toFixed(2), slope: +Math.max(...py.map((y, i) => Math.abs(py[(i + 1) % n] - y) / DS)).toFixed(2) });
let c = '', st = null; for (let i = 0; i < n; i++) { const t = radius(P, i) < 60; if (t && st === null) st = i; if (!t && st !== null) { c += (st / n).toFixed(3) + '-' + (i / n).toFixed(3) + ' '; st = null; } } console.log('corners', c);
