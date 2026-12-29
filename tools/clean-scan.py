# Turns the boxer scan ("Boxer dog" by MrMDM, a figurine photographed on a table) into a clean standing dog: table cut away, scan lumps smoothed,
# coat repainted without the room's light, short fur and eyes drawn in, all on a new picture of its own (the scan spends 7% of its picture on the dog).
#   python -I tools/clean-scan.py <unzipped download> <folder for the clean dog>      then tools/rig-dogs.py takes it from there
import json, sys, os
import numpy as np
from PIL import Image
from scipy.fft import irfft2, rfft2
from scipy.ndimage import binary_dilation, distance_transform_edt, gaussian_filter, map_coordinates
from scipy.sparse import coo_matrix, diags
from scipy.sparse.csgraph import connected_components
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); SRC, OUT = sys.argv[1], sys.argv[2]; sys.argv = ['', SRC, OUT]
import importlib; rd = importlib.import_module('rig-dogs')
SIZE = 1536; ease = lambda v, a, b: (lambda t: t * t * (3 - 2 * t))(np.clip((v - a) / (b - a), 0, 1)); unit = lambda v: v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-12)
# ---- the dog alone ----
g, P, U, I, _ = rd.load(SRC); T = I.reshape(-1, 3); q, inv = np.unique(P.round(6), axis=0, return_inverse=True); inv = inv.ravel(); m = len(q)
f = np.cross(P[T[:, 1]] - P[T[:, 0]], P[T[:, 2]] - P[T[:, 0]]); A = np.linalg.norm(f, axis=1); flat = f[:, 1] > .95 * A; c = P[T].mean(1); h, e = np.histogram(c[flat, 1], 200, weights=A[flat]); k = h.argmax(); on = flat & (np.abs(c[:, 1] - e[k]) < (e[1] - e[0]) * 3); X = np.c_[c[:, [0, 2]], np.ones(len(c))]
for _ in range(5): s = np.linalg.lstsq(X[on], c[on, 1], rcond=None)[0]; r = np.abs(X @ s - c[:, 1]); on &= r < r[on].std() * 2
hq = q[:, 1] - (q[:, 0] * s[0] + q[:, 2] * s[1] + s[2]); T = T[(hq[inv[T]] > .001).all(1)]; E = inv[T]; edges = lambda E, m: coo_matrix((np.ones(len(E) * 6), (np.r_[E[:, 0], E[:, 1], E[:, 2], E[:, 1], E[:, 2], E[:, 0]], np.r_[E[:, 1], E[:, 2], E[:, 0], E[:, 0], E[:, 1], E[:, 2]])), shape=(m, m)).tocsr()
_, l = connected_components(edges(E, m), False); k = l[E[:, 0]] == np.bincount(l[E[:, 0]]).argmax(); T, E = T[k], E[k]; use, j = np.unique(E, return_inverse=True); E = j.reshape(-1, 3); V = np.c_[q[use, 0], hq[use], q[use, 2]]; UV = U[T]; m = len(V); good = (E[:, 0] != E[:, 1]) & (E[:, 1] != E[:, 2]) & (E[:, 0] != E[:, 2]); E, UV = E[good], UV[good]
# facing +z, left +x, feet at 0, tail to chest about 3
V[:, 1] -= V[:, 1].min(); H = V[:, 1].max(); t = (V[:, 1] > H * .42) & (V[:, 1] < H * .66); F = unit(np.array([-.467, -.884])); V = np.c_[V[:, 0] * F[1] - V[:, 2] * F[0], V[:, 1], V[:, 0] * F[0] + V[:, 2] * F[1]]; lo, hi = np.percentile(V[t, 2], [1, 99]); V *= 3 / (hi - lo); V -= [np.median(V[t, 0]), 0, np.percentile(V[t, 2], [1, 99]).mean()]
# soles: each hole the table left is closed with a fan of triangles
ed = np.concatenate([E[:, [0, 1]], E[:, [1, 2]], E[:, [2, 0]]]); eu = np.concatenate([UV[:, [0, 1]], UV[:, [1, 2]], UV[:, [2, 0]]]); have = set(map(tuple, ed.tolist())); k = np.array([(b, a) not in have for a, b in ed.tolist()]) & (V[ed].max(1)[:, 1] < .3); ed, eu = ed[k], eu[k]; _, l = connected_components(coo_matrix((np.ones(len(ed)), (ed[:, 0], ed[:, 1])), shape=(m, m)), False)
for c in np.unique(l[ed[:, 0]]):
    q = l[ed[:, 0]] == c
    if q.sum() < 12: continue
    r = np.unique(ed[q]); V[r, 1] = V[r, 1] * .3; V = np.r_[V, [V[r].mean(0) - [0, .015, 0]]]; E = np.r_[E, np.c_[ed[q][:, ::-1], np.full(q.sum(), m)]]; UV = np.r_[UV, np.stack([eu[q][:, 1], eu[q][:, 0], eu[q].mean(1)], 1)]; m += 1; print('sole', q.sum(), V[-1].round(2))
