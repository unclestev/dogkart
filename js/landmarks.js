// Scenery buildings for the town courses. Each kind returns { b, w, d, signs }: b is a vertex-coloured Builder in metres,
// origin at ground centre, front facing +z, foundations down to y = -1.5. Signs are blank boards for the caller to letter.
import * as THREE from '../vendor/three/three.module.min.js';
import { Builder, ball, cap } from './dogmodel.js';
import { MT } from './shade.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z), PI = Math.PI;
const WHITE = '#f4f1e8', GLASS = '#7fc3dd', DARK = '#33373d', ROOF = '#4a4f57', BRICK = '#a9483a', STONE = '#d8cfba', CONC = '#b9b6ad', STEEL = '#aab2ba', LAMP = '#ffe58a';
const MADE = { [GLASS]: MT.glass, [BRICK]: MT.brick, [ROOF]: MT.roof, '#83c6de': MT.glass };

const flat = g => { const n = g.index ? g.toNonIndexed() : g; n.computeVertexNormals(); return n; };
// solid from a flat outline: plan view [x, z] raised h; front view [x, y] pushed along z; side view [z, y] pushed along x
const extrude = (pts, depth) => new THREE.ExtrudeGeometry(new THREE.Shape(pts.map(p => new THREE.Vector2(p[0], p[1]))), { depth, bevelEnabled: false });

function make() {
  const b = new Builder(), signs = [];
  const k = { b };
  k.add = (geo, color, x = 0, y = 0, z = 0, rot, scale) => { b.add(geo, { at: V(x, y, z), rot, scale, color, mt: MADE[color] }); return k; };
  k.box = (w, h, d, x, y, z, color, rot) => k.add(new THREE.BoxGeometry(w, h, d), color, x, y, z, rot);
  k.span = (x0, x1, y0, y1, z0, z1, color) => k.box(x1 - x0, y1 - y0, z1 - z0, (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, color);
  k.cyl = (r0, r1, h, x, y, z, color, s = 10, rot) => k.add(new THREE.CylinderGeometry(r0, r1, h, s), color, x, y, z, rot);
  k.facet = (r0, r1, h, x, y, z, color, s = 8, ry = PI / 8) => k.add(flat(new THREE.CylinderGeometry(r0, r1, h, s)), color, x, y, z, [0, ry, 0]);
  k.ball = (rx, ry, rz, x, y, z, color, s = 12, t = 8) => k.add(ball(s, t), color, x, y, z, undefined, V(rx, ry, rz));
  k.rod = (p, q, r, color, s = 6) => { const a = V(...p), c = V(...q), d = c.clone().sub(a), e = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.clone().normalize())); const m = a.add(c).multiplyScalar(.5); return k.cyl(r, r, d.length(), m.x, m.y, m.z, color, s, [e.x, e.y, e.z]); };
  k.plan = (pts, y, h, color) => k.add(extrude(pts.map(p => [p[0], -p[1]]), h).rotateX(-PI / 2), color, 0, y, 0);
  k.front = (pts, z, d, color) => k.add(extrude(pts, d), color, 0, 0, z);
  k.side = (pts, x, d, color) => k.add(extrude(pts, d).rotateY(-PI / 2), color, x + d / 2, 0, 0);
  // four-sided frustum (hip roof or spire) with flat faces: base w0 x d0 at y, top w1 x d1 at y + h
  k.hip = (w0, d0, w1, d1, h, x, y, z, color) => {
    const c = (w, d, yy) => [[-w / 2, yy, d / 2], [w / 2, yy, d / 2], [w / 2, yy, -d / 2], [-w / 2, yy, -d / 2]], lo = c(w0, d0, 0), hi = c(w1, d1, h), p = [];
    const tri = (a, bb, cc) => { if (V(...bb).sub(V(...a)).cross(V(...cc).sub(V(...a))).length() > 1e-6) p.push(...a, ...bb, ...cc); };
    const quad = (a, bb, cc, dd) => { tri(a, bb, cc); tri(a, cc, dd); };
    for (let i = 0; i < 4; i++) quad(lo[i], lo[(i + 1) % 4], hi[(i + 1) % 4], hi[i]);
    quad(hi[0], hi[1], hi[2], hi[3]); quad(lo[3], lo[2], lo[1], lo[0]);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.computeVertexNormals(); return k.add(g, color, x, y, z);
  };
  // framed window on a wall; ry turns it to face the sides (+PI/2 faces +x)
  k.win = (x, y, z, w, h, ry = 0, o = {}) => {
    const c = Math.cos(ry), s = Math.sin(ry), put = (dx, dy, dz, ww, hh, dd, col) => k.box(ww, hh, dd, x + dx * c + dz * s, y + dy, z - dx * s + dz * c, col, [0, ry, 0]), f = o.frame || WHITE;
    put(0, 0, .03, w + .24, h + .24, .1, f); put(0, 0, .07, w, h, .1, o.glass || GLASS);
    if (o.bar !== false) { put(0, 0, .12, .07, h, .06, f); if (!o.arch) put(0, h * .12, .13, w, .07, .06, f); }
    put(0, -h / 2 - .14, .1, w + .4, .12, .2, o.sill || f);
    if (o.arch) { const half = (r, dz, col) => k.add(new THREE.CylinderGeometry(r, r, .1, 6, 1, false, PI / 2, PI).rotateX(PI / 2), col, x + dz * s, y + h / 2, z + dz * c, [0, ry, 0]); half(w / 2 + .14, .035, f); half(w / 2, .08, o.glass || GLASS); }
    return k;
  };
  k.bulb = (r, x, y, z) => k.add(new THREE.OctahedronGeometry(r * 1.15), LAMP, x, y, z);
  // gable roof, ridge along x (axis 'x') or z; fills the triangle ends with wall colour
  k.gable = (axis, len, span, h, x, y, z, roof, wall, over = .5) => {
    const D = span / 2, a = Math.atan2(h, D), L = Math.hypot(D, h) + over, t = .22;
    if (axis === 'x') k.side([[z - D, y], [z + D, y], [z, y + h]], x, len, wall); else k.front([[x - D, y], [x + D, y], [x, y + h]], z - len / 2, len, wall);
    for (const s of [-1, 1]) {
      const u = D / 2 + Math.cos(a) * over / 2, v = h / 2 - Math.sin(a) * over / 2 + t / 2 / Math.cos(a) + .02;
      if (axis === 'x') k.box(len + over * 2, t, L, x, y + v, z + s * u, roof, [s * a, 0, 0]); else k.box(L, t, len + over * 2, x + s * u, y + v, z, roof, [0, 0, -s * a]);
    }
    const r = y + h + t / Math.cos(a) * .8; return axis === 'x' ? k.box(len + over * 2 + .1, .22, .34, x, r, z, roof) : k.box(.34, .22, len + over * 2 + .1, x, r, z, roof);
  };
  k.clock = (x, y, z, r) => { k.cyl(r * 1.18, r * 1.18, .1, x, y, z + .03, DARK, 14, [PI / 2, 0, 0]); k.cyl(r, r, .1, x, y, z + .08, '#fbf8ee', 14, [PI / 2, 0, 0]); k.box(r * .11, r * .75, .04, x, y + r * .32, z + .16, DARK); return k.box(r * .55, r * .13, .04, x + r * .24, y, z + .2, DARK); };
  k.column = (x, z, y0, y1, r, color = WHITE) => { k.cyl(r * .85, r, y1 - y0 - .3, x, (y0 + y1) / 2, z, color, 8); k.box(r * 2.5, .2, r * 2.5, x, y0 + .1, z, color); return k.box(r * 2.5, .2, r * 2.5, x, y1 - .1, z, color); };
  k.bench = (x, z, y = 0, color = '#8a5f3a') => { k.box(1.8, .1, .55, x, y + .5, z, color); k.box(1.8, .45, .1, x, y + .9, z - .3, color, [-.15, 0, 0]); for (const s of [-.75, .75]) k.box(.1, .5, .5, x + s, y + .22, z, DARK); return k; };
  k.bush = (x, z, r = .6, color = '#4f8a45') => k.add(new THREE.IcosahedronGeometry(1, 0), color, x, r * .6, z, [0, x + z, 0], V(r * 1.1, r * .95, r * 1.1));
  k.sign = (t, x, y, z, w, h, bg, fg) => { if (t) signs.push({ x, y, z, w, h, bg, fg, t }); return k; };
  k.done = () => {
    let mx = 0, mz = 0; for (let i = 0; i < b.p.length; i += 3) { mx = Math.max(mx, Math.abs(b.p[i])); mz = Math.max(mz, Math.abs(b.p[i + 2])); }
    return { b, w: Math.ceil(mx * 20) / 10, d: Math.ceil(mz * 20) / 10, signs };
  };
  return k;
}
const kind = fn => (o = {}) => { const k = make(); fn(k, o); return k.done(); };

