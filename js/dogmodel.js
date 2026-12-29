// Builds a dog and its kart from simple shapes. Coats are painted per vertex, so each racer is only a few draw calls.
import * as THREE from '../vendor/three/three.module.min.js';
const V = (x, y, z) => new THREE.Vector3(x, y, z), col = c => new THREE.Color(c), mixc = (a, b, t) => a.clone().lerp(b, t);
const sm = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
const noise = (x, y, z) => Math.sin(x * 7.1 + Math.sin(y * 5.3) * 1.7) * Math.sin(y * 6.7 + z * 3.1) * Math.sin(z * 8.3 + x * 2.2);

export class Builder { // merges coloured shapes into one geometry. o.mt = what it is made of (MT in shade.js), o.uv = a place in a picture, two numbers per corner
  constructor() { this.p = []; this.n = []; this.c = []; this.i = []; this.m = []; this.u = []; }
  add(geo, o = {}) {
    const m = new THREE.Matrix4().compose(o.at || V(0, 0, 0), new THREE.Quaternion().setFromEuler(new THREE.Euler(...(o.rot || [0, 0, 0]), o.order || 'XYZ')), o.scale || V(1, 1, 1));
    const g = geo, P = g.attributes.position, N = g.attributes.normal, nm = new THREE.Matrix3().getNormalMatrix(m), b = this.p.length / 3, v = V(0, 0, 0), w = V(0, 0, 0), q = V(0, 0, 0), base = typeof o.color === 'function' ? null : col(o.color || '#fff');
    for (let k = 0; k < P.count; k++) { q.fromBufferAttribute(P, k); v.copy(q).applyMatrix4(m); w.fromBufferAttribute(N, k).applyMatrix3(nm).normalize(); this.p.push(v.x, v.y, v.z); this.n.push(w.x, w.y, w.z); const c = base || o.color(v, q, w); this.c.push(c.r, c.g, c.b); if (o.mt) this.m[b + k] = o.mt; if (o.uv) { this.u[(b + k) * 2] = o.uv[k * 2]; this.u[(b + k) * 2 + 1] = o.uv[k * 2 + 1]; } }
    if (g.index) for (let k = 0; k < g.index.count; k++) this.i.push(b + g.index.getX(k)); else for (let k = 0; k < P.count; k++) this.i.push(b + k);
    return this;
  }
  geometry() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); if (this.m.length) g.setAttribute('mt', new THREE.Float32BufferAttribute(Float32Array.from({ length: this.p.length / 3 }, (_, i) => this.m[i] || 0), 1)); if (this.u.length) g.setAttribute('uv', new THREE.Float32BufferAttribute(Float32Array.from({ length: this.p.length / 3 * 2 }, (_, i) => this.u[i] ?? .25), 2)); g.setIndex(this.i); return g; }
}
export const ball = (w = 22, h = 16) => new THREE.SphereGeometry(1, w, h);
export const cap = (r, l, s = 10) => new THREE.CapsuleGeometry(r, l, 5, s);
export const box = (x, y, z, r = 0) => { if (!r) return new THREE.BoxGeometry(x, y, z); const s = new THREE.Shape(), a = x / 2 - r, b = y / 2 - r; s.absarc(a, b, r, 0, Math.PI / 2); s.absarc(-a, b, r, Math.PI / 2, Math.PI); s.absarc(-a, -b, r, Math.PI, Math.PI * 1.5); s.absarc(a, -b, r, Math.PI * 1.5, Math.PI * 2); const g = new THREE.ExtrudeGeometry(s, { depth: z - r, bevelEnabled: true, bevelSize: r * .5, bevelThickness: r * .5, bevelSegments: 2, curveSegments: 4 }); g.translate(0, 0, -(z - r) / 2); return g; };