W = edges(E, m); W.data[:] = 1; W = diags(1 / np.maximum(np.asarray(W.sum(1)).ravel(), 1)) @ W
def nor(V): f = np.cross(V[E[:, 1]] - V[E[:, 0]], V[E[:, 2]] - V[E[:, 0]]); N = np.zeros_like(V); [np.add.at(N, E[:, k], f) for k in range(3)]; return unit(N)
print('dog', m, 'points', len(E), 'triangles, box', V.min(0).round(2), V.max(0).round(2))
LOOK = np.radians(61); HD = np.array([np.sin(LOOK), 0, np.cos(LOOK)]); HL = np.array([np.cos(LOOK), 0, -np.sin(LOOK)])
hd = ease(V[:, 1], 2.55, 2.85) * ease(V @ HD, .75, 1.05); S = V.copy()       # scan lumps: smoothed on the body, hardly on the face
for i in range(16):
    for a in (.5, -.52): S += a * (1 - hd * (i > 3))[:, None] * (W @ S - S)
N = nor(S); B = S.copy()
for _ in range(10): B = W @ B
cave = np.einsum('ij,ij->i', B - S, N)       # above 0 in a crease
# ---- a new picture: flat pieces seen from six sides, the head's turned with the head ----
tri = S[E]; fn = np.cross(tri[:, 1] - tri[:, 0], tri[:, 2] - tri[:, 0]); area = np.linalg.norm(fn, axis=1) / 2; fn = unit(fn); head = hd[E].mean(1) > .5; ax = np.eye(3); up = ax[1]
DIRS = [(d, unit(np.cross(up if abs(d[1]) < .9 else ax[2], d))) for d in (ax[0], -ax[0], up, -up, ax[2], -ax[2])] + [(d, unit(np.cross(up if abs(d[1]) < .9 else HD, d))) for d in (HL, -HL, up, -up, unit(HD + [0, .12, 0]), -HD)]; D3 = np.array([d for d, _ in DIRS]); AX = np.array([[a, -unit(np.cross(d, a))] for d, a in DIRS])      # across, and down
fk = np.sort(np.concatenate([E[:, [0, 1]], E[:, [1, 2]], E[:, [2, 0]]]), 1); ids = np.tile(np.arange(len(E)), 3); o = np.lexsort((fk[:, 1], fk[:, 0])); fk, ids = fk[o], ids[o]; same = (fk[1:] == fk[:-1]).all(1); pair = np.c_[ids[:-1][same], ids[1:][same]]; n = len(E); FA = coo_matrix((np.ones(len(pair) * 2), (np.r_[pair[:, 0], pair[:, 1]], np.r_[pair[:, 1], pair[:, 0]])), shape=(n, n)).tocsr()
fit = fn @ D3.T; fit[head, :6] -= 9; fit[~head, 6:] -= 9; fit[:, 10] += .22; lab = fit.argmax(1)
for _ in range(40): vote = np.zeros((n, 12)); vote[np.arange(n), lab] = 1; lab = (fit + (FA @ (FA @ vote)) * .16 - 9 * (fit < .12)).argmax(1)
def pieces(lab): k = lab[pair[:, 0]] == lab[pair[:, 1]]; e = pair[k]; return connected_components(coo_matrix((np.ones(len(e)), (e[:, 0], e[:, 1])), shape=(n, n)), False)[1]
sub = np.zeros(n, int); key = lab.copy(); RES = 60
for _ in range(4):        # where a piece folds over itself, the part behind gets a piece of its own
    comp = pieces(key); front = {}; bad = np.zeros(n, bool); c = tri.mean(1); u = np.einsum('ij,ij->i', c, AX[lab, 0]); v = np.einsum('ij,ij->i', c, AX[lab, 1]); d = np.einsum('ij,ij->i', c, D3[lab]); cell = np.stack([comp, np.floor(u * RES / 2), np.floor(v * RES / 2)], 1).astype(int); _, ci = np.unique(cell, axis=0, return_inverse=True); ci = ci.ravel(); top = np.full(ci.max() + 1, -9.); np.maximum.at(top, ci, d); bad = d < top[ci] - .16
    if not bad.any(): break
    key = key + bad * 12 * (_ + 1)
