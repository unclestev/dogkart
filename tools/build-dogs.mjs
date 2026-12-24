// Sculpts every dog as smooth clay (soft-blended shapes, then a surface-net mesh with baked shading) into models/dogs/<id>.bin.
//   node tools/build-dogs.mjs [id ...]
// Two sizes of each part: "body", and "body-" for dogs far away. Same spaces as js/dogmodel.js: hips at 0, facing +z; the head has its own origin.
import { writeFileSync } from 'node:fs'; import * as THREE from '../vendor/three/three.module.min.js';
import { DOGS } from '../js/dogs.js'; import { coat } from '../js/dogmodel.js'; import { pack } from '../js/meshfile.js'; import { Clay } from './clay.mjs';
const V = THREE.Vector3, v3 = (x, y, z) => new V(x, y, z), C = c => new THREE.Color(c), cl = (v, a, b) => Math.min(b, Math.max(a, v)), sm = (a, b, v) => { const t = cl((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const M = (a, b, t) => a.clone().lerp(b, t);

export function sculpt(D) {
  const P = coat(D), W = D.wide || 1, b = D.bulk, L = D.lean ? .9 : 1, fl = D.fluff ? 1 : 0, cu = D.curly ? 1 : 0, tuft = cu ? .02 : fl ? .009 : 0, bd = p => P.body(p), sock = D.id === 'mutt' ? C('#f0ece2') : D.id === 'corgi' ? C('#fbf4e8') : null, paw = p => sock || M(P.body(p), P.U, .55), big = D.size > 1.1, claw = '#2a2320';
  // ---- body: hips, ribs, chest, neck, hind legs ----
  const T = new Clay(), o = (k, x) => ({ k, c: bd, tuft, ...x });
  T.ball([0, .2, -.05], [.27 * b * W * L, .25, .27], o(.1)).ball([0, .43, -.01], [.235 * b * W * (D.lean ? .86 : 1), .32, .22 * L], o(.12, { rot: [.1, 0, 0] })).ball([0, .6, .07], [.24 * b * W * L, .2, .2], o(.12)).limb([0, .66, .05], [0, .93, .1], .155 * (.7 + b * .3) * L, .13 * (.7 + b * .3) * L, o(.1));
  if (fl) T.ball([0, .7, .13], [.19, .2, .15], o(.08, { tuft: .016 })); if (cu) T.ball([0, .62, .06], [.25, .23, .22], o(.08));
  for (const s of [-1, 1]) { T.ball([s * .2 * b * W, .15, .1], [.115 * (.6 + b * .4), .13, .23], o(.08, { rot: [.12, s * .18, 0] })); T.limb([s * .235 * b * W, .1, .24], [s * .25 * b * W, .07, .4], .072, .06, { k: .05, c: p => M(P.body(p), P.U, .35), tuft: tuft * .6 }); T.ball([s * .25 * b * W, .075, .47], [.078, .066, .1], { k: .035, c: paw }); for (const t of [-1, 0, 1]) T.ball([s * .25 * b * W + t * .042, .07, .545 - Math.abs(t) * .014], [.029, .034, .038], { k: .014, c: paw }); }
  // a bandana in the kart's trim colour
  const cloth = p => { const e = C(D.trim), k = C(D.kart), dots = Math.sin(p.x * 62 + p.y * 30) * Math.sin(p.y * 62 - p.x * 30); return dots > .62 ? k : e; }, nr = .15 * (.72 + b * .28) * L + (fl || cu ? .035 : 0);
  const N = new Clay(); for (let q = 0; q < 12; q++) { const a = q / 12 * 6.283, e = (q + 1) / 12 * 6.283, f = u => [Math.sin(u) * nr, .815 + Math.cos(u) * -.028, .078 + Math.cos(u) * nr * 1.02]; N.limb(f(a), f(e), .03, .03, { k: .03, c: cloth }); } N.ball([0, .73, .085 + nr * 1.02 + (fl ? .045 : cu ? .05 : .02)], [.125, .14, .022], { k: .05, c: cloth, rot: [-.22, 0, 0] }).ball([0, .64, .09 + nr + (fl ? .07 : cu ? .07 : .035)], [.045, .07, .018], { k: .06, c: cloth, rot: [-.22, 0, 0] });
  // ---- front legs, holding the wheel ----
  const A = new Clay(); for (const s of [-1, 1]) { const a = [s * .19 * b * W * L, .58, .1], m = [s * (.215 * b * W * L + .02), big ? .42 : .46, .3], e = big ? [s * .135, .38, .55] : [s * .125, .505, .52], r = .078 * (.6 + b * .4) * L; A.limb(a, m, r * 1.12, r * .92, { k: .05, c: bd, tuft }).limb(m, e, r * .92, r * .8, { k: .05, c: p => M(P.body(p), sock || P.U, sock ? sm(.38, .5, p.z) : .3), tuft: tuft * .7 }).ball([e[0], e[1] + .005, e[2] + .02], [.07, .06, .078], { k: .03, c: paw }); for (const t of [-1, 0, 1]) A.ball([e[0] + t * .037, e[1] + .012, e[2] + .078 - Math.abs(t) * .012], [.026, .034, .034], { k: .012, c: paw }); }
  // ---- head ----
  const H = new Clay(), slim = D.id === 'dachshund' || D.id === 'poodle', hd = p => P.head(p), m = D.muzzle, mw = D.jowl ? 1.34 : D.wide ? 1.18 : slim ? .8 : 1, hw = D.wide ? 1.13 : slim ? .88 : 1, h = (k, x) => ({ k, c: hd, tuft: cu ? .016 : fl ? .005 : 0, ...x }), ml = .13 + .17 * m, mz = .19 + ml * .42, tipz = mz + ml * .78;
  H.ball([0, .015, -.015], [.262 * hw, .245, .25], h(.1)).ball([0, .1, .09], [.19 * hw, .13, .15], h(.1)); for (const s of [-1, 1]) { H.ball([s * .135 * hw, -.07, .085], [.125, .115, .13], h(.08)); H.ball([s * .098 * hw, .108, .19], [.07, .034, .05], h(.045, { rot: [0, s * .35, s * -.18] })); }
  if (fl) for (const s of [-1, 1]) H.ball([s * .2, -.09, .0], [.1, .14, .11], h(.07, { tuft: .016, rot: [0, 0, s * .25] }));
  H.ball([0, -.045, mz], [.105 * mw, .082, ml * .84], h(.06)); H.limb([0, .0, .2], [0, -.012, tipz - .02], .062 * mw, .05 * mw, h(.05));
  for (const s of [-1, 1]) H.ball([s * .056 * mw, -.088 - (D.jowl ? .03 : 0), mz + ml * .3], [.075 * mw, .06 + (D.jowl ? .038 : 0), ml * .5], h(.028)); H.ball([0, -.15, mz + ml * .08], [.07 * mw, .034, ml * .56], h(.02, { c: p => P.head(p).clone().multiplyScalar(.93) }));
  for (const s of [-1, 1]) H.ball([s * .112 * hw, .055, .232], [.064, .068, .052], { neg: 1, k: .03 });      // eye sockets
  if (cu) H.ball([0, .23, -.02], [.21, .17, .2], h(.05, { tuft: .026 }));
  // ears
  const ec = C(D.earC), pink = C('#d9968a'), earC = p => (D.coat[2] === 'brindle' ? P.brindle(p, ec) : ec), inn = M(pink, ec, .2);
  for (const s of [-1, 1]) { const E = (at, r, rot, x = {}) => H.ball(at, r, { k: .035, c: earC, rot, ...x });
    if (D.ears === 'up') { H.limb([s * .135, .16, -.02], [s * .185, .42, -.045], .088, .017, { k: .05, c: earC }); H.ball([s * .158, .28, .042], [.045, .105, .035], { neg: 1, k: .02, rot: [-.14, s * .3, s * -.18] }); H.ball([s * .155, .27, .0], [.04, .1, .018], { k: .015, c: inn, rot: [-.14, s * .3, s * -.18] }); }
    if (D.ears === 'bat') { E([s * .195, .255, -.03], [.092, .19, .048], [-.1, s * .3, s * -.3]); H.ball([s * .195, .255, .034], [.052, .135, .036], { neg: 1, k: .02, rot: [-.1, s * .3, s * -.3] }); H.ball([s * .195, .25, -.006], [.05, .13, .02], { k: .015, c: inn, rot: [-.1, s * .3, s * -.3] }); }
    if (D.ears === 'flop') { E([s * .2 * hw, .145, -.02], [.075, .06, .085], [0, 0, s * -.4], { k: .06 }); E([s * .272 * hw, .015, .0], [.038, .165, .1], [.16, s * .22, s * .16], { k: .045 }); E([s * .285 * hw, -.1, .02], [.032, .07, .066], [.16, s * .2, s * .05], { k: .05 }); }
    if (D.ears === 'drop') { E([s * .205, .11, -.03], [.06, .06, .08], [0, 0, s * -.3], { k: .06 }); E([s * .252, -.06, -.015], [.036, .24, .105], [.1, s * .2, s * .1]); E([s * .262, -.2, -.0], [.036, .1, .085], [.1, s * .2, 0], { k: .05 }); }
    if (D.ears === 'puff') E([s * .265, -.05, -.02], [.085, .21, .12], [0, 0, s * .1], { tuft: .026 });
    if (D.ears === 'rose') { E([s * .195, .195, -.035], [.075, .06, .07], [0, 0, s * -.35], { k: .05 }); E([s * .258, .185, .025], [.03, .095, .062], [.6, s * .25, s * .95], { k: .03 }); } }
  // ---- tail ----
  const Q = new Clay(), tc = p => P.body(v3(p.x, .5, -.1)), seg = (n, r0, r1, bend, l, tf = 0) => { let p = [0, 0, 0], a = .5; for (let k = 0; k < n; k++) { const r = r0 + (r1 - r0) * k / (n - 1), q = [0, p[1] + Math.sin(a) * l, p[2] - Math.cos(a) * l]; Q.limb(p, q, r, r, { k: .04, c: D.id === 'husky' && k > n * .6 ? '#f3f3f0' : tc, tuft: tf }); a += bend; p = q; } };
  ({ plume: () => seg(9, .05, .088, .07, .062, .016), curl: () => seg(12, .058, .085, .27, .06, .012), whip: () => seg(10, .042, .015, .07, .052), otter: () => seg(9, .066, .03, .04, .06), nub: () => Q.ball([0, 0, 0], [.065, .065, .075], { c: tc }), pom: () => { seg(5, .03, .03, .1, .06); Q.ball([0, .25, -.17], [.11, .11, .11], { c: tc, tuft: .026 }); } })[D.tail]();
  // nose and tongue are separate shiny bits, placed by numbers in the header
  return { parts: { body: [T, .034, .062], cloth: [N, .022, .045], paws: [A, .024, .05], head: [H, .0215, .046], tail: [Q, .026, .052] }, meta: { nose: [0, -.012, tipz + .012, mw * .5 + .5], tongue: [0, -.142, mz + ml * .52, ml], eye: [.112 * hw, .055, .2] } };
}
const only = process.argv.slice(2); for (const D of DOGS) { if (only.length && !only.includes(D.id)) continue; const { parts, meta } = sculpt(D), out = []; for (const [n, [c, hi, lo]] of Object.entries(parts)) out.push(c.mesh(hi, n), c.mesh(lo, n + '-')); const b = pack(meta, out); writeFileSync(new URL(`../models/dogs/${D.id}.bin`, import.meta.url), b); console.log(D.id, Math.round(b.length / 1024) + ' KB', out.map(p => p.name + ' ' + p.idx.length / 3).join(', ')); }
