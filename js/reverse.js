// The same real roads, driven the other way: turns a course's data around before track.js unpacks it.
const NEAR = 28;                                                          // samples: a boost pad this close before a jump belongs to the jump
export function reversed(d) {
  if (d.shore) throw new Error('a lakeside course only goes one way');       // the rules keep the lake on the right
  const n = d.n, f = i => ((n - i) % n + n) % n, turn = a => a.map((_, i) => a[f(i)]), span = r => (r ? [n - r[1], n - r[0]] : r), at = new Array(n);
  d.road.forEach(([i, r], k) => { const e = d.road[k + 1]?.[0] ?? n; for (let q = i; q < e; q++) at[q] = r; }); const road = []; turn(at).forEach((r, i) => { if (!road.length || road.at(-1)[1] !== r) road.push([i, r]); });
  // a jump keeps its run-up: over water it is mirrored across the water, elsewhere it stands where it stood
  const gap = span(d.gap), flip = r => (r.glide && gap ? gap[0] - (d.gap[0] - r.i) : f(r.i + r.len - 1)), pads = d.pads.map(([i, lat]) => { const r = d.ramps.find(q => q.i > i && q.i - i < NEAR); return [((r ? flip(r) - (r.i - i) : f(i)) % n + n) % n, -lat]; });
  return { ...d, rev: 1, x: turn(d.x), y: turn(d.y), z: turn(d.z), road, gap, trail: span(d.trail), bridges: (d.bridges || []).map(span), ramps: d.ramps.map(r => ({ ...r, i: flip(r) })).sort((a, b) => a.i - b.i), pads: pads.sort((a, b) => a[0] - b[0]),
    boxes: d.boxes.map(f).sort((a, b) => a - b), bones: d.bones.map(([i, lat, c]) => [f(i + 2 * (c - 1)), -lat, c]), signs: (d.signs || []).map(([i, a, b]) => [f(i), b, a]), xing: (d.xing || []).map(f) };
}