export function coat(D) { // returns painters for the body and head; v = position in the part's own space
  const [bs, un, pat, ex] = D.coat, B = col(bs), U = col(un), X = col(ex || bs), W = col('#f7f4ec');
  const brindle = (v, c) => { const s = Math.sin(v.y * 30 + Math.sin(v.x * 9 + v.z * 6) * 2.4 + v.z * 13 + Math.sin(v.y * 7) * 2), k = sm(.05, .55, s) * (.72 + .28 * noise(v.x * 2, v.y * 2, v.z * 2)); return mixc(c, X, k * .92); };
  const body = v => {
    const front = sm(.05, .26, v.z), low = sm(.62, .4, v.y); let c = mixc(B, U, front * .85 * (1 - Math.min(1, Math.abs(v.x) * 2.6)) + low * .3);
    if (pat === 'saddle') c = mixc(c, X, sm(.12, -.06, v.z) * sm(.42, .6, v.y));
    if (pat === 'husky') c = mixc(B, U, Math.max(sm(.02, .16, v.z), low * .7));
    if (pat === 'corgi') c = mixc(B, U, sm(.06, .15, v.z));
    if (pat === 'patch') c = mixc(B, X, sm(.12, .2, v.z + Math.sin(v.y * 9) * .03) * sm(.34, .16, Math.abs(v.x)));
    if (pat === 'brindle') { c = brindle(v, mixc(B, U, front * .5)); c = mixc(c, W, sm(.17, .24, v.z) * sm(.13, .05, Math.abs(v.x) + Math.abs(v.y - .72) * .35)); }
    if (D.fluff || D.curly) c = c.clone().multiplyScalar(1 + noise(v.x * 6, v.y * 6, v.z * 6) * .07);
    return c;
  };
  const head = v => { // head space: +z forward, y up, skull radius about 0.3
    const ax = Math.abs(v.x), face = sm(.05, .25, v.z), snout = sm(.26, .36, v.z); let c = mixc(B, U, snout * .7 + sm(-.02, -.2, v.y) * .5);
    if (pat === 'saddle') c = mixc(mixc(B, X, sm(.1, -.12, v.z) * .8), X, snout * sm(.12, .2, v.z) * (v.y > -.13 ? .92 : .5));
    if (pat === 'husky') { const m = sm(.0, .1, v.z) * Math.max(sm(.1, -.02, v.y), sm(.05, .09, ax) * sm(.24, .15, ax) * sm(.24, .14, v.y)); c = mixc(B, W, Math.max(m, snout)); }
    if (pat === 'corgi') c = mixc(B, W, Math.max(face * sm(.075, .035, ax), snout, sm(-.06, -.16, v.y) * face));
    if (pat === 'patch') c = mixc(B, X, Math.max(face * sm(.08, .04, ax), snout * .95));
    if (pat === 'brindle') { c = brindle(v, mixc(B, U, face * .3)); c = mixc(c, X, snout * .72); }
    if (pat === 'mask') c = mixc(B, X, Math.max(snout, sm(.12, .24, v.z) * sm(.08, -.04, v.y) * .95, sm(.11, .05, Math.hypot(ax - .12, v.y - .07)) * face * .7));
    if (D.curly) c = c.clone().multiplyScalar(1 + noise(v.x * 7, v.y * 7, v.z * 7) * .08);
    return c;
  };
  return { body, head, B, U, X, brindle };
}

const MAT = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .82, metalness: 0 });
const PAINT = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .34, metalness: .12 });