// ---------------------------------------------------------------- civic
const school = kind((k, o) => {
  const c1 = o.c1 || '#e8731f', c2 = o.c2 || '#1d2f63', tan = '#c99c68';
  for (const s of [-1, 1]) {
    const x0 = s < 0 ? -23 : 5, x1 = s < 0 ? -5 : 23, m = (x0 + x1) / 2;
    k.span(x0, x1, -1.5, 8, -7, 5, tan).span(x0 - .1, x1 + .1, -1.5, .7, -7.1, 5.1, '#8f6e4e');
    k.span(x0 - .15, x1 + .15, 8, 8.55, -7.15, 5.15, c1).span(x0, x1, 8.55, 9, -7, 5, '#d9b88a').span(x0 + .4, x1 - .4, 9, 9.06, -6.6, 4.6, ROOF);
    for (const y of [2.35, 5.85]) {
      k.span(x0 + 1, x1 - 1, y - 1.05, y + 1.05, 5, 5.08, WHITE);
      for (let i = 0; i < 6; i++) k.box(2.3, 1.75, .1, x0 + 1.75 + i * 2.9, y, 5.09, GLASS).box(.07, 1.75, .06, x0 + 1.75 + i * 2.9, y, 5.16, WHITE);
      for (const z of [-4, 1]) k.win(s * 23, y, z, 2.2, 1.6, s * PI / 2, { bar: false });
      for (let i = 0; i < 5; i++) k.win(m - 7 + i * 3.5, y, -7, 2, 1.6, PI, { bar: false });
    }
    for (const x of [x0 + .35, x1 - .35]) k.span(x - .35, x + .35, -1.5, 8, 4.9, 5.3, '#a97f52');
    for (let i = 0; i < 6; i++) k.bush(x0 + 2 + i * 2.8, 5.9, .55);
    k.box(2.4, .8, 2, m - 3, 9.4, -2, STEEL).box(1.6, .6, 1.6, m + 4, 9.3, 0, STEEL);
  }
  // glass entrance tower
  k.span(-5, 5, -1.5, 10.6, -6, 6.6, '#b98a58').span(-3.9, 3.9, .2, 8.2, 6.6, 6.7, '#5fb1d3');
  for (let x = -3.9; x <= 3.95; x += 1.3) k.box(.12, 8, .08, x, 4.2, 6.74, WHITE);
  for (const y of [2, 4.3, 6.2, 8.2]) k.box(7.9, .14, .08, 0, y, 6.77, WHITE);
  k.span(-5.2, 5.2, 8.6, 10.2, 6.5, 6.95, '#efe4cc').span(-5.3, 5.3, 10.6, 11.1, -6.3, 6.9, c1);
  k.sign(o.t, 0, 9.4, 7.02, 9.4, 1.3, c2, '#ffffff');
  for (const s of [-1.1, 1.1]) k.box(1.7, 2.7, .08, s, 1.55, 6.82, '#2c4a63').box(.1, .6, .06, s * .35, 1.5, 6.9, STEEL);
  k.span(-6, 6, 3.3, 3.9, 6.6, 8.6, WHITE).span(-6.1, 6.1, 3.9, 4.1, 6.5, 8.7, c2);
  for (const x of [-5.5, -2.8, 2.8, 5.5]) k.column(x, 8.1, 0, 3.3, .3, c2);
  k.span(-6.2, 6.2, -1.5, .2, 6.6, 8.9, CONC);
  // flagpole and flag
  k.cyl(.3, .4, .3, 12, .15, 7.4, CONC).cyl(.07, .11, 10, 12, 5, 7.4, STEEL, 8).ball(.16, .16, .16, 12, 10.1, 7.4, '#f0c23f', 8, 6);
  for (let i = 0; i < 7; i++) k.box(2.6, .23, .06, 13.38, 9.7 - i * .23, 7.4, i % 2 ? WHITE : '#c0303a');
  k.box(1.1, .92, .1, 12.63, 9.36, 7.4, '#27407c');
});

const schoolold = kind((k, o) => {
  const w = o.c1 || '#f6f3ea', trim = o.c2 || '#7c8a8f', roof = '#5a4038';
  k.span(-7, 7, -1.5, .5, -5, 4, '#9a948a').span(-6.5, 6.5, .5, 4.4, -4.5, 3.5, w);
  for (let y = 1; y < 4.3; y += .55) k.span(-6.53, 6.53, y, y + .07, -4.53, 3.53, '#d9d5c9');
  k.gable('x', 13, 8, 2.8, 0, 4.4, -.5, roof, w, .5);
  for (const x of [-4.6, -2.5, 2.5, 4.6]) { k.win(x, 2.4, 3.54, 1, 1.9); for (const s of [-.8, .8]) k.box(.3, 2.1, .1, x + s, 2.4, 3.6, '#3f6b4a'); }
  for (const s of [-1, 1]) { for (const z of [-2.6, 1.4]) k.win(s * 6.54, 2.4, z, 1, 1.7, s * PI / 2); k.win(s * 6.5, 5.3, -.5, .8, .8, s * PI / 2); }
  // gabled entry with double door
  k.span(-1.7, 1.7, -1.5, 3.6, 3.5, 4.7, w); k.gable('z', 1.6, 3.4, 1.5, 0, 3.6, 4.1, roof, w, .25);
  k.span(-.95, .95, .5, 2.9, 4.7, 4.78, trim); for (const x of [-.43, .43]) k.box(.8, 2.2, .08, x, 1.65, 4.83, '#8a3a2c');
  k.span(-1.6, 1.6, -1.5, .25, 4.7, 5.7, CONC).span(-1.3, 1.3, .25, .5, 4.7, 5.2, CONC);
  k.sign(o.t, 0, 3.3, 4.77, 2.9, .5, '#3a4a50', '#ffffff');
  // bell cupola
  k.span(-1.1, 1.1, 6.3, 7.7, -1.6, .6, w).span(-1.25, 1.25, 7.7, 7.95, -1.75, .75, trim);
  for (const x of [-.85, .85]) for (const z of [-1.35, .35]) k.box(.22, 1.3, .22, x, 8.6, z, w);
  k.cyl(.22, .5, .65, 0, 8.55, -.5, '#c9a03a', 10).ball(.2, .2, .2, 0, 8.9, -.5, '#c9a03a', 8, 6);
  k.span(-1.2, 1.2, 9.25, 9.5, -1.7, .7, trim); k.hip(2.6, 2.6, 0, 0, 1.6, 0, 9.5, -.5, roof);
  k.span(3.6, 4.5, 5, 8.4, -2.9, -2, BRICK).span(3.5, 4.6, 8.4, 8.6, -3, -1.9, DARK);
});

const townhall = kind((k, o) => {
  const brick = o.c1 || '#a84535', trim = o.c2 || WHITE;
  k.span(-10, 10, -1.5, .9, -6.5, 3, STONE).span(-9.7, 9.7, .9, 7, -6.2, 2.7, brick);
  k.span(-10, 10, 7, 7.45, -6.5, 3, trim); k.hip(19.8, 9.3, 14, 1.2, 2.3, 0, 7.45, -1.75, ROOF);
  for (const x of [-8.2, -6, 6, 8.2]) for (const y of [2.7, 5.4]) k.win(x, y, 2.7, 1.1, 1.6);
  for (const s of [-1, 1]) for (const z of [-4.2, -.6]) for (const y of [2.7, 5.4]) k.win(s * 9.7, y, z, 1.1, 1.6, s * PI / 2);
  for (const x of [-6, 0, 6]) k.win(x, 3.6, -6.2, 1.2, 1.8, PI, { bar: false });
  // portico
  k.span(-4.8, 4.8, -1.5, .9, 3, 5.3, STONE); for (let i = 0; i < 3; i++) k.span(-4.2 + i * .1, 4.2 - i * .1, -1.5, .68 - i * .22, 5.3 + i * .4, 5.7 + i * .4, CONC);
  for (const x of [-4.2, -1.6, 1.6, 4.2]) k.column(x, 4.75, .9, 6, .34, trim);
  k.span(-4.8, 4.8, 6, 7.1, 2.7, 5.2, trim);
  k.front([[-5, 7.1], [5, 7.1], [0, 9.3]], 2.7, 2.6, trim); k.front([[-3.7, 7.35], [3.7, 7.35], [0, 8.95]], 5.3, .06, '#d5cfc0');
  for (const s of [-1, 1]) k.box(5.65, .2, 2.85, s * 2.52, 8.31, 4.05, ROOF, [0, 0, -s * .4145]);
  k.sign(o.t, 0, 6.55, 5.27, 8.4, .8, '#2b3550', '#ffffff');
  k.box(1.8, 3, .1, 0, 2.4, 2.75, trim).box(1.5, 2.8, .1, 0, 2.3, 2.79, '#3b2a20').box(.07, 2.8, .06, 0, 2.3, 2.86, '#c9a03a');
  for (const x of [-3, 3]) k.win(x, 3, 2.7, 1.1, 2.4, 0, { arch: true });
  // clock tower
  k.span(-2, 2, 8, 11.6, -3.6, .4, brick).span(-2.25, 2.25, 11.6, 11.95, -3.85, .65, trim);
  k.clock(0, 10.55, .4, .78); for (const s of [-1, 1]) k.box(.4, 3.6, .4, s * 1.85, 9.8, .3, trim);
  k.facet(1.3, 1.3, 1.6, 0, 12.75, -1.6, trim); for (const a of [0, 1, 2, 3]) k.box(.55, 1, .1, Math.sin(a * PI / 2) * 1.21, 12.7, -1.6 + Math.cos(a * PI / 2) * 1.21, DARK, [0, a * PI / 2, 0]);
  k.facet(.15, 1.6, 1.3, 0, 14.2, -1.6, '#5f8f7c').cyl(.05, .05, 1, 0, 15.3, -1.6, '#c9a03a', 6).ball(.16, .16, .16, 0, 15.85, -1.6, '#c9a03a', 8, 6);
  for (const s of [-1, 1]) for (const x of [6, 8.6]) k.bush(s * x, 3.8, .6);
});

