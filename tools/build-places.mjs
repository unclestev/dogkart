// Real shops, restaurants and offices beside each town course: js/places/<id>.js. Looks only: the race never reads it, so the
// arcade's referee and room server are not affected.
//   node tools/build-places.mjs                      build from tools/osm/places.json
//   node tools/build-places.mjs --from <folder>      first refresh that file from OpenStreetMap API downloads (<id>.json)
// Each business goes on its real side of the road, as near its real spot as the shrunk town has room for (at most 60 m of course away).
import fs from 'node:fs';
import { ROUTES } from './routes.mjs';
import { loadOsm, followRoute } from './route.mjs';
import { LANDMARKS } from '../js/landmarks.js';
const at = f => new URL(f, import.meta.url), IDS = ['addison', 'bensenville', 'oswego', 'yorkville'], WALL = 13, DS = 2, SCALE = .62, hyp = Math.hypot, dm = v => Math.round(v * 10), clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const KEYS = ['shop', 'amenity', 'office', 'craft', 'tourism', 'healthcare', 'leisure'];
// left out: things without a shopfront of their own, offices known by one person's name, and what does not belong in a family game
const REACH = { addison: 330, bensenville: 330 };               // real metres from the road; few shops are mapped right on these two routes
const NOT = /^(atm|car_wash|parking|bench|shelter|playground|slipway|park|pitch|garden|school|kindergarten|childcare|grave_yard|place_of_worship|townhall|library|fire_station|police|post_office|museum|information|social_facility|political_party|government|cannabis|gambling|lawyer|doctors|therapist|counselling|golf_course|water_park|nature_reserve|artwork|yes|company|educational_institution|sawmill|ngo|community_centre|sports_centre|cinema|massage|construction_company)$/;
const DROP = [/^Hair Life by/, /^The Kearns/, /^Dr\. /, /^Kendall County/, /^Fox River$/, /^Hudson Crossing/, /^State Farm$/, /Deborah|Samantha/, /^Fox Rivery/, /Law Offices?\b(?! Pub)/];
const NICE = { "My Sister's Lil Dougnut Shop": "My Sister's Lil Donut Shop", "Jinxy's Studiou Boutique": "Jinxy's Boutique", 'BP Shop': 'BP', 'Mobil Mart': 'Mobil', "O'Reilly Auto Parts - Oswego": "O'Reilly Auto Parts", 'Dosbro Fresh Mexican Grill Oswego': 'Dos Bro Mexican Grill', "Pam's Boutique, Inc.": "Pam's Boutique", 'Floral Expressions and Gifts Inc': 'Floral Expressions', 'Fox Valley Winery Inc': 'Fox Valley Winery', 'N.M. Tripp Insurance Agency, Inc.': 'Tripp Insurance', 'Hetts Auto Sales LLC': 'Hetts Auto Sales', 'Urbane Hemp Co.': '' };
// scenery with a name of its own: real names for real spots; made-up places go now that real ones stand here
const RENAME = { addison: { 'RED HOTS': null, GAS: null, 'DOG DISH DINER': null, 'NOW SHOWING: FETCH': null }, bensenville: { GAS: null, 'RUNWAY DINER': null, 'ICE CREAM': null }, oswego: { GAS: null, 'DOG DISH DINER': null, 'RED HOTS': null, 'ICE CREAM': 'THE SCOOP' }, yorkville: { GAS: null, 'ICE CREAM': "FOXY'S ICE CREAM", 'HOT DOGS & LEMONADE': 'HOMERUN HOT DOGS' } };
// not on OpenStreetMap; found by street address (listings read 2026-12-28, positions from the US Census address finder)
const BY_ADDRESS = {
  addison: [["Millie's Pancake Shoppe", 'restaurant', 41.938476, -88.003589], ['Cilantro Taco Grill', 'restaurant', 41.936472, -87.998824], ['New China Mandarin', 'restaurant', 41.936473, -87.998827], ['La Michoacana Premium', 'ice_cream', 41.936474, -87.998829], ['Good Luck Chop Suey', 'restaurant', 41.938607, -88.003895], ["Uncle Harry's Ice Cream", 'ice_cream', 41.934627, -87.994657]],
  bensenville: [['Green St. Grille', 'restaurant', 41.9555, -87.941432], ['Taqueria Mexico 2000', 'restaurant', 41.956992, -87.939798], ['Bella Vista Banquets', 'events_venue', 41.957425, -87.94268], ['Bensenville Eye Care', 'optician', 41.957225, -87.941348], ['Lunairi Boutique', 'clothes', 41.956996, -87.939825], ['Bensenville Dental Care', 'dentist', 41.944672, -87.939496]],
};
const norm = s => s.toLowerCase().replace(/[^a-z0-9]/g, '');