comp = pieces(key); size = np.bincount(comp, area)
for _ in range(30):      # crumbs join a neighbour that sees them well enough
    small = size[comp] < .012; k = small[pair[:, 0]] != small[pair[:, 1]]; a, b = pair[k].T; sw = ~small[a]; a, b = np.where(sw, b, a), np.where(sw, a, b); ok = fit[a, lab[b]] > .05; 
    if not ok.any(): break
    comp[a[ok]] = comp[b[ok]]; lab[a[ok]] = lab[b[ok]]; size = np.bincount(comp, area, minlength=comp.max() + 1)
_, comp = np.unique(comp, return_inverse=True); C = comp.max() + 1; first = np.zeros(C, int); first[comp] = np.arange(n); cl = lab[first]; big = np.where(cl > 5, 1.75, 1.); big[np.where(cl == 10)] = 2.2
uv = np.stack([np.einsum('nkj,nj->nk', tri, AX[lab, a]) for a in (0, 1)], 2) * big[comp][:, None, None]; lo = np.full((C, 2), 9e9); hi = -lo
for k in range(3): np.minimum.at(lo, comp, uv[:, k]); np.maximum.at(hi, comp, uv[:, k])
wh = hi - lo; order = np.argsort(-wh[:, 1])
def lay(scale, g=6):      # each piece goes in the first gap its true outline fits, biggest first
    n = SIZE // g; full = np.zeros((n, n)); at = np.zeros((C, 2)); order = np.argsort(-wh.prod(1))
    for c in order:
        q = ((uv[comp == c] - lo[c]) * scale + 1) / g; w, h = np.ceil(wh[c] * scale / g).astype(int) + 1; k = np.zeros((h + 1, w + 1), bool); b = np.array([(i / 8, j / 8, 1 - (i + j) / 8) for i in range(9) for j in range(9 - i)]); d = np.einsum('bk,nkd->nbd', b, q).reshape(-1, 2).astype(int); k[d[:, 1], d[:, 0]] = 1; k = binary_dilation(k, np.ones((3, 3))) if h > 2 else k; H, W2 = k.shape
        if H > n or W2 > n: return None
        hit = irfft2(rfft2(full, (2 * n, 2 * n)) * np.conj(rfft2(k, (2 * n, 2 * n))), (2 * n, 2 * n))[:n - H + 1, :n - W2 + 1]; free = np.argwhere(hit < .5)
        if not len(free): return None
        y, x = free[np.argmin(free[:, 0] + free[:, 1] * .02)]; full[y:y + H, x:x + W2] += k; at[c] = x * g, y * g
    return at
a, b = 150., 270.
for _ in range(6): mid = (a + b) / 2; a, b = (mid, b) if lay(mid) is not None else (a, mid)
at = lay(a); px = (uv - lo[comp][:, None]) * a + at[comp][:, None] + 1; print('pieces', C, 'dots per unit', round(a), 'filled', round(float((area * big[comp] ** 2).sum() * a * a / SIZE ** 2), 2))
# ---- which bit of the dog is under each dot ----
TI = np.full((SIZE, SIZE), -1); BC = np.zeros((SIZE, SIZE, 3), np.float32)
for i in np.argsort(np.einsum('ij,ij->i', tri.mean(1), D3[lab])):
    (x0, y0), (x1, y1), (x2, y2) = px[i]; det = (y1 - y2) * (x0 - x2) + (x2 - x1) * (y0 - y2)
    if abs(det) < 1e-9: continue
    X = np.arange(int(min(x0, x1, x2) - .5), int(max(x0, x1, x2) + 1.5)); Y = np.arange(int(min(y0, y1, y2) - .5), int(max(y0, y1, y2) + 1.5)); gx, gy = X[None] + .5, Y[:, None] + .5; l0 = ((y1 - y2) * (gx - x2) + (x2 - x1) * (gy - y2)) / det; l1 = ((y2 - y0) * (gx - x2) + (x0 - x2) * (gy - y2)) / det; l2 = 1 - l0 - l1; k = (l0 > -1e-6) & (l1 > -1e-6) & (l2 > -1e-6)
    if k.any(): yy, xx = np.where(k); yy, xx = yy + Y[0], xx + X[0]; TI[yy, xx] = i; BC[yy, xx] = np.stack([l0[k], l1[k], l2[k]], 1)