const courthouse = kind((k, o) => {
  const brick = o.c1 || '#a9543f', stone = o.c2 || '#e0d6be', roof = '#4b5560';
  const W = { frame: stone, arch: true, bar: false }, L = { frame: stone, bar: false };
  k.span(-10, 10, -1.5, 2, -7, 3.5, '#b3a993').span(-10.15, 10.15, 2, 2.35, -7.15, 3.65, stone);
  k.span(-9.7, 9.7, 2.35, 10, -6.7, 3.2, brick).span(-9.9, 9.9, 5.8, 6.15, -6.9, 3.4, stone).span(-10.2, 10.2, 10, 10.6, -7.2, 3.9, stone);
  k.hip(20, 10.6, 13, 2.2, 2.4, 0, 10.6, -1.7, roof);
  for (const x of [-8.3, -6, 6, 8.3]) { k.win(x, 3.9, 3.2, 1, 2, 0, L); k.win(x, 7.7, 3.2, 1, 2, 0, W); k.box(.9, .9, .1, x, .9, 3.54, DARK); }
  for (const s of [-1, 1]) for (const z of [-4, .4]) { k.win(s * 9.7, 3.9, z, 1, 2, s * PI / 2, L); k.win(s * 9.7, 7.7, z, 1, 2, s * PI / 2, L); }
  for (const x of [-9.7, 9.7]) for (let y = 2.8; y < 9.8; y += 1.5) k.box(.75, .45, .3, x, y, 3.2, stone);
  // central pavilion with pediment
  k.span(-4.2, 4.2, -1.5, 10.6, 3.2, 4.6, brick).span(-4.4, 4.4, 5.8, 6.15, 3.3, 4.8, stone).span(-4.5, 4.5, 10.3, 10.9, 3, 4.9, stone);
  k.front([[-4.5, 10.9], [4.5, 10.9], [0, 13]], 3, 1.75, stone); k.cyl(.65, .65, .1, 0, 11.65, 4.78, DARK, 14, [PI / 2, 0, 0]);
  for (const x of [-2.5, 0, 2.5]) k.win(x, 7.7, 4.6, 1.15, 2.3, 0, W);
  for (const x of [-2.5, 2.5]) k.win(x, 3.9, 4.6, 1.15, 2.1, 0, L);
  k.win(0, 3.6, 4.6, 1.8, 2.3, 0, { frame: stone, arch: true, glass: '#4a3022', sill: stone });
  k.sign(o.t, 0, 9.9, 4.68, 7.6, .7, '#2f2a24', '#f3e9cf');
  // front steps and cheek walls
  for (let i = 0; i < 5; i++) k.span(-3, 3, -1.5, 2.35 - i * .47, 4.6 + i * .54, 5.14 + i * .54, i % 2 ? CONC : '#cbc7bc');
  for (const s of [-1, 1]) { k.span(s * 3.4 - .4, s * 3.4 + .4, -1.5, 1.5, 4.6, 7.3, stone); k.cyl(.06, .08, 1.3, s * 3.4, 2.15, 6.9, DARK, 8); k.bulb(.26, s * 3.4, 3, 6.9); }
  // bell tower
  k.span(-2.5, 2.5, 10.6, 14.2, -3.6, 1.4, brick).span(-2.8, 2.8, 14.2, 14.6, -3.9, 1.7, stone);
  k.clock(0, 12.9, 1.4, .9);
  for (const x of [-1.65, 1.65]) for (const z of [-2.75, .55]) k.column(x, z, 14.6, 17, .28, stone);
  k.cyl(.35, .75, 1, 0, 15.9, -1.1, '#c9a03a', 10); k.span(-2.2, 2.2, 17, 17.4, -3.3, 1.1, stone);
  k.ball(1.75, 1.6, 1.75, 0, 17.4, -1.1, '#6f9c88', 10, 6).cyl(.35, .4, .8, 0, 19.1, -1.1, stone, 8).cyl(0, .5, .7, 0, 19.8, -1.1, '#6f9c88', 8);
  for (const s of [-1, 1]) { k.span(s * 8 - .4, s * 8 + .4, 11, 13.8, -4.6, -3.8, brick).box(1, .25, 1, s * 8, 13.9, -4.2, stone); for (const x of [5.4, 8]) k.bush(s * x, 4.3, .65); }
});

const library = kind((k, o) => {
  const brick = o.c1 || '#b5593f', metal = o.c2 || '#43606b';
  k.span(-10, 10, -1.5, 3.8, -6.5, 2.5, brick).span(-10.1, 10.1, -1.5, .4, -6.6, 2.6, '#8e8a82');
  // angled roof plane rising toward the front, glazed wedge under it
  const y0 = 3.9, y1 = 6.2, za = -6.9, zb = 4, a = Math.atan2(y1 - y0, zb - za), len = Math.hypot(y1 - y0, zb - za);
  k.side([[-6.4, 3.8], [2.4, 3.8], [2.4, 5.7], [-6.4, 3.95]], 0, 19.8, '#9ed0e2');
  for (const x of [-9.93, -5, 0, 5, 9.93]) k.box(.14, 1.9, .1, x, 4.75, 2.46, WHITE);
  k.box(21, .3, len, 0, (y0 + y1) / 2 + .15, (za + zb) / 2, metal, [-a, 0, 0]).box(21.1, .35, .25, 0, y1 + .15, zb, WHITE);
  // glass reading room
  k.span(-2.4, 9, .1, 3.5, 2.5, 3.4, '#6fbad8').span(-2.6, 9.2, 3.5, 3.8, 2.4, 3.6, WHITE);
  for (let x = -2.4; x <= 9.01; x += 1.9) k.box(.14, 3.4, .1, x, 1.8, 3.45, WHITE);
  k.box(11.4, .1, .06, -2.4 + 5.7, 2.6, 3.47, WHITE);
  for (const x of [1.4, 3.3]) k.box(.08, .5, .06, x + .25, 1.2, 3.52, DARK);
  for (const x of [-2.8, 9.4]) k.cyl(.12, .12, 5.5, x, 2.75, 3.6, DARK, 8);
  for (const x of [-8.6, -6.6, -4.6]) k.win(x, 1.7, 2.5, 1, 1.6, 0, { bar: false });
  for (const s of [-1, 1]) for (const z of [-4, -1]) k.win(s * 10, 2, z, 1.6, 1.5, s * PI / 2);
  for (const x of [-6, -2, 2, 6]) k.win(x, 2, -6.5, 1.8, 1.4, PI, { bar: false });
  k.sign(o.t, -6.4, 3.15, 2.57, 6.4, .8, '#2f3f46', '#ffffff');
  k.span(-10, 10, -1.5, .1, 2.5, 6.5, CONC);
  // book drop and bench
  k.box(1, 1.2, .9, -7.5, .7, 5, '#2e6fb5').cyl(.45, .45, 1, -7.5, 1.3, 5, '#2e6fb5', 10, [0, 0, PI / 2]).box(.7, .14, .1, -7.5, 1.35, 5.47, DARK);
  k.bench(-4, 5, .1).bench(6, 5, .1);
  for (const x of [-9.3, -5.9, -2, 9.2]) k.bush(x, 3.3, .5);
});

const church = kind((k, o) => {
  const wall = o.c1 || '#f4f1e8', roof = o.c2 || '#46505f';
  k.span(-4.8, 4.8, -1.5, .6, -9, 5.2, '#9a948a').span(-4.5, 4.5, .6, 5.2, -8.7, 4.9, wall);
  k.gable('z', 13.6, 9, 5.2, 0, 5.2, -1.9, roof, wall, .5);
  for (const s of [-1, 1]) for (const z of [-7, -4.2, -1.4, 1.4]) { k.win(s * 4.5, 2.6, z, .9, 2.2, s * PI / 2, { arch: true, glass: '#e0a548' }); k.box(.45, 4, .5, s * 4.7, 1.6, z + 1.4, '#d8d3c6'); }
  k.cyl(1.2, 1.2, .1, 0, 6, -8.73, '#c8556a', 12, [PI / 2, 0, 0]);
  // steeple tower at the front
  k.span(-2.1, 2.1, -1.5, 10.8, 3.8, 7.6, wall).span(-2.3, 2.3, 10.8, 11.2, 3.6, 7.8, '#d8d3c6');
  k.win(0, 1.9, 7.6, 1.7, 2.3, 0, { arch: true, glass: '#7a3b2a', sill: CONC });
  k.cyl(1.05, 1.05, .1, 0, 6.6, 7.63, WHITE, 14, [PI / 2, 0, 0]).cyl(.85, .85, .1, 0, 6.6, 7.68, '#5a8fd0', 14, [PI / 2, 0, 0]).box(.1, 1.7, .06, 0, 6.6, 7.76, WHITE).box(1.7, .1, .06, 0, 6.6, 7.77, WHITE);
  for (const x of [-3.2, 3.2]) k.win(x, 2.6, 4.9, .9, 2.2, 0, { arch: true, glass: '#e0a548' });
  k.span(-1.7, 1.7, 11.2, 13.4, 4.2, 7.2, wall);
  for (const [x, z, r] of [[0, 7.2, 0], [1.7, 5.7, PI / 2], [-1.7, 5.7, -PI / 2]]) k.win(x, 12, z, .8, 1.1, r, { arch: true, glass: DARK, bar: false, sill: '#d8d3c6' });
  k.span(-2, 2, 13.4, 13.75, 3.9, 7.5, '#d8d3c6'); k.hip(3.4, 3.4, 0, 0, 5.2, 0, 13.75, 5.7, roof);
  k.box(.18, 1.6, .18, 0, 19.4, 5.7, '#e3bb45').box(.9, .18, .18, 0, 19.65, 5.7, '#e3bb45');
  k.span(-1.8, 1.8, -1.5, .3, 7.6, 8.8, CONC);
  k.sign(o.t, 0, 4.6, 7.67, 3.8, .75, '#2f3947', '#ffffff');
  for (const x of [-3.4, 3.4]) k.bush(x, 5.8, .6);
});