const from = process.argv.indexOf('--from'), store = at('./osm/places.json');
if (from > 0) { const out = {}; for (const id of IDS) { const E = JSON.parse(fs.readFileSync(`${process.argv[from + 1]}/${id}.json`)).elements, N = {}, blds = []; for (const e of E) if (e.type === 'node') N[e.id] = e;
  const size = e => { const g = e.nodes.map(n => N[n]).filter(Boolean); if (g.length < 4) return null; const la = g.reduce((s, p) => s + p.lat, 0) / g.length, lo = g.reduce((s, p) => s + p.lon, 0) / g.length, k = Math.cos(la * Math.PI / 180) * 111320, q = g.map(p => [(p.lon - lo) * k, (p.lat - la) * 110950]); let L = 0, a = 0; q.forEach((p, i) => { const s = q[(i + 1) % q.length], l = hyp(s[0] - p[0], s[1] - p[1]); if (l > L) { L = l; a = Math.atan2(s[1] - p[1], s[0] - p[0]); } }); const u = q.map(p => p[0] * Math.cos(a) + p[1] * Math.sin(a)), v = q.map(p => -p[0] * Math.sin(a) + p[1] * Math.cos(a)); return { la, lo, k, q, l: Math.max(...u) - Math.min(...u), w: Math.max(...v) - Math.min(...v), lv: +(e.tags['building:levels'] || 0) }; };
  for (const e of E) if (e.type === 'way' && e.tags?.building) { const b = size(e); if (b) blds.push(b); }
  const inside = (b, la, lo) => { const x = (lo - b.lo) * b.k, y = (la - b.la) * 110950; let c = false; for (let i = 0, j = b.q.length - 1; i < b.q.length; j = i++) { const [a, d] = b.q[i], [e, f] = b.q[j]; if ((d > y) !== (f > y) && x < (e - a) * (y - d) / (f - d) + a) c = !c; } return c; };
  out[id] = []; for (const e of E) { const t = e.tags || {}, k = KEYS.find(k => t[k]); if (!t.name || !k || e.type === 'relation') continue; let la = e.lat, lo = e.lon; if (e.type === 'way') { const g = e.nodes.map(n => N[n]).filter(Boolean); la = g.reduce((s, p) => s + p.lat, 0) / g.length; lo = g.reduce((s, p) => s + p.lon, 0) / g.length; } const b = blds.find(b => inside(b, la, lo)); out[id].push([t.name, t[k], +la.toFixed(6), +lo.toFixed(6), b ? Math.round(b.l) : 0, b ? Math.round(b.w) : 0, b?.lv || 0]); } }
  // the course's own map file reaches a little further along the main roads
  for (const id of IDS) for (const e of loadOsm(id)) { const k = KEYS.find(k => e.t[k]); if (!e.t.name || !k || !(e.g || e.b)) continue; const g = e.b ? [e.b] : e.g, la = g.reduce((s, p) => s + p[0], 0) / g.length, lo = g.reduce((s, p) => s + p[1], 0) / g.length; if (!out[id].some(o => norm(o[0]).slice(0, 6) === norm(e.t.name).slice(0, 6) && hyp((o[2] - la) * 110950, (o[3] - lo) * 83000) < 150)) out[id].push([e.t.name, e.t[k], +la.toFixed(6), +lo.toFixed(6), e.b ? Math.round(e.b[2]) : 0, e.b ? Math.round(e.b[3]) : 0, 0]); }
  fs.writeFileSync(store, JSON.stringify(out).replace(/\],\[/g, '],\n[')); }