M = TI >= 0; ti, bc = TI[M], BC[M]; mix = lambda q: np.einsum('nk,nk...->n...', bc, q[E[ti]]); p, no, cv, hm = mix(S), unit(mix(N)), mix(cave), mix(hd)
src = np.asarray(Image.open(SRC + '/textures/tex_u1_v1_baseColor.jpeg').convert('RGB')).astype(np.float32) / 255; su = np.einsum('nk,nkj->nj', bc, UV[ti]) * 4096 - .5; col = np.stack([map_coordinates(src[..., k], [su[:, 1], su[:, 0]], order=1, mode='nearest') for k in range(3)], 1)
# ---- the coat, without the room's light ----
gauss = lambda v, r: (lambda a, w: (gaussian_filter(a, r) / np.maximum(gaussian_filter(w, r), 1e-4))[M])(*[(lambda z: (z.__setitem__(M, q), z)[1])(np.zeros((SIZE, SIZE), np.float32)) for q in (v, 1)])
lum = lambda c: c @ [.3, .59, .11]; warm = lambda c: (c[..., 0] - c[..., 2]) / np.maximum(c.max(-1), .02); vc = np.zeros((m, 3)); vn = np.zeros(m); pc = src[np.clip((UV[..., 1] * 4096).astype(int), 0, 4095), np.clip((UV[..., 0] * 4096).astype(int), 0, 4095)]; [(np.add.at(vc, E[:, k], pc[:, k]), np.add.at(vn, E[:, k], 1)) for k in range(3)]; vc /= np.maximum(vn, 1)[:, None]
bw = (lum(vc) < .45) * (warm(vc) > .3) + 1e-3; num = lum(vc) * bw; den = bw.copy()
for _ in range(90): num = W @ num; den = W @ den
near = mix(num / den); L0 = lum(col); L = L0 + hm * (1.1 * (L0 - gauss(L0, 2.5)) + .7 * (L0 - gauss(L0, 8))); wm = warm(col); x, y, z = p.T; hl, hf = p @ HL, p @ HD
# what is white and what is brown is settled on the body itself, so an edge runs on smoothly from piece to piece; blue sheen from the window is not grey fur
vl, vw, (X, Y, Z), NY, vh, vf = lum(vc), warm(vc), S.T, N[:, 1], S @ HL + 1.03, S @ HD; skull = np.maximum(ease(Y, 3.3, 3.42), 1 - ease(vf, 1.05, 1.25)); mask = ease(vf, 1.2, 1.38) * ease(np.abs(vh), .17, .3) * (1 - ease(Y, 3.14, 3.28))
vb = (1 - hd) + hd * np.maximum(ease(vw, .1, .32), skull) * (1 - .9 * mask); ww = ease(vl, .37, .47) * (1 - ease(NY, .2, .5) * ease(Y, 1.9, 2.2) * (1 - ease(Z, .45, .7))) * (1 - (Z < -.95) * (Y > 1.75)); ww = np.maximum(ww, ease(-NY, .3, .65) * (1 - ease(Y, 1.6, 1.75)) * ease(Y, 1.2, 1.35) * ease(vl, .2, .3)); ww = np.maximum(ww, 1 - ease(Y + .05 * np.sin(X * 23) + .04 * np.sin(Z * 31), .42, .56))
hw = np.maximum(ease(vl, .5 + .1 * skull, .64 + .1 * skull), ease(-NY, .2, .55) * (1 - ease(np.abs(vh), .2, .32)) * ease(vf, 1., 1.2)); vwt = ww * (1 - hd) + hw * hd
for i in range(10): vwt = vwt + (1 - hd * (i > 1)) * (W @ vwt - vwt) * .8; vb = vb + (W @ vb - vb) * .6 * (i < 4)
brown = mix(vb); white = ease(mix(vwt) + (L0 - gauss(L0, 6)) * .6, .3, .7)
ln = L * (.165 / np.maximum(near, .03)) ** (.8 - .55 * hm); ramp = lambda t, ks: np.stack([np.interp(t, [k[0] for k in ks], [k[1][i] / 255 for k in ks]) for i in range(3)], 1)
fawn = ramp(ln, [(.02, (22, 13, 10)), (.09, (66, 33, 18)), (.17, (112, 62, 36)), (.28, (148, 90, 54)), (.45, (184, 130, 90))]); grey = ramp(L, [(.05, (14, 13, 14)), (.2, (40, 38, 40)), (.35, (92, 88, 88)), (.55, (178, 172, 168)), (.8, (236, 231, 224))]); lift = L0 / np.maximum(gauss(L0, 14), .05); snow = np.array([238, 232, 222]) / 255 * np.clip(.96 + .35 * (lift - 1), .8, 1.04)[:, None]
out = grey * (1 - brown[:, None]) + fawn * brown[:, None]; out = out * (1 - white[:, None]) + (snow * (1 - hm[:, None] * .55) + np.maximum(grey, .45) * hm[:, None] * .55) * white[:, None]
# ---- short fur, lying from nose to tail and down the legs ----
NOSE = HL * -1.049 + HD * 1.78 + up * 3.225; leg = 1 - ease(y, 1.2, 1.7); fl = np.array([0, -.42, -.9]) * (1 - leg[:, None]) + np.array([0, -1, -.15]) * leg[:, None]; fl = unit(fl) * (1 - hm[:, None]) + unit(p - NOSE) * hm[:, None]; fl = unit(fl - no * np.einsum('ij,ij->i', fl, no)[:, None])
f2 = np.zeros((SIZE, SIZE, 2)); f2[M] = np.stack([np.einsum('ij,ij->i', fl, AX[lab[ti], k]) for k in (0, 1)], 1); rng = np.random.default_rng(7); yy, xx = np.where(M)
def comb(r, steps):      # noise dragged along the lie of the coat
    q = gaussian_filter(rng.standard_normal((SIZE, SIZE)), r); q /= q.std(); s = np.zeros(len(xx))
    for sg in (1, -1):
        X, Y = xx.astype(float), yy.astype(float)
        for _ in range(steps): i, j = np.clip(Y.round().astype(int), 0, SIZE - 1), np.clip(X.round().astype(int), 0, SIZE - 1); s += q[i, j]; X += f2[i, j, 0] * sg; Y += f2[i, j, 1] * sg
    return s / s.std()