const firehouse = kind((k, o) => {
  const brick = o.c1 || BRICK, red = o.c2 || '#d0222a';
  k.span(-9, 9, -1.5, 6, -6, 0, brick).span(-9.2, 9.2, 6, 6.5, -6.2, .2, STONE).span(-9, 9, 6.5, 6.6, -5.8, -.2, ROOF);
  [-3.6, 1.2, 6].forEach((x, i) => {
    k.span(x - 2.15, x + 2.15, 0, 4.25, 0, .1, STONE);
    if (i === 2) k.box(3.9, 4, .1, x, 2, .09, '#25272b');
    else { k.box(3.9, 4, .1, x, 2, .09, WHITE); for (const y of [.9, 1.8, 3.6]) k.box(3.9, .06, .06, x, y, .16, '#c6c3ba'); for (const d of [-1.3, 0, 1.3]) k.box(1, .6, .06, x + d, 2.7, .17, GLASS); }
  });
  k.span(-6, 8.6, -1.5, .06, 0, 6.2, CONC);
  for (const x of [-3, 1.5, 6]) k.win(x, 3, -6, 1.3, 1.5, PI);
  // hose tower
  k.span(-9.4, -6.2, -1.5, 11.4, -3.2, .35, '#98402f').span(-9.6, -6, 11.4, 11.8, -3.4, .55, STONE); k.hip(3.8, 4.1, 0, 0, 1.8, -7.8, 11.8, -1.45, ROOF);
  for (const y of [3, 6.2, 9.4]) k.win(-7.8, y, .35, .9, 1.4);
  for (const x of [-5, -1.2, 2.4, 6]) k.win(x, 5.55, 0, 1.3, .5, 0, { bar: false, sill: STONE });
  for (const s of [-1, 1]) for (const z of [-4.6]) k.win(s * 9, 3, z, 1.2, 1.5, s * PI / 2);
  k.sign(o.t, 3.6, 4.7, .08, 4.4, .62, '#f2ead4', '#8c1f1f');
  // fire engine nosing out of the open bay
  const x = 6;
  k.box(2.5, 1.5, 3.2, x, 1.45, 1.8, red).box(2.55, 2.1, 1.9, x, 1.75, 4.3, red).box(2.6, .2, 1.95, x, 2.9, 4.3, WHITE);
  k.box(2.15, .8, .1, x, 2.25, 5.27, '#8fd0e6').box(.08, .8, .06, x, 2.25, 5.34, red).box(2.55, .25, 5.3, x, .68, 2.8, DARK).box(2.7, .3, .35, x, .75, 5.45, STEEL);
  k.box(1.1, .45, .08, x, 1.35, 5.28, STEEL);
  for (const s of [-1, 1]) {
    for (const z of [1, 4.3]) k.cyl(.55, .55, .4, x + s * 1.2, .55, z, '#1d1f22', 12, [0, 0, PI / 2]).cyl(.25, .25, .46, x + s * 1.2, .55, z, STEEL, 10, [0, 0, PI / 2]);
    k.box(.1, .7, 1.2, x + s * 1.29, 2.2, 4.4, '#8fd0e6').box(.1, .14, 3.1, x + s * 1.27, 1.55, 1.8, WHITE).box(.3, .3, .1, x + s * .9, 1.35, 5.3, LAMP);
    k.box(.1, .1, 3.6, x + s * .55, 2.6, 1.9, STEEL);
    k.box(.5, .22, .3, x + s * .7, 3.12, 4.3, s < 0 ? '#e33' : '#2a62d8');
  }
  for (let z = .4; z < 3.8; z += .4) k.box(1.1, .07, .08, x, 2.6, z, STEEL);
  k.cyl(.18, .22, .7, -8, .35, 4.5, '#e2b32a', 8).ball(.2, .18, .2, -8, .72, 4.5, '#e2b32a', 8, 6);
});

const depot = kind((k, o) => {
  const brick = o.c1 || '#a8503c', trim = o.c2 || '#2f5d4a';
  k.span(-6, 6, -1.5, 3.4, -3, .6, brick).span(-6.1, 6.1, -1.5, .9, -3.1, .7, '#8e8578');
  k.span(-7.6, 7.6, 3.4, 3.62, -4.1, 1.8, trim); k.hip(15.2, 5.9, 8, .3, 2.2, 0, 3.62, -1.15, '#6d4a3c');
  for (const x of [-4.6, -2.6, 2.6, 4.6]) { k.win(x, 2, .6, 1, 1.6, 0, { frame: '#f0e6cc', sill: STONE }); }
  for (const s of [-1, 1]) { k.win(s * 6, 2, -1.2, 1.4, 1.6, s * PI / 2); for (const x of [4, 6]) k.rod([s * x, 2.5, .6], [s * x, 3.4, 1.6], .08, trim); }
  k.box(1.6, 2.6, .1, 0, 1.3, .65, '#f0e6cc').box(1.3, 2.4, .1, 0, 1.25, .69, trim).box(.8, .7, .06, 0, 1.9, .76, GLASS);
  k.span(-1.2, 1.2, 3.6, 4.7, .3, 1.2, brick); k.gable('z', .9, 2.4, .8, 0, 4.7, .75, '#6d4a3c', brick, .2); k.win(0, 4.3, 1.2, 1.1, .5, 0, { bar: false });
  k.span(-3.6, -2.9, 3.6, 6.6, -2, -1.4, brick).span(-3.7, -2.8, 6.6, 6.8, -2.1, -1.3, DARK);
  // platform and canopy
  k.span(-9, 9, -1.5, .25, .6, 3.6, CONC).span(-9, 9, .25, .29, 3.1, 3.35, '#e8c23c');
  for (const x of [-8, -3, 3, 8]) { k.cyl(.11, .14, 2.9, x, 1.7, 2.7, trim, 8); k.rod([x, 2.5, 2.7], [x + .55, 3.1, 2.7], .06, trim); k.rod([x, 2.5, 2.7], [x - .55, 3.1, 2.7], .06, trim); }
  k.span(-8.6, 8.6, 3.05, 3.2, 1.5, 3.3, trim).span(-8.7, 8.7, 3.2, 3.32, 1.4, 3.4, '#d8d2c2');
  k.span(-3.4, 3.4, 2.6, 3.08, 3.3, 3.42, '#f4efe0'); k.sign(o.t, 0, 2.95, 3.49, 6.4, .66, '#1f3f32', '#ffffff');
  k.bench(-5.5, 1.6, .25, trim).bench(5.5, 1.6, .25, trim);
  k.cyl(.09, .13, 3, -8.6, 1.75, 1.3, DARK, 8).cyl(.55, .55, .3, -8.6, 3.7, 1.3, DARK, 14, [PI / 2, 0, 0]); k.clock(-8.6, 3.7, 1.42, .42);
});