/** The dog sits with its hips at the origin, facing +z. Returns a group with .head, .tail and .paws to animate. */
export function makeDog(D) {
  const g = new THREE.Group(), C = coat(D), W = (D.wide || 1), b = D.bulk, S = D.size;
  const fur = (geo, amt) => { if (!D.curly) return geo; const p = geo.attributes.position, n = geo.attributes.normal; for (let k = 0; k < p.count; k++) { const q = noise(p.getX(k) * 3.4, p.getY(k) * 3.4, p.getZ(k) * 3.4) * amt; p.setXYZ(k, p.getX(k) + n.getX(k) * q, p.getY(k) + n.getY(k) * q, p.getZ(k) + n.getZ(k) * q); } return geo; };
  // torso: hips, ribs, chest, neck
  const T = new Builder(), lean = D.lean ? .88 : 1;
  T.add(fur(ball(), .1), { at: V(0, .2, -.04), scale: V(.29 * b * W * lean, .25, .29), color: C.body });
  T.add(fur(ball(), .08), { at: V(0, .44, .0), scale: V(.255 * b * W * (D.lean ? .84 : 1), .33, .235 * (D.lean ? .92 : 1)), rot: [.1, 0, 0], color: C.body });
  T.add(fur(ball(), .08), { at: V(0, .6, .075), scale: V(.25 * b * W, .21, .21), color: C.body });
  T.add(cap(.145 * (D.lean ? .9 : 1) * (.7 + b * .3), .2, 16), { at: V(0, .78, .075), rot: [.22, 0, 0], color: C.body });
  if (D.fluff) T.add(ball(18, 12), { at: V(0, .7, .1), scale: V(.235, .2, .2), color: C.body });
  T.add(new THREE.TorusGeometry(.158 * (.72 + b * .28), .026, 8, 22), { at: V(0, .8, .08), rot: [Math.PI / 2 + .22, 0, 0], color: D.kart });
  T.add(new THREE.CylinderGeometry(.036, .036, .012, 14), { at: V(0, .75, .25 + (b - 1) * .05), rot: [Math.PI / 2 - .2, 0, 0], color: '#f3c93f' });
  for (const s of [-1, 1]) { T.add(ball(14, 10), { at: V(s * .23 * b * W, .13, .17), scale: V(.1, .1, .23), color: C.body }); T.add(ball(12, 8), { at: V(s * .24 * b * W, .08, .4), scale: V(.075, .065, .12), color: v => mixc(C.body(v), C.U, .5) }); }
  g.add(new THREE.Mesh(T.geometry(), MAT));
  // front legs reach for the wheel
  const paws = new THREE.Group(), L = new Builder(); for (const s of [-1, 1]) {
    const a = V(s * .19 * b * W, .56, .12), e = S > 1.1 ? V(s * .13, .37, .56) : V(s * .12, .5, .53), d = e.clone().sub(a), q = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.clone().normalize()));
    L.add(cap(.066 * (.65 + b * .35), d.length() * .78, 12), { at: a.clone().add(e).multiplyScalar(.5), rot: [q.x, q.y, q.z], color: C.body }); L.add(ball(12, 9), { at: e, scale: V(.078, .068, .085), color: v => (D.id === 'mutt' ? col('#f0ece2') : mixc(C.body(v), C.U, .7)) });
  } paws.add(new THREE.Mesh(L.geometry(), MAT)); g.add(paws);
  // head
  const head = new THREE.Group(), H = new Builder(), m = D.muzzle, mw = D.jowl ? 1.32 : D.wide ? 1.16 : D.id === 'dachshund' || D.id === 'poodle' ? .82 : 1, hw = D.wide ? 1.13 : D.id === 'dachshund' || D.id === 'poodle' ? .86 : 1;
  H.add(fur(ball(28, 22), .05), { at: V(0, 0, 0), scale: V(.268 * hw, .25, .262), color: C.head });
  for (const s of [-1, 1]) H.add(ball(14, 10), { at: V(s * .125 * hw, -.075, .11), scale: V(.12, .11, .12), color: C.head });
  const ml = .13 + .17 * m, mz = .19 + ml * .42; // muzzle: bridge, lips, chin
  H.add(ball(22, 16), { at: V(0, -.055, mz), scale: V(.122 * mw, .092, ml * .82), color: C.head });
  for (const s of [-1, 1]) H.add(ball(16, 12), { at: V(s * .052 * mw, -.095 - (D.jowl ? .03 : 0), mz + ml * .27), scale: V(.079 * mw, .067 + (D.jowl ? .035 : 0), ml * .52), color: C.head });
  H.add(ball(14, 10), { at: V(0, -.155, mz + ml * .1), scale: V(.078 * mw, .036, ml * .55), color: v => C.head(v).clone().multiplyScalar(.92) });
  const nz = mz + ml * .78; H.add(ball(14, 10), { at: V(0, -.03, nz), scale: V(.05 * (mw * .5 + .5), .037, .034), color: '#17130f' });
  H.add(ball(14, 10), { at: V(0, -.158, mz + ml * .46), scale: V(.05, .014, ml * .42), rot: [.28, 0, 0], color: '#e8707c' });
  if (D.curly) { H.add(fur(ball(20, 16), .12), { at: V(0, .2, -.03), scale: V(.23, .19, .22), color: C.head }); }
  const E = new Builder(), ec = D.eye || (D.id === 'blacklab' ? '#7a4a20' : '#5a3216'), ex = .112 * hw, ey = .058, ez = .213; for (const s of [-1, 1]) {
    E.add(ball(16, 12), { at: V(s * ex, ey, ez), scale: V(.052, .056, .036), color: '#fbfaf5' }); E.add(ball(14, 10), { at: V(s * (ex - .003), ey - .002, ez + .017), scale: V(.04, .043, .026), color: ec });
    E.add(ball(10, 8), { at: V(s * (ex - .004), ey - .002, ez + .031), scale: V(.023, .026, .015), color: '#0c0a09' }); E.add(ball(8, 6), { at: V(s * ex + .012, ey + .018, ez + .041), scale: V(.009, .009, .006), color: '#ffffff' });
    H.add(ball(12, 8), { at: V(s * ex, ey + .06, ez - .008), scale: V(.062, .021, .034), rot: [0, 0, s * -.05], color: v => C.head(v).clone().multiplyScalar(D.coat[2] === 'mask' ? .6 : .93) });
  }
  // ears
  const ec2 = col(D.earC), inner = col('#d79a8c'), earC = v => (D.coat[2] === 'brindle' ? C.brindle(v, ec2) : ec2.clone().multiplyScalar(1 + v.y * .25));
  for (const s of [-1, 1]) {
    const up = (h, w, x, tilt) => { const cg = new THREE.ConeGeometry(1, 1, 14, 5); cg.translate(0, .5, 0); H.add(cg, { at: V(s * x, .15, -.03), scale: V(w, h, .055), rot: [-.12, s * .35, s * -tilt], color: earC }); H.add(cg, { at: V(s * x * .985, .165, .008), scale: V(w * .62, h * .74, .03), rot: [-.12, s * .35, s * -tilt], color: mixc(inner, ec2, .25) }); };
    if (D.ears === 'up') up(.27, .118, .15, .14);
    if (D.ears === 'bat') { H.add(ball(18, 14), { at: V(s * .2, .25, -.03), scale: V(.088, .185, .045), rot: [-.1, s * .3, s * -.3], color: earC }); H.add(ball(16, 12), { at: V(s * .2, .245, .002), scale: V(.056, .14, .03), rot: [-.1, s * .3, s * -.3], color: mixc(inner, ec2, .2) }); }
    if (D.ears === 'flop') H.add(ball(18, 14), { at: V(s * .262 * hw, .03, -.005), scale: V(.042, .175, .118), rot: [.16, s * .22, s * .2], color: earC });
    if (D.ears === 'drop') H.add(ball(18, 14), { at: V(s * .245, -.055, -.02), scale: V(.04, .25, .13), rot: [.1, s * .2, s * .12], color: earC });
    if (D.ears === 'puff') H.add(fur(ball(18, 14), .13), { at: V(s * .27, -.05, -.02), scale: V(.09, .22, .125), rot: [0, 0, s * .12], color: earC });
    if (D.ears === 'rose') { H.add(ball(14, 10), { at: V(s * .2, .2, -.03), scale: V(.075, .062, .075), rot: [0, 0, s * -.35], color: earC }); H.add(ball(16, 12), { at: V(s * .262, .17, .035), scale: V(.034, .1, .072), rot: [.55, s * .25, s * .85], color: earC }); }
  }
  const hs = D.lean ? .97 : D.id === 'mastiff' ? 1.1 : 1.04; head.add(new THREE.Mesh(H.geometry(), MAT)); const eyes = new THREE.Mesh(E.geometry(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .15 })); head.add(eyes);
  head.position.set(0, 1.02, .17); head.scale.setScalar(hs * 1.12); g.add(head);
  // tail
  const tail = new THREE.Group(), Q = new Builder(), tc = v => C.body(V(v.x, .5, -.1)), seg = (n, r0, r1, bend, l) => { let p = V(0, 0, 0), a = .5; for (let k = 0; k < n; k++) { const r = r0 + (r1 - r0) * k / (n - 1); Q.add(ball(10, 8), { at: p.clone(), scale: V(r, r, r * 1.25), color: D.id === 'husky' && k > n * .6 ? '#f3f3f0' : tc }); a += bend; p.add(V(0, Math.sin(a) * l, -Math.cos(a) * l)); } };
  if (D.tail === 'plume') seg(9, .055, .085, .07, .062); if (D.tail === 'curl') seg(12, .06, .085, .27, .06); if (D.tail === 'whip') seg(10, .042, .016, .07, .052); if (D.tail === 'otter') seg(9, .065, .03, .04, .06); if (D.tail === 'nub') Q.add(ball(10, 8), { scale: V(.06, .06, .07), color: tc });
  if (D.tail === 'pom') { seg(5, .03, .03, .1, .06); Q.add(fur(ball(14, 10), .1), { at: V(0, .25, -.17), scale: V(.1, .1, .1), color: tc }); }
  tail.add(new THREE.Mesh(Q.geometry(), MAT)); tail.position.set(0, .2, -.27); g.add(tail);
  g.scale.setScalar(S); g.userData = { head, tail, paws }; return g;
}