hair = comb(.6, 6) * .65 + comb(1.5, 13) * .5; dark = 1 - ease(lum(out), .06, .3); crease = np.clip(cv / .03, 0, 1); out *= (1 + hair * (.12 + .05 * dark) * (1 - .68 * white))[:, None]; out *= (1 - .42 * crease * (1 - .35 * white))[:, None]
sole = ease(-no[:, 1], .55, .8) * (1 - ease(y, .03, .07)); out = out * (1 - sole[:, None] * .85) + np.array([.17, .14, .14]) * sole[:, None] * .85
# ---- whisker spots, nose, eyes ----
face = hm * ease(no @ HD, .05, .25); rel = lambda a, b: (hl - a, y - b); over = lambda c, k: out * (1 - k[:, None]) + np.asarray(c) * k[:, None]; relief = np.zeros(len(p))
for sg in (-1, 1):
    for r in range(3):
        for k in range(4): a, b = rel(-1.045 + sg * (.13 + .045 * k + .015 * r), 3.09 - .05 * r - .012 * k); out = over([.05, .045, .05], .5 * (1 - ease(np.hypot(a, b), .003, .009)) * hm * ease(no @ HD, -.2, .1))
a, b = rel(-1.049, 3.222); d = np.hypot(a / .105, (b + .25 * np.abs(a) - .012) / .06); nk = face * (1 - ease(d, .82, 1.08)); peb = gaussian_filter(rng.standard_normal((SIZE, SIZE)), 1.4)[M]; peb /= peb.std(); out = over(np.array([.105, .098, .105]) * (1 + .22 * peb + 1.1 * ease(b, .0, .05))[:, None], nk); relief += nk * peb * .25
for sg in (-1, 1): d = np.hypot((a - sg * .05) / .026, (b + .008 - .2 * sg * (a - sg * .05)) / .017); k = nk * (1 - ease(d, .6, 1.1)); out = over([.012, .01, .012], k); relief -= k * 3
out = over([.02, .018, .02], nk * (1 - ease(np.abs(a), .003, .009)) * (b < .005) * .8); eyes = []
for sg, (ea, eb) in ((-1, (-1.218, 3.352)), (1, (-.808, 3.335))):
    a, b = rel(ea, eb); a = a * sg; b = b + .12 * a; t = np.clip(1 - (a / .08) ** 2, 0, 1); top, bot = .04 * t ** .75, -.036 * t ** .8; gap = np.where(np.abs(a) < .08, np.minimum(top - b, b - bot), -np.hypot(np.maximum(np.abs(a) - .08, 0), b)); see = face * ease(gap, -.003, .003); rim = face * ease(gap, -.026, -.008); out = over([.03, .024, .024], rim * .92); r = np.hypot(a, b - .004); ang = np.arctan2(b, a)
    ball = np.array([.42, .36, .32]) * (.55 + .45 * ease(gap, 0, .02))[:, None]; iris = ramp(r / .056 + .06 * np.sin(ang * 17) + .05 * np.sin(ang * 29 + 1), [(.4, (96, 52, 24)), (.7, (66, 34, 16)), (.95, (24, 12, 8)), (1.1, (12, 7, 5))]) * (1.15 - 5 * np.clip(b, -.05, .05))[:, None]; k = 1 - ease(r, .053, .058); q = ball * (1 - k[:, None]) + iris * k[:, None]; k = 1 - ease(r, .023, .027); q = q * (1 - k[:, None]) + .008 * k[:, None]; q *= (.45 + .55 * ease(top - b, 0, .024))[:, None]; q += (.22 * (1 - ease(np.hypot((a + .012) / 1.5, b - .02), .004, .013)))[:, None]; out = over(q, see); relief += rim * 1.2 - see * .6
    hit = np.argmin(np.hypot(a, b) + 9 * (face < .5)); eyes.append([float((xx[hit] + .5) / SIZE), float((yy[hit] + .5) / SIZE)])