// ---------------------------------------------------------------- town
const theater = kind((k, o) => {
  const brick = o.c1 || '#9d4b38', accent = o.c2 || '#b4232f';
  k.span(-6, 6, -1.5, 8.6, -8, 6, brick).span(-6.2, 6.2, 8.6, 9.1, -8.2, 6.2, STONE);
  k.span(-4, 4, 9.1, 9.7, 5.4, 6.1, brick).span(-4.2, 4.2, 9.7, 9.95, 5.3, 6.2, STONE).span(-6, 6, -1.5, .5, 5.9, 6.15, '#3a2f33');
  for (const x of [-5.6, -1.9, 1.9, 5.6]) k.span(x - .3, x + .3, 4.6, 8.6, 6, 6.2, STONE);
  for (const x of [-3.8, 3.8]) k.win(x, 6.4, 6, 1.8, 2, 0, { arch: true, frame: STONE });
  for (const s of [-1, 1]) for (const z of [-5, -1, 3]) k.box(.14, 4.5, .8, s * 6.05, 3.6, z, '#8a3f30');
  // marquee
  k.span(-5.4, 5.4, 3.1, 4.9, 6, 8, accent).span(-5.55, 5.55, 4.9, 5.1, 6, 8.15, '#f0c23f').span(-5.55, 5.55, 2.9, 3.1, 6, 8.15, '#f0c23f');
  k.sign(o.t, 0, 4, 8.07, 9.8, 1.35, '#fbf6e4', '#22222a');
  for (let i = 0; i <= 18; i++) for (const y of [3, 5]) k.bulb(.1, -5.4 + i * .6, y, 8.2);
  for (const s of [-1, 1]) for (let z = 6.4; z < 7.9; z += .5) for (const y of [3, 5]) k.bulb(.1, s * 5.62, y, z);
  // vertical blade sign
  k.span(-.75, .75, 5.1, 11.4, 6.1, 7.1, accent).span(-.9, .9, 11.4, 11.7, 6, 7.2, '#f0c23f').ball(.45, .45, .45, 0, 12.1, 6.6, LAMP, 10, 6);
  for (let y = 6; y < 11; y += 1.05) k.box(.95, .6, .1, 0, y, 7.12, '#fbf6e4').box(.5, .28, .06, 0, y, 7.2, '#f0c23f');
  for (let y = 5.6; y < 11.3; y += .7) for (const x of [-.78, .78]) k.bulb(.09, x, y, 7.1);
  // ticket booth, doors and posters
  k.facet(.75, .75, 2.5, 0, 1.25, 6.7, accent).facet(.82, .82, .9, 0, 1.75, 6.7, GLASS).facet(.2, .95, .4, 0, 2.65, 6.7, '#f0c23f');
  for (const x of [-2.6, -1.4, 1.4, 2.6]) k.box(1.1, 2.6, .1, x, 1.3, 6.06, '#e9d7a4').box(.8, 2.2, .06, x, 1.35, 6.14, '#3f5a6e');
  for (const [x, c] of [[-4.6, '#3b78b0'], [4.6, '#d98a2b']]) k.box(1.5, 2.2, .1, x, 1.7, 6.06, '#f0c23f').box(1.25, 1.95, .1, x, 1.7, 6.1, c).box(.7, .7, .06, x, 2, 6.18, '#fbf6e4');
  k.span(-6, 6, -1.5, .05, 6.1, 8, '#8f5a5a');
});

const museum = kind((k, o) => {
  const wall = o.c1 || '#f7f4ec', trim = o.c2 || '#3d6b55';
  k.span(-5.2, 5.2, -1.5, .7, -4.5, 1.7, '#9b8f82').span(-5, 5, .7, 4.6, -4.3, 1.5, wall);
  for (let y = 1.1; y < 4.5; y += .42) k.span(-5.03, 5.03, y, y + .06, -4.33, 1.53, '#d8d4c8');
  k.gable('x', 10, 5.8, 2.5, 0, 4.6, -1.4, '#5b4a48', wall, .4);
  for (const x of [-5, 5]) for (const z of [-4.3, 1.5]) k.box(.22, 3.9, .22, x, 2.65, z, trim);
  for (const x of [-3.3, 3.3]) { k.win(x, 2.5, 1.54, 1.1, 1.6, 0, { frame: trim }); }
  for (const s of [-1, 1]) { k.win(s * 5.04, 2.5, -1.4, 1.1, 1.5, s * PI / 2, { frame: trim }); k.win(s * 5, 5.6, -1.4, .8, .8, s * PI / 2, { frame: trim }); }
  for (const x of [-2.6, 2.6]) k.win(x, 2.5, -4.3, 1.1, 1.5, PI, { frame: trim });
  k.box(1.5, 2.6, .1, 0, 2, 1.56, trim).box(1.2, 2.4, .1, 0, 1.95, 1.6, '#8a3a2c').ball(.08, .08, .08, .4, 1.9, 1.7, '#e3bb45', 6, 4);
  k.span(-5.2, 5.2, -1.5, .7, 1.7, 4, '#a98f6c'); for (let i = 0; i < 3; i++) k.span(-1, 1, -1.5, .52 - i * .18, 4 + i * .3, 4.3 + i * .3, '#bda585');
  for (const x of [-4.9, -1.6, 1.6, 4.9]) k.column(x, 3.75, .7, 3.55, .15, wall);
  k.box(10.9, .18, 3.1, 0, 3.95, 2.85, '#6c5856', [.2, 0, 0]).span(-5.2, 5.2, 3.4, 3.65, 3.6, 3.9, trim);
  for (const s of [-1, 1]) { k.span(s * 3.25 - 1.65, s * 3.25 + 1.65, 1.55, 1.65, 3.72, 3.82, wall); for (let x = 1.9; x < 4.9; x += .4) k.box(.08, .85, .08, s * x, 1.12, 3.77, wall); }
  k.span(2.7, 3.4, 5.4, 8, -3.2, -2.5, BRICK).span(2.6, 3.5, 8, 8.2, -3.3, -2.4, DARK);
  k.span(-2.5, 2.5, 3.68, 4.42, 4.05, 4.2, WHITE); k.sign(o.t, 0, 4.07, 4.27, 4.8, .6, trim, '#ffffff');
});

const watertower = kind((k, o) => {
  const c = o.c1 || '#d6e8f2', a = o.c2 || '#a9c8da';
  k.cyl(3.2, 3.4, 1.9, 0, -.55, 0, CONC, 14).cyl(1.6, 2.9, 4, 0, 2.4, 0, c, 14).cyl(1.3, 1.6, 11.4, 0, 10.1, 0, c, 14).cyl(1.45, 1.45, .4, 0, 9.5, 0, a, 14).cyl(3.6, 1.3, 2.4, 0, 17, 0, c, 16);
  k.ball(5.5, 4.2, 5.5, 0, 21.3, 0, c, 16, 10).cyl(5.56, 5.56, .25, 0, 20.3 - .2, 0, a, 16).cyl(1, 1.4, .5, 0, 25.6, 0, a, 12).cyl(.05, .05, 1.2, 0, 26.3, 0, DARK, 6).ball(.2, .2, .2, 0, 27, 0, '#e04040', 8, 6);
  k.box(.9, 1.9, .1, 0, .95, 2.72, '#56707e', [-.3, 0, 0]);
  for (const x of [-.25, .25]) k.rod([x, 4.4, -1.66], [x, 17, -1.42], .04, STEEL, 5);
  for (let y = 4.8; y < 16.8; y += .9) k.box(.5, .05, .05, 0, y, -1.63 + (y - 4.4) * .019, STEEL);
  k.sign(o.t, 0, 21.5, 5.58, 5.6, 1.6, c, '#1f3a5c');
});

const gazebo = kind((k, o) => {
  const w = o.c1 || WHITE, roof = o.c2 || '#3f7d55';
  k.facet(3.4, 3.5, 2.3, 0, -.35, 0, '#b8b2a4').facet(3.25, 3.25, .15, 0, .87, 0, '#a98459');
  for (let i = 0; i < 8; i++) {
    const a = i * PI / 4 + PI / 8, x = Math.sin(a) * 3, z = Math.cos(a) * 3, m = a + PI / 8, r = 3 * Math.cos(PI / 8), mx = Math.sin(m) * r, mz = Math.cos(m) * r;
    k.cyl(.11, .11, 2.9, x, 2.4, z, w, 8).rod([x, 3.3, z], [mx * .93 + x * .07, 3.82, mz * .93 + z * .07], .07, w, 5);
    if (i !== 7) { for (const y of [1.15, 1.85]) k.box(2.2, .1, .1, mx, y, mz, w, [0, m, 0]); for (let q = -2; q <= 2; q++) k.box(.08, .7, .08, mx + Math.cos(m) * q * .42, 1.5, mz - Math.sin(m) * q * .42, w, [0, m, 0]); }
  }
  for (let i = 0; i < 3; i++) k.span(-1, 1, -1.5, .75 - i * .25, 3 + i * .3, 3.3 + i * .3, '#cbc7bc');
  k.facet(3.25, 3.25, .4, 0, 4, 0, w).facet(.9, 3.75, 1.5, 0, 4.95, 0, roof).facet(.7, .7, .8, 0, 6.1, 0, w).facet(.05, 1.05, .8, 0, 6.9, 0, roof).ball(.18, .18, .18, 0, 7.4, 0, '#e3bb45', 8, 6);
  k.sign(o.t, 0, 3.95, 3.08, 2.2, .36, '#2f5d40', '#ffffff');
});