const all = JSON.parse(fs.readFileSync(store));
for (const id of IDS) {
  const D = (await import(`../js/tracks/${id}.js`)).default, R = ROUTES[id], f = followRoute(R, loadOsm(id)), S = R.lap / f.len, xs = f.pts.map(p => p.x), zs = f.pts.map(p => p.z), ox = (Math.min(...xs) + Math.max(...xs)) / 2, oz = (Math.min(...zs) + Math.max(...zs)) / 2;
  const P = D.x.map((x, i) => ({ x: x / 100, z: D.z[i] / 100 })), n = P.length, near = (x, z) => { let d = 1e9, i = 0; P.forEach((p, k) => { const e = hyp(p.x - x, p.z - z); if (e < d) { d = e; i = k; } }); return { d, i }; }, hd = i => { const u = P[(i + n - 2) % n], v = P[(i + 2) % n]; return Math.atan2(v.x - u.x, v.z - u.z); };
  const G = D.grid, inMap = (x, z, m) => x > G.x / 10 + m && z > G.z / 10 + m && x < G.x / 10 + G.cell * (G.n - 1) - m && z < G.z / 10 + G.cell * (G.n - 1) - m, water = D.water.map(w => w.g), wet = (x, z) => water.some(g => { let c = false; for (let i = 0, j = g.length - 2; i < g.length; j = i, i += 2) if ((g[i + 1] / 10 > z) !== (g[j + 1] / 10 > z) && x < (g[j] - g[i]) / 10 * (z - g[i + 1] / 10) / ((g[j + 1] - g[i + 1]) / 10) + g[i] / 10) c = !c; return c; });
  const corners = (o, m = 0) => { const c = Math.cos(o.a), s = Math.sin(o.a), w = o.w / 2 + m, d = o.d / 2 + m; return [[-w, -d], [w, -d], [w, d], [-w, d]].map(([u, v]) => [o.x + u * c + v * s, o.z - u * s + v * c]); };
  const clash = (a, b, m) => { if (hyp(a.x - b.x, a.z - b.z) > (hyp(a.w, a.d) + hyp(b.w, b.d)) / 2 + m) return false; const A = corners(a), B = corners(b); for (const t of [a.a, a.a + Math.PI / 2, b.a, b.a + Math.PI / 2]) { const c = Math.cos(t), s = -Math.sin(t), q = g => g.map(p => p[0] * c + p[1] * s), p = q(A), r = q(B); if (Math.max(...p) + m < Math.min(...r) || Math.max(...r) + m < Math.min(...p)) return false; } return true; };
  const air = i => (D.gap && i >= D.gap[0] - 3 && i <= D.gap[1] + 3) || (D.bridges || []).some(([a, b]) => i >= a - 3 && i <= b + 3), rail = (D.rail || []).flatMap(g => { const o = []; for (let i = 0; i < g.length; i += 2) o.push([g[i] / 10, g[i + 1] / 10]); return o; });
  const free = (o, list, m) => corners(o).every(c => inMap(c[0], c[1], 8) && !wet(c[0], c[1]) && near(c[0], c[1]).d > WALL + 2) && near(o.x + Math.sin(o.a) * o.d / 2, o.z + Math.cos(o.a) * o.d / 2).d > WALL + 2 && !rail.some(p => hyp(p[0] - o.x, p[1] - o.z) < o.d / 2 + 2.5) && !list.some(q => clash(o, q, m));
  // landmarks that stay
  const lm = [], placed = []; for (const l of D.lm) { const r = RENAME[id][l[1]]; if (r === null) continue; const k = LANDMARKS[l[0]]({ t: l[1], c1: l[5] || undefined, c2: l[6] || undefined }); lm.push(r ? [l[0], r, ...l.slice(2)] : l); placed.push({ x: l[2] / 10, z: l[3] / 10, a: l[4] / 100, w: k.w, d: k.d }); }
  // businesses, closest to the road first
  const seen = [], L = []; for (const [name0, cat, la, lo, bl = 0, bw = 0, lv = 0] of [...all[id], ...(BY_ADDRESS[id] || [])]) {
    const name = NICE[name0] ?? name0; if (!name || NOT.test(cat) || DROP.some(r => r.test(name))) continue; const [X, Z] = f.proj([la, lo]), x = (X - ox) * S, z = (Z - oz) * S, q = near(x, z), real = q.d / S; if (real > (REACH[id] || 150)) continue;
    const key = norm(name).slice(0, 15), dup = seen.find(s => s.key === key && hyp(s.x - x, s.z - z) / S < 260); if (dup) { if (cat === 'fuel') dup.o.cat = 'fuel'; continue; } if (lm.some(l => norm(l[1]).startsWith(key))) continue;
    const p = P[q.i], h = hd(q.i), side = -((x - p.x) * Math.cos(h) - (z - p.z) * Math.sin(h)) >= 0 ? 1 : -1, o = { name, cat, i: q.i, side, real, bl, bw, lv }; L.push(o); seen.push({ key, x, z, o }); }
  L.sort((a, b) => a.real - b.real); const bld = [], lost = []; let far = 0;
  for (const b of L) {
    const gas = b.cat === 'fuel', own = /fast_food|supermarket|wholesale|pharmacy|doityourself|car_parts|bank|car$/.test(b.cat) && b.bl * b.bw > 150 && b.bl < 200, big = own && b.bl * b.bw > 1200, g = gas && LANDMARKS.gasstation({ t: b.name });
    const w = gas ? g.w : own ? clamp(Math.max(b.bl, b.bw) * SCALE, 11, big ? 30 : 17) : clamp(6.5 + b.name.length * .16, 8, 11), d = gas ? g.d : own ? clamp(Math.min(b.bl, b.bw) * SCALE, 9, 18) : 11; let ok = null;
    for (let k = 0; k <= 60 && !ok; k++) { const i = (b.i + (k % 2 ? -1 : 1) * Math.ceil(k / 2) + n) % n; if (air(i)) continue; const h = hd(i), p = P[i]; for (const back of [0, 1.5, 4]) { const lat = b.side * (WALL + 3 + d / 2 + back), o = { x: p.x - Math.cos(h) * lat, z: p.z + Math.sin(h) * lat, w, d, a: h + b.side * Math.PI / 2 }; if (free(o, placed, own || gas ? 1 : .05)) { ok = o; far = Math.max(far, Math.ceil(k / 2) * DS); break; } } }
    if (!ok) { lost.push(b.name); continue; } placed.push(ok); const c = [dm(ok.x), dm(ok.z)], a = Math.round(ok.a * 100);
    if (gas) lm.push(['gasstation', b.name, ...c, a, ...({ BP: ['#1f7a3f', '#ffd21f'], Shell: ['#ffcf1f', '#d42a1e'], Mobil: ['#1d4fa3', '#d42a1e'], Speedway: ['#c8202b', '#ffffff'] }[b.name] || ['#24507a', '#f0b429'])]); else bld.push([...c, dm(w), dm(d), a, own ? 5 : 1, own ? 1 : clamp(b.lv || 2, 1, 3), b.name, b.cat]);
  }
  const named = bld.length; for (const o of D.bld) { const q = { x: o[0] / 10, z: o[1] / 10, w: o[2] / 10, d: o[3] / 10, a: o[4] / 100 }; if (!placed.slice(0, lm.length + named).some(p => clash(q, p, .05))) bld.push(o); }
  fs.mkdirSync(at('../js/places/'), { recursive: true }); fs.writeFileSync(at(`../js/places/${id}.js`), `// Generated by tools/build-places.mjs from OpenStreetMap data (© OpenStreetMap contributors, ODbL). Do not edit. Looks only.\nexport default ${JSON.stringify({ lm, bld })};\n`);
  console.log(id, 'S', S.toFixed(2), 'names found', L.length, 'placed', named, 'gas', lm.filter(l => l[0] === 'gasstation').length, 'furthest moved along the road', far + ' m', 'others', bld.length - named, 'no room:', lost.join(', ')); console.log('  ', bld.slice(0, named).map(b => b[7]).join(' | '));
}