# ---- fine surface: hairs, face wrinkles and creases as a relief picture ----
hgt = np.zeros((SIZE, SIZE), np.float32); smooth = np.clip(1 - nk - (0), 0, 1); hgt[M] = hair * .34 * smooth + relief + hm * np.clip((L0 - gauss(L0, 5)) * 14, -1.2, 1.2) * (1 - nk) - crease * 1.4
def spread(a): k = distance_transform_edt(~M, return_distances=False, return_indices=True); return a[k[0], k[1]]
hgt = spread(hgt); gy, gx = np.gradient(hgt); nrm = unit(np.stack([-gx, -gy, np.full_like(gx, 1.)], 2)); nrm[~M] = [0, 0, 1]; pic = np.zeros((SIZE, SIZE, 3)); pic[M] = out.clip(0, 1); pic = spread(pic)
os.makedirs(OUT + '/textures', exist_ok=True); Image.fromarray((pic * 255).round().astype('uint8')).save(OUT + '/textures/coat.png'); Image.fromarray(((nrm * .5 + .5) * 255).round().astype('uint8')).save(OUT + '/textures/relief.png')
# ---- saved like the other downloads ----
key = np.c_[E.ravel(), px.reshape(-1, 2).round(2)]; _, i0, ii = np.unique(key, axis=0, return_index=True, return_inverse=True); PO, TX, IX = S[E.ravel()[i0]].astype('<f4'), (px.reshape(-1, 2)[i0] / SIZE).astype('<f4'), ii.ravel().astype('<u4'); open(OUT + '/scene.bin', 'wb').write(PO.tobytes() + TX.tobytes() + IX.tobytes()); v = [len(PO) * 12, len(TX) * 8, len(IX) * 4]
json.dump(dict(asset=dict(version='2.0'), eyes=eyes, scenes=[dict(nodes=[0])], nodes=[dict(mesh=0)], meshes=[dict(primitives=[dict(attributes=dict(POSITION=0, TEXCOORD_0=1), indices=2, material=0)])], materials=[dict(pbrMetallicRoughness=dict(baseColorTexture=dict(index=0)), normalTexture=dict(index=1))], textures=[dict(source=0), dict(source=1)], images=[dict(uri='textures/coat.png'), dict(uri='textures/relief.png')], buffers=[dict(uri='scene.bin', byteLength=sum(v))],
    bufferViews=[dict(buffer=0, byteOffset=sum(v[:k]), byteLength=v[k]) for k in range(3)], accessors=[dict(bufferView=0, componentType=5126, count=len(PO), type='VEC3', min=PO.min(0).tolist(), max=PO.max(0).tolist()), dict(bufferView=1, componentType=5126, count=len(TX), type='VEC2'), dict(bufferView=2, componentType=5125, count=len(IX), type='SCALAR')]), open(OUT + '/scene.gltf', 'w')); print('eyes', eyes, 'saved', OUT)