const playground = kind((k, o) => {
  const c1 = o.c1 || '#e5533d', c2 = o.c2 || '#2f7fd0', yel = '#f2c230';
  k.span(-5, 5, -1.5, .06, -4, 4, '#c9a878');
  for (const [x0, x1, z0, z1] of [[-5.15, 5.15, 4, 4.2], [-5.15, 5.15, -4.2, -4], [-5.2, -5, -4, 4], [5, 5.2, -4, 4]]) k.span(x0, x1, -1.5, .2, z0, z1, '#8a5f3a');
  // swings
  for (const x of [-4.6, .2]) for (const z of [-3.6, -1]) k.rod([x, 0, z], [x, 3, -2.3], .09, c1);
  k.rod([-4.8, 3, -2.3], [.4, 3, -2.3], .11, c1);
  for (const [x, a] of [[-3.4, .25], [-1.1, -.15]]) { const y = 3 - 2.3 * Math.cos(a), z = -2.3 + 2.3 * Math.sin(a); for (const s of [-.3, .3]) k.rod([x + s, 3, -2.3], [x + s, y, z], .025, DARK, 4); k.box(.75, .08, .3, x, y, z, yel, [-a, 0, 0]); }
  // slide tower
  for (const x of [2, 3.4]) for (const z of [-2.8, -1.4]) k.cyl(.08, .08, 3, x, 1.5, z, c2, 8);
  k.span(1.9, 3.5, 1.7, 1.85, -2.9, -1.3, '#a98459'); k.hip(1.9, 1.9, 0, 0, .9, 2.7, 3, -2.1, c1);
  const a = Math.atan2(1.55, 2.6), L = Math.hypot(1.55, 2.6);
  k.box(.8, .08, L, 2.7, 1.04, .0, yel, [a, 0, 0]); for (const s of [-.43, .43]) k.box(.08, .24, L, 2.7 + s, 1.14, .0, c1, [a, 0, 0]);
  k.box(.95, .08, .6, 2.7, .26, 1.55, yel);
  for (const x of [3.7, 4.5]) k.rod([x, 0, -2.1], [x - .02, 2.4, -2.1], .05, c2);
  for (let y = .35; y < 1.9; y += .35) k.box(.8, .06, .1, 4.1, y, -2.1, c2);
  k.box(.7, .1, .9, 3.75, 1.76, -2.1, '#a98459');
  // climbing dome
  const cx = -2.2, cz = 1.7, R = 1.8;
  for (let i = 0; i < 4; i++) k.add(new THREE.TorusGeometry(R, .06, 4, 16, PI), i % 2 ? c2 : '#3fa35a', cx, .04, cz, [0, i * PI / 4, 0]);
  for (const t of [.45, 1.0]) k.add(new THREE.TorusGeometry(R * Math.cos(t), .05, 4, 20), yel, cx, R * Math.sin(t), cz, [PI / 2, 0, 0]);
  k.ball(.14, .14, .14, cx, R + .06, cz, c1, 8, 6);
  // spring rider
  k.cyl(.14, .14, .5, 1.4, .25, 2.5, DARK, 8).ball(.55, .3, .28, 1.4, .72, 2.5, c1, 10, 6).ball(.22, .22, .2, 1.9, 1.02, 2.5, yel, 8, 6).rod([1.75, .9, 2.2], [1.75, .9, 2.8], .04, DARK);
  if (o.t) { for (const x of [3.1, 4.6]) k.box(.1, 1.1, .1, x, .55, 3.6, '#8a5f3a'); k.box(1.9, .7, .12, 3.85, 1.2, 3.6, '#8a5f3a'); k.sign(o.t, 3.85, 1.2, 3.73, 1.8, .6, '#2f6b45', '#ffffff'); }
});

// ---------------------------------------------------------------- food and fuel
const picnic = (k, x, z, c) => {
  k.box(1.8, .1, .8, x, .8, z, c);
  for (const s of [-.7, .7]) k.box(1.8, .08, .28, x, .48, z + s, c);
  for (const s of [-.65, .65]) { for (const t of [-1, 1]) k.rod([x + s, 0, z + t * .6], [x + s, .78, z + t * .22], .05, '#6b4c33'); k.box(.08, .08, 1.5, x + s, .42, z, '#6b4c33'); }
};
const awning = (k, x0, x1, y, z, a, b, n) => { const w = (x1 - x0) / n; for (let i = 0; i < n; i++) { const x = x0 + w * (i + .5), c = i % 2 ? b : a; k.box(w, .08, 1, x, y, z + .46, c, [.42, 0, 0]); k.box(w, .22, .06, x, y - .3, z + .94, c); } };
const stand = (k, o, hw, wall, trim) => {
  k.span(-hw, hw, -1.5, 3, -2.5, .8, wall).span(-hw - .1, hw + .1, -1.5, .5, -2.6, .9, trim).span(-hw - .2, hw + .2, 3, 3.25, -2.7, 1, trim);
  k.span(-hw * .72, hw * .72, 3.25, 4, .75, .95, WHITE); k.sign(o.t, 0, 3.62, 1.02, hw * 1.38, .68, trim, '#ffffff');
  k.box(2.7, 1.4, .1, -.4, 1.85, .84, WHITE).box(2.4, 1.15, .1, -.4, 1.85, .88, '#3b4a55').box(.08, 1.15, .06, -.4, 1.85, .95, WHITE).box(2.9, .12, .4, -.4, 1.15, 1, '#a98459');
  k.box(1.2, .9, .1, hw - .8, 1.8, .84, '#f2c230').box(1, .7, .06, hw - .8, 1.8, .92, '#fbf6e4');
  for (const s of [-1, 1]) k.win(s * hw, 1.8, -.9, 1, 1, s * PI / 2);
};

const icecream = kind((k, o) => {
  const c1 = o.c1 || '#ee7fa8', c2 = o.c2 || '#48b8c4';
  stand(k, o, 2.4, '#fbeed5', c2);
  awning(k, -2.3, 2.3, 2.9, .8, c1, WHITE, 9);
  k.cyl(1.15, .12, 2.6, 0, 4.55, -.9, '#d89a4e', 12);
  for (let i = 0; i < 6; i++) { const a = i * PI / 3; k.rod([Math.sin(a) * .14, 3.3, -.9 + Math.cos(a) * .14], [Math.sin(a + .9) * 1.16, 5.82, -.9 + Math.cos(a + .9) * 1.16], .04, '#b77b34', 4); }
  k.ball(1.3, 1, 1.3, 0, 6.2, -.9, '#fbe9b8', 14, 9).ball(1.05, .95, 1.05, 0, 7.25, -.9, c1, 14, 9).ball(.3, .3, .3, 0, 8.3, -.9, '#d0222a', 10, 6).rod([0, 8.5, -.9], [.3, 8.95, -.9], .04, '#4f7a36', 4);
  for (let i = 0; i < 7; i++) { const a = i * .9; k.ball(.28, .34, .28, Math.sin(a) * 1.12, 5.85, -.9 + Math.cos(a) * 1.12, '#fbe9b8', 6, 4); }
  picnic(k, .6, 2.6, c2);
});

const hotdogs = kind((k, o) => {
  const c1 = o.c1 || '#d8352c', c2 = o.c2 || '#f2c230';
  stand(k, o, 2.8, '#f6e2a8', c1);
  awning(k, -2.7, 2.7, 2.9, .8, c1, c2, 9);
  for (const x of [-1.8, 1.8]) k.box(.35, 1, .35, x, 3.75, -.9, DARK);
  const bun = '#d9954a';
  for (const s of [-1, 1]) k.add(cap(.55, 3.9, 10), bun, 0, 4.75, -.9 + s * .5, [0, 0, PI / 2]);
  k.add(cap(.4, 3.5, 10), bun, 0, 4.45, -.9, [0, 0, PI / 2]);
  k.add(cap(.45, 4.9, 10), '#b8452f', 0, 5.2, -.9, [0, 0, PI / 2]);
  const pts = []; for (let i = 0; i <= 12; i++) pts.push(V(-2.4 + i * .4, 5.66, -.9 + (i % 2 ? .24 : -.24) * (i && i < 12 ? 1 : 0)));
  k.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 60, .11, 6), '#ffd21f');
  for (const p of [pts[0], pts[12]]) k.ball(.11, .11, .11, p.x, p.y, p.z, '#ffd21f', 8, 6);
  picnic(k, .6, 2.6, c1);
});

const diner = kind((k, o) => {
  const red = o.c1 || '#d32f36', chrome = o.c2 || '#c9d1d8';
  const pill = (w, d) => { const r = d / 2, a = w / 2 - r, p = []; for (const [cx, s] of [[a, 0], [-a, PI]]) for (let i = 0; i <= 8; i++) { const t = s - PI / 2 + i * PI / 8; p.push([cx + Math.cos(t) * r, Math.sin(t) * r]); } return p; };
  const layer = (grow, y0, y1, c) => k.plan(pill(14.4 + grow, 5.6 + grow), y0, y1 - y0, c);
  layer(0, -1.5, .5, '#6b7075'); layer(.1, .5, 1.3, red); layer(.22, 1.3, 1.45, chrome); layer(.02, 1.45, 2.9, '#83c6de'); layer(.24, 2.9, 3.15, chrome); layer(.1, 3.15, 3.75, red); layer(.45, 3.75, 3.95, chrome); layer(-.9, 3.95, 4.25, '#8a949c');
  layer(.18, .72, .82, chrome); layer(.18, .98, 1.08, chrome);
  for (let x = -4.5; x <= 4.6; x += 1.5) for (const s of [-1, 1]) k.box(.12, 1.45, .08, x, 2.18, s * 2.84, chrome);
  for (const s of [-1, 1]) for (const a of [-.9, 0, .9]) k.box(.08, 1.45, .12, s * (4.4 + Math.cos(a) * 2.83), 2.18, Math.sin(a) * 2.83, chrome);
  // entrance
  k.span(-1.3, 1.3, -1.5, 3.1, 2.6, 3.3, chrome).box(1.5, 2.3, .1, 0, 1.65, 3.33, red).box(1.1, 1.3, .1, 0, 2.05, 3.37, '#83c6de').box(.08, .5, .06, .5, 1.3, 3.45, chrome);
  k.span(-1.5, 1.5, -1.5, .25, 3.3, 3.8, CONC).span(-1.6, 1.6, 3.1, 3.3, 2.5, 3.6, red);
  // rooftop board
  for (const x of [-3.4, 3.4]) k.box(.2, 1, .2, x, 4.5, 1.2, chrome);
  k.span(-4.6, 4.6, 4.6, 6.2, 1, 1.4, chrome).span(-4.4, 4.4, 4.75, 6.05, 1.4, 1.45, red);
  k.sign(o.t, 0, 5.4, 1.52, 8.6, 1.2, '#fbf6e4', '#b3121c');
  for (const x of [-4.6, 4.6]) k.ball(.35, .35, .35, x, 6.45, 1.2, LAMP, 8, 6);
});

