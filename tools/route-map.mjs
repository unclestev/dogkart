// Draws docs/routes.svg: the five proposed routes over the real roads and water.
import fs from 'node:fs';
import { ROUTES } from './routes.mjs';
import { loadOsm, followRoute } from './route.mjs';
const W = 460, H = 460, esc = s => s.replace(/&/g, '&amp;'), out = [];
Object.entries(ROUTES).forEach(([id, r], n) => {
  const osm = loadOsm(id), f = followRoute(r, osm);
  console.log(id, Math.round(f.len) + ' m', f.roads.join(' > '));
  const xs = f.pts.map(p => p.x), zs = f.pts.map(p => p.z);
  const cx = (Math.min(...xs) + Math.max(...xs)) / 2, cz = (Math.min(...zs) + Math.max(...zs)) / 2;
  const s = 340 / Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...zs) - Math.min(...zs));
  const T = ([x, z]) => ((x - cx) * s + W / 2).toFixed(1) + ' ' + ((z - cz) * s + H / 2 + 14).toFixed(1);
  const path = (g, close) => 'M' + g.map(p => T(f.proj(p))).join('L') + (close ? 'Z' : '');
  let d = '';
  for (const e of osm) if (e.t.natural === 'water' && e.g && e.g.length > 3) d += `<path d="${path(e.g, true)}" fill="#a9d4ea"/>`;
    else if (e.m && e.t.natural === 'water') d += `<path d="${e.m.map(g => path(g)).join('')}" fill="#a9d4ea" stroke="#6fb2d3" stroke-width="1.5" fill-rule="evenodd"/>`;
  for (const e of osm) if (e.t.waterway && e.g) d += `<path d="${path(e.g)}" fill="none" stroke="#8cc3df" stroke-width="${e.t.waterway === 'river' ? 9 : 2}"/>`;
  for (const e of osm) if ((e.t.highway || e.t.railway) && e.g && e.g.length > 1) d += `<path d="${path(e.g)}" fill="none" stroke="${e.t.railway ? '#777' : '#c9c4b8'}" stroke-width="${e.t.railway ? 1 : 2}"/>`;
  for (const e of osm) if (id === 'oswego' && e.t.name === 'Oswego High School' && e.t.amenity === 'school' && e.g) { const c = T(f.proj([41.6815, -88.3412])).split(' '); d += `<path d="${path(e.g, true)}" fill="#f2cf73" stroke="#b8860b"/><text x="${c[0]}" y="${c[1]}" text-anchor="middle" font-size="13" font-weight="700" fill="#5a4100">Oswego High School</text>`; }
  f.pts.forEach((p, i) => { const q = f.pts[(i + 1) % f.pts.length]; d += `<path d="M${T([p.x, p.z])}L${T([q.x, q.z])}" stroke="${p.road === null ? '#e0912f' : '#d43d2a'}" stroke-width="6" stroke-linecap="round"/>`; });
  const seen = new Set();
  f.pts.forEach((p, i) => {
    const nm = p.road === null ? 'invented jump' : p.road; if (!nm || seen.has(nm)) return; seen.add(nm);
    const run = f.pts.filter(q => q.road === p.road), m = run[Math.floor(run.length / 2)], [x, y] = T([m.x, m.z]).split(' ');
    d += `<text x="${x}" y="${y}" dy="-7" text-anchor="middle" font-size="12" font-weight="600" fill="#1d2a33" stroke="#fff" stroke-width="3.5" paint-order="stroke">${esc(nm)}</text>`;
  });
  const ox = (n % 3) * (W + 16), oy = Math.floor(n / 3) * (H + 16);
  out.push(`<svg x="${ox}" y="${oy}" width="${W}" height="${H}"><rect width="${W}" height="${H}" fill="#f3f0e8"/>${d}<rect width="${W}" height="34" fill="#1d2a33"/><text x="12" y="23" font-size="16" font-weight="700" fill="#fff">${r.name}</text><text x="${W - 12}" y="23" text-anchor="end" font-size="13" fill="#cfe3ee">real loop ${(f.len / 1609).toFixed(1)} mi</text></svg>`);
});
fs.writeFileSync(new URL('../docs/routes.svg', import.meta.url), `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${3 * W + 32} ${2 * H + 46}" font-family="Segoe UI, Helvetica, Arial, sans-serif"><rect width="100%" height="100%" fill="#fff"/>${out.join('')}<text x="${2 * (W + 16)}" y="${H + 50}" font-size="15" fill="#1d2a33">Red: real roads. Orange: invented for the game.</text><text x="0" y="${2 * H + 38}" font-size="12" fill="#555">Map data © OpenStreetMap contributors (ODbL)</text></svg>`);
