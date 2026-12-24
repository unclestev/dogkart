// Fetches real ground heights (Open-Meteo, Copernicus DEM 90 m) on a 20 x 20 grid per course into tools/elev/.
import fs from 'node:fs';
import { ROUTES } from './routes.mjs';
import { loadOsm, followRoute } from './route.mjs';
const N = 20, only = process.argv.slice(2); fs.mkdirSync(new URL('./elev/', import.meta.url), { recursive: true });
for (const [id, r] of Object.entries(ROUTES)) {
  if (only.length && !only.includes(id)) continue;
  const f = followRoute(r, loadOsm(id)), xs = f.pts.map(p => p.x), zs = f.pts.map(p => p.z), pad = 700;
  const x0 = Math.min(...xs) - pad, x1 = Math.max(...xs) + pad, z0 = Math.min(...zs) - pad, z1 = Math.max(...zs) + pad;
  const [la0, lo0] = r.via[0].p, k = Math.cos(la0 * Math.PI / 180) * 111320, la = [], lo = [];
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { la.push((la0 - (z0 + (z1 - z0) * j / (N - 1)) / 110950).toFixed(5)); lo.push((lo0 + (x0 + (x1 - x0) * i / (N - 1)) / k).toFixed(5)); }
  const h = [];
  for (let i = 0; i < la.length; i += 100) {
    const q = await fetch(`https://api.open-meteo.com/v1/elevation?latitude=${la.slice(i, i + 100)}&longitude=${lo.slice(i, i + 100)}`);
    if (q.status === 429) { await new Promise(r => setTimeout(r, 21000)); i -= 100; continue; } if (!q.ok) throw new Error(id + " " + q.status); h.push(...(await q.json()).elevation); await new Promise(r => setTimeout(r, 1500));
  }
  fs.writeFileSync(new URL(`./elev/${id}.json`, import.meta.url), JSON.stringify({ n: N, x0, x1, z0, z1, h }));
  console.log(id, 'min', Math.min(...h), 'max', Math.max(...h));
}