const gasstation = kind((k, o) => {
  const c1 = o.c1 || '#1f8a5b', c2 = o.c2 || '#f2b526';
  k.span(-9, 9, -1.5, .06, -7, 7, '#8d8f92');
  // shop
  k.span(-6, 6, -1.5, 3.8, -6.8, -2.6, '#eee8da').span(-6.2, 6.2, 3.8, 4.2, -7, -2.4, c1).span(-6.15, 6.15, 3.55, 3.8, -6.9, -2.5, c2);
  for (const x of [-4.1, -1.9, 3.9]) k.win(x, 1.8, -2.6, 1.8, 2.1, 0, { frame: STEEL });
  k.box(1.5, 2.7, .1, 1.2, 1.4, -2.57, STEEL).box(1.25, 2.5, .1, 1.2, 1.35, -2.53, '#3f6b80').box(.08, .7, .06, .75, 1.35, -2.45, WHITE);
  for (const s of [-1, 1]) k.win(s * 6, 2, -4.7, 1.4, 1.3, s * PI / 2);
  k.box(1.2, 1.5, .8, -6.9, .8, -3, '#dfe8ee').box(1, .4, .06, -6.9, 1.2, -2.56, '#2e6fb5');
  // canopy and pumps
  for (const x of [-4.6, 4.6]) { k.box(.45, 4.6, .45, x, 2.3, 2.8, WHITE); k.span(x - .7, x + .7, .06, .35, 1.2, 4.6, CONC); }
  k.span(-7.5, 7.5, 4.6, 5.5, -.6, 6.4, WHITE).span(-7.62, 7.62, 4.82, 5.28, -.72, 6.52, c1).span(-7.66, 7.66, 4.6, 4.78, -.76, 6.56, c2);
  k.sign(o.t, 0, 5.05, 6.62, 7, .42, c1, '#ffffff');
  for (const x of [-4.6, 4.6]) for (const z of [1.7, 3.9]) {
    k.box(.9, 1.7, .6, x, 1.2, z, c1).box(1, .3, .7, x, 2.2, z, c2).box(.6, .45, .1, x, 1.6, z + .3, '#20262c').box(.6, .3, .06, x, 1, z + .32, WHITE);
    k.rod([x + .48, 1.5, z], [x + .65, .7, z + .2], .04, DARK).rod([x + .65, .7, z + .2], [x + .5, 1.2, z + .38], .04, DARK).box(.14, .2, .26, x + .5, 1.25, z + .38, DARK);
  }
  for (const x of [-2, 2]) k.box(1.2, .06, 1.2, x, 4.57, 3, LAMP);
  // price post without any lettering
  for (const x of [7.4, 8.4]) k.box(.16, 4, .16, x, 2, 5.8, STEEL);
  k.span(7, 8.8, 2.4, 4.6, 5.65, 5.95, c1); for (const [y, c] of [[4.1, WHITE], [3.5, c2], [2.9, WHITE]]) k.box(1.4, .38, .08, 7.9, y, 6, c);
});

// ---------------------------------------------------------------- transport and water
export const TRAIN_LEN = 66;
const train = kind(k => {
  const silver = '#c9d0d6', blue = '#2461b8', len = 16, gap = .66;
  for (let n = 0; n < 4; n++) {
    const x = -33 + len / 2 + n * (len + gap), loco = n === 3, x0 = x - len / 2, x1 = x + len / 2;
    for (const bx of [x - 5.4, x + 5.4]) { k.box(3, .45, 2.2, bx, .68, 0, '#2b2f34'); for (const q of [-.9, .9]) k.cyl(.46, .46, 2.34, bx + q, .46, 0, '#1c1e21', 8, [PI / 2, 0, 0]); }
    k.box(6, .6, 2.4, x, 1, 0, '#3a3f45');
    if (!loco) {
      k.side([[-1.25, 1.2], [1.25, 1.2], [1.52, 1.6], [1.52, 4.2], [1.15, 4.8], [-1.15, 4.8], [-1.52, 4.2], [-1.52, 1.6]], x, len, silver);
      for (const s of [-1, 1]) {
        k.box(len - .1, .42, .06, x, 2.55, s * 1.54, blue);
        for (const y of [1.95, 3.45]) for (let i = 0; i < 5; i++) k.box(1.3, .66, .06, x0 + 4.4 + i * 1.8, y, s * 1.55, '#27414f');
        for (const d of [-5.6, 5.6]) k.box(1.2, 2.3, .1, x + d, 2.4, s * 1.57, '#8f989f').box(.5, .7, .06, x + d, 2.9, s * 1.63, '#27414f');
        k.box(len - .1, .12, .06, x, 4.15, s * 1.54, blue);
      }
      k.box(gap + .2, 3, 1.8, x1 + gap / 2, 2.8, 0, '#2b2f34');
    } else {
      // streamlined cab at the +x end
      k.front([[x0, 1.2], [x1 - .4, 1.2], [x1, 2], [x1 - .3, 2.9], [x1 - 2.1, 4.7], [x0, 4.7]], -1.5, 3, blue);
      k.box(2.45, .08, 2.6, x1 - 1.16, 3.84, 0, '#27414f', [0, 0, -.785]).box(.1, .22, 2.6, x1 + .02, 1.95, 0, '#f2c230');
      for (const s of [-.85, .85]) k.box(.1, .26, .45, x1 - .04, 2.4, s, LAMP, [0, 0, .32]);
      for (const s of [-1, 1]) {
        k.box(len - 2.6, .5, .06, x - 1.2, 2.2, s * 1.52, silver).box(len - 2.6, .16, .06, x - 1.2, 2.75, s * 1.52, '#f2c230');
        k.box(.9, .8, .06, x1 - 3, 3.7, s * 1.52, '#27414f');
        for (let i = 0; i < 4; i++) k.box(1.3, 1, .06, x0 + 2.2 + i * 2, 3.7, s * 1.52, '#1a3f78');
      }
      for (const d of [-4, 0]) k.cyl(.8, .8, .15, x + d, 4.75, 0, '#2b2f34', 12);
    }
  }
});

const airliner = kind((k, o) => {
  const w = '#f4f6f8', tail = o.c1 || '#2b6cb0', grey = '#c3cad1', y = 3.4, R = 1.7;
  const rz = [PI / 2, 0, 0];
  k.cyl(R, R, 18, 0, y, .5, w, 14, rz);
  k.add(new THREE.SphereGeometry(1, 14, 8, 0, PI * 2, 0, PI / 2).rotateX(PI / 2), w, 0, y, 9.5, undefined, V(R, R, 5.5));
  k.add(new THREE.CylinderGeometry(R, .35, 6.5, 14).rotateX(PI / 2), w, 0, y, -11.75);
  k.ball(.34, .34, .25, 0, y, -14.75, grey, 8, 6);
  // cockpit glazing and cabin windows
  for (const s of [-1, 1]) k.box(.75, .5, .7, s * .48, y + .93, 12.7, '#22384a', [.55, s * .35, 0]);
  for (const s of [-1, 1]) { for (let z = -6.5; z < 8.6; z += 1.05) k.box(.08, .46, .42, s * (R - .02), y + .28, z, '#35566e'); k.box(.08, .18, 17.6, s * (R - .005), y - .32, .5, tail); k.box(.1, 1.3, .7, s * (R - .06), y - .1, 9.1, grey); }
  // wings, stabilisers and fin
  for (const s of [-1, 1]) {
    k.plan([[s * 1.2, 4], [s * 15, -4], [s * 15, -5.8], [s * 5, -2.6], [s * 1.2, -2.4]], y - 1, .3, grey);
    k.box(.16, 1.4, 1.2, s * 14.92, y - .1, -5.2, tail, [-.35, 0, 0]);
    k.plan([[s * .5, -10], [s * 6, -13.4], [s * 6, -14.7], [s * .5, -13.2]], y + .3, .22, grey);
    k.cyl(1, .82, 3.6, s * 5.6, y - 1.9, 1.3, tail, 12, rz).cyl(.82, .82, .1, s * 5.6, y - 1.9, 3.13, DARK, 12, rz).cyl(0, .35, .6, s * 5.6, y - 1.9, 3.4, grey, 8, rz).cyl(.55, .4, .8, s * 5.6, y - 1.9, -.85, '#6c737a', 10, rz).box(.25, .7, 2, s * 5.6, y - 1.1, .7, grey);
  }
  k.side([[-8.9, y + 1.1], [-13, y + 7], [-15, y + 7], [-14, y + .5]], 0, .36, tail);
  // landing gear
  for (const [x, z] of [[0, 10], [-2.4, -1.4], [2.4, -1.4]]) {
    k.cyl(.14, .14, 1.7, x, 1.35, z, STEEL, 8);
    for (const s of [-.33, .33]) k.cyl(.55, .55, .34, x + s, .55, z, '#1c1e21', 12, [0, 0, PI / 2]).cyl(.22, .22, .38, x + s, .55, z, STEEL, 8, [0, 0, PI / 2]);
  }
});