/** Kart, wheels on the ground at y = 0, facing +z. */
export function makeKart(D) {
  const g = new THREE.Group(), B = new Builder(), k = D.kart, t = D.trim, dark = '#23262b', steel = '#aab2ba';
  B.add(box(.92, .13, 1.7, .05), { at: V(0, .25, -.02), color: dark });
  B.add(box(.62, .2, .62, .09), { at: V(0, .36, .78), rot: [.1, 0, 0], color: k }); B.add(ball(20, 14), { at: V(0, .36, 1.06), scale: V(.34, .15, .26), color: k }); B.add(box(.16, .03, .56, .01), { at: V(0, .485, .82), rot: [.1, 0, 0], color: t });
  B.add(cap(.055, .82, 12), { at: V(0, .25, 1.2), rot: [0, 0, Math.PI / 2], color: t });
  for (const s of [-1, 1]) { B.add(box(.24, .2, .82, .08), { at: V(s * .56, .33, -.02), color: k }); B.add(box(.05, .05, .6, .01), { at: V(s * .69, .34, -.02), color: t }); B.add(new THREE.CylinderGeometry(.055, .065, .42, 12), { at: V(s * .2, .47, -.93), rot: [Math.PI / 2 - .35, 0, 0], color: steel }); B.add(new THREE.CylinderGeometry(.04, .04, .02, 10), { at: V(s * .2, .545, -1.135), rot: [Math.PI / 2 - .35, 0, 0], color: '#0c0c0e' }); }
  B.add(box(.72, .5, .13, .07), { at: V(0, .52, -.52), rot: [-.18, 0, 0], color: t }); B.add(box(.6, .1, .55, .04), { at: V(0, .33, -.2), color: t });
  B.add(box(.6, .26, .32, .06), { at: V(0, .4, -.78), color: k });
  B.add(new THREE.CylinderGeometry(.022, .022, .42, 8), { at: V(0, .56, .52), rot: [-.95, 0, 0], color: steel });
  const body = new THREE.Mesh(B.geometry(), PAINT); g.add(body);
  const wheel = new THREE.Group(), sw = new Builder(); sw.add(new THREE.TorusGeometry(.165, .026, 8, 24), { color: '#1b1d21' }); sw.add(box(.3, .04, .02), { color: steel }); sw.add(new THREE.CylinderGeometry(.045, .045, .03, 12), { rot: [Math.PI / 2, 0, 0], color: k }); wheel.add(new THREE.Mesh(sw.geometry(), PAINT)); wheel.position.set(0, .74, .4); wheel.rotation.x = -.6; g.add(wheel);
  const W = new Builder(); W.add(new THREE.CylinderGeometry(1, 1, 1, 22), { rot: [0, 0, Math.PI / 2], color: '#1d1f22' }); W.add(new THREE.CylinderGeometry(.56, .56, 1.04, 16), { rot: [0, 0, Math.PI / 2], color: t }); W.add(new THREE.BoxGeometry(1.06, .2, .9), { color: steel }); W.add(new THREE.BoxGeometry(1.06, .9, .2), { color: steel }); const wg = W.geometry(), wheels = [];
  for (const [x, z, r, w] of [[-.62, .72, .235, .2], [.62, .72, .235, .2], [-.64, -.66, .285, .28], [.64, -.66, .285, .28]]) { const p = new THREE.Group(), q = new THREE.Mesh(wg, MAT); q.scale.set(w, r, r); p.position.set(x, r, z); p.add(q); g.add(p); wheels.push(p); }
  g.userData = { wheels, wheel, body }; return g;
}
export function makeRacer(D) { const g = new THREE.Group(), kart = makeKart(D), dog = makeDog(D), tilt = new THREE.Group(); dog.position.set(0, .36, -.2); if (D.size > 1.1) dog.position.z = -.24; if (D.size < .85) dog.position.y = .47; tilt.add(kart, dog); g.add(tilt); g.userData = { kart, dog, tilt }; return g; }