const fountain = kind((k, o) => {
  const stone = o.c1 || '#cfc8b8', water = '#8fd4ee';
  k.facet(2.5, 2.5, 2.2, 0, -.4, 0, stone, 14, 0);
  k.add(new THREE.TorusGeometry(2.25, .22, 6, 20), '#e4ded0', 0, .75, 0, [PI / 2, 0, 0]);
  k.cyl(2.25, 2.25, .2, 0, .72, 0, water, 20).cyl(.35, .5, 1.3, 0, 1.4, 0, stone, 10).cyl(1.15, .35, .4, 0, 2.15, 0, stone, 14).cyl(1.02, 1.02, .12, 0, 2.38, 0, water, 14);
  k.cyl(.16, .24, .8, 0, 2.8, 0, stone, 8).cyl(.55, .16, .25, 0, 3.3, 0, stone, 10).ball(.2, .55, .2, 0, 3.85, 0, '#d8f3fc', 8, 6);
  for (let i = 0; i < 8; i++) { const a = i * PI / 4, p = (r, y) => [Math.sin(a) * r, y, Math.cos(a) * r]; k.rod(p(.95, 2.42), p(1.3, 2.55), .035, '#d8f3fc', 4).rod(p(1.3, 2.55), p(1.58, 1.95), .04, '#d8f3fc', 4).rod(p(1.58, 1.95), p(1.74, .84), .05, '#d8f3fc', 4).ball(.16, .07, .16, ...p(1.75, .84), '#ffffff', 6, 4); }
  if (o.t) { k.box(1.5, .5, .16, 0, .34, 2.5, '#7a7468'); k.sign(o.t, 0, .34, 2.64, 1.4, .4, '#5a5448', '#f3ecd8'); }
});

const whitewater = kind((k, o) => {
  const water = o.c1 || '#4aa8d8', foam = '#f4fbff', rocks = ['#8d8a83', '#77756f', '#a29c90'];
  k.span(-9, 9, -1.5, .12, -3, 3, water);
  for (const [x0, x1, c] of [[-6.2, -5, '#72c3e6'], [-1, .6, '#3b93c6'], [4.6, 6, '#72c3e6']]) k.span(x0, x1, .12, .17, -2.9, 2.9, c);
  const rock = (x, y, z, rx, ry, rz, i) => k.add(new THREE.DodecahedronGeometry(1), rocks[i % 3], x, y, z, [i * .7, i * 1.3, i * .4], V(rx, ry, rz));
  for (let i = 0; i < 12; i++) for (const s of [-1, 1]) { const j = i + (s > 0 ? 2 : 0), r = .65 + (j * 7 % 5) * .09; rock(-8.1 + i * 1.47, .15, s * (3.1 + (j % 3) * .06), r, r * (.55 + (j % 4) * .1), r * .85, j); }
  for (const [x, z, r, i] of [[-5, -.9, .75, 1], [-2.6, 1.4, .6, 2], [3.4, -1.3, .8, 3], [6.6, .9, .65, 4]]) {
    rock(x, .25, z, r, r * .8, r, i);
    k.add(new THREE.TorusGeometry(r * 1.05, .14, 4, 8), foam, x, .14, z, [PI / 2, 0, 0]);
    for (const [dz, l] of [[-.4, 1.3], [.05, 1.8], [.45, 1.1]]) k.add(flat(new THREE.ConeGeometry(.24, l, 4)), foam, x + r + l / 2 - .2, .2, z + dz, [0, 0, -PI / 2], V(.8, 1, 1));
  }
  for (let i = 0; i < 16; i++) k.add(flat(new THREE.ConeGeometry(.34, .18 + (i % 3) * .05, 4)), foam, -8 + i * 1.07, .2, ((i * 5) % 7 - 3) * .62);
  // kayak and paddler
  const x = .9, z = .5, hull = '#f07a1f';
  k.ball(1.9, .34, .5, x, .42, z, hull, 12, 8).ball(1.55, .12, .36, x, .66, z, '#f9b233', 12, 6).cyl(.38, .38, .12, x, .76, z, DARK, 10);
  k.ball(.26, .45, .3, x, 1.12, z, '#2e8b57', 10, 6).ball(.3, .28, .34, x, 1.03, z, '#f2c230', 10, 6).ball(.25, .25, .25, x, 1.74, z, '#e9b48a', 10, 8).ball(.3, .19, .3, x, 1.9, z, '#d8352c', 10, 6);
  k.rod([x + .15, 1.65, z - 1.2], [x + .4, .55, z + 1.25], .04, DARK);
  k.box(.36, .46, .07, x + .11, 1.82, z - 1.36, '#f4f6f8', [.42, 0, 0]).box(.36, .46, .07, x + .43, .42, z + 1.38, '#f4f6f8', [.42, 0, 0]);
  for (const s of [-1, 1]) k.rod([x, 1.38, z + s * .22], [x + .27 + s * .05, 1.13, z + s * .45], .075, '#2e8b57');
  if (o.t) { for (const s of [-.9, .9]) k.box(.12, 1.8, .12, -7 + s, .9, 3.5, '#8a5f3a'); k.box(2.4, .8, .12, -7, 1.6, 3.5, '#8a5f3a'); k.sign(o.t, -7, 1.6, 3.63, 2.3, .7, '#2f5d8a', '#ffffff'); }
});

// ---------------------------------------------------------------- stadium
const stadium = kind((k, o) => {
  const c1 = o.c1 || '#e8731f', c2 = o.c2 || '#1d2f63';
  for (let i = 0; i < 6; i++) {
    const z1 = 2 - i * 1.1, h = .6 + i * .62;
    k.span(-12, 12, -1.5, h, z1 - 1.1, z1, '#aeb4ba');
    for (let s = 0; s < 6; s++) k.span(-11.8 + s * 4, -8.2 + s * 4, h, h + .22, z1 - .9, z1 - .35, (s + (i > 2 ? 1 : 0)) % 2 ? c2 : c1);
  }
  k.span(-12.1, 12.1, -1.5, .9, 2, 2.2, c2).span(-12.15, 12.15, .9, 1.02, 1.95, 2.25, WHITE);
  for (const x of [-12.15, -4, 4, 12.15]) { for (let i = 0; i < 6; i += 1) k.box(.1, .9, .1, x, 1.05 + i * .62, 1.45 - i * 1.1, STEEL); k.rod([x, 1.5, 1.45], [x, 4.6, -4.05], .05, STEEL); }
  k.span(-12.2, 12.2, -1.5, 5.2, -4.9, -4.6, '#7d858d');
  for (const x of [-5.6, 0, 5.6]) k.box(.35, 5.4, .35, x, 2.7, -5.6, '#5d646c');
  k.span(-6.5, 6.5, 5.2, 8.3, -6, -3.8, '#eef0f2').span(-6.8, 6.8, 8.3, 8.6, -6.2, -3.5, c2).span(-6.55, 6.55, 5.2, 5.5, -6.05, -3.75, c1);
  for (let x = -5.25; x <= 5.3; x += 2.1) k.box(1.9, .95, .1, x, 6.35, -3.77, '#3f6b86');
  k.sign(o.t, 0, 7.55, -3.73, 11, 1.05, c2, '#ffffff');
  for (const x of [-15.6, 15.6]) {
    k.cyl(.6, .6, 1.9, x, -.55, -4.5, CONC, 8).cyl(.18, .34, 15.2, x, 7.6, -4.5, STEEL, 8).box(2.6, 1.5, .4, x, 15.6, -4.4, DARK);
    for (const dx of [-.8, 0, .8]) for (const dy of [-.35, .35]) k.box(.55, .5, .1, x + dx, 15.6 + dy, -4.17, LAMP);
  }
  // goalpost
  const y = '#f7cd1c', gx = 14.2, gz = 4.6;
  k.cyl(.3, .3, 1.4, gx, .7, gz - 1, c1, 10).rod([gx, 0, gz - 1], [gx, 2.2, gz - 1], .15, y, 8).rod([gx, 2.2, gz - 1], [gx, 3.2, gz], .15, y, 8).rod([gx - 2.4, 3.2, gz], [gx + 2.4, 3.2, gz], .13, y, 8);
  for (const s of [-2.4, 2.4]) k.rod([gx + s, 3.2, gz], [gx + s, 8, gz], .1, y, 8);
  k.span(-13, 17, -1.5, .05, 2.4, 6, '#4f9a45'); for (let x = -11; x < 16; x += 4) k.box(.14, .04, 3.5, x, .08, 4.2, WHITE);
});

export const LANDMARKS = { school, schoolold, stadium, townhall, courthouse, library, church, firehouse, depot, theater, museum, watertower, gazebo, playground, icecream, hotdogs, diner, gasstation, train, airliner, fountain, whitewater };
