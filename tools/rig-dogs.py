# Gives the downloaded standing dogs a skeleton with the same bones as the Labrador, so tools/build-labs.mjs can seat them the same way. Also shrinks their pictures.
#   python tools/rig-dogs.py <folder with the unzipped downloads> <folder for the results> [golden,husky,corgi,spanish,pitbull,boxer]
# The boxer is a scan: run tools/clean-scan.py first and put its result in <downloads>/boxer.
# Joints below are read off each dog standing straight, feet at 0, about 3 units from rump to chest: (height, forward).
import json, sys, os
import numpy as np
from PIL import Image, ImageDraw
from scipy.ndimage import distance_transform_edt, binary_erosion
from scipy.sparse import coo_matrix, diags
Image.MAX_IMAGE_PIXELS = None
SRC, OUT = sys.argv[1], sys.argv[2]; HERE = os.path.dirname(os.path.abspath(__file__)); os.makedirs(OUT, exist_ok=True)
DOGS = {
    'golden': dict(dir='golden_retriever_textured_dog', turn=0, yaw=None, look=49, spine=[(1.62, -1.0), (1.55, -.35), (1.55, .3), (1.55, .85)], neck=[(1.75, 1.0), (1.98, 1.1), (2.13, 1.2)], head=(2.33, 1.3, .03), nose=(2.18, 1.78, .5), front=[(1.4, .92), (1.0, .82), (.25, .95), (.09, 1.05)], hind=[(1.55, -.85), (1.1, -.5), (.55, -1.05), (.14, -.98), (.06, -.8)], tail=[(1.72, -1.15), (.95, -2.0)], r=1.08),
    'husky': dict(dir='husky_dog', turn=0, yaw=0, look=26, spine=[(1.32, -.9), (1.3, -.35), (1.28, .2), (1.28, .72)], neck=[(1.42, .95), (1.58, 1.15), (1.68, 1.32)], head=(1.8, 1.55, .08), nose=(1.52, 1.98, .28), front=[(1.15, .75), (.85, .7), (.22, .78), (.07, .88)], hind=[(1.32, -.75), (.95, -.45), (.5, -1.0), (.12, -.95), (.05, -.8)], tail=[(1.5, -1.05), (1.0, -1.5)], r=.86),
    'corgi': dict(dir='corgi_dog', turn=1, yaw=0, look=0, spine=[(.9, -1.2), (.85, -.55), (.82, .05), (.85, .5)], neck=[(1.12, .62), (1.32, .75), (1.48, .87)], head=(1.68, 1.05, 0), nose=(1.55, 1.6, 0), front=[(.72, .5), (.46, .45), (.14, .5), (.06, .62)], hind=[(.85, -1.15), (.52, -.98), (.32, -1.35), (.1, -1.3), (.05, -1.15)], tail=None, r=.9),
    'spanish': dict(dir='spanish_mastiff', turn=1, yaw=None, look=36, spine=[(1.5, -1.05), (1.48, -.4), (1.45, .15), (1.45, .72)], neck=[(1.65, .95), (1.82, 1.12), (1.92, 1.25)], head=(2.05, 1.42, .14), nose=(1.92, 1.88, .52), front=[(1.32, .8), (1.0, .68), (.3, .8), (.1, .95)], hind=[(1.5, -1.0), (1.05, -.75), (.5, -1.35), (.14, -1.3), (.06, -1.12)], tail=[(1.6, -1.45), (.45, -1.75)], r=1.12),
    'boxer': dict(dir='boxer', turn=0, yaw=0, look=61, spine=[(2.05, -1.1), (2.05, -.4), (2.05, .2), (2.1, .75)], neck=[(2.38, .98), (2.65, 1.12), (2.86, 1.2)], head=(3.08, 1.3, .32), nose=(3.2, 1.78, 1.05), front=[(1.72, .85), (1.25, .72), (.35, .74), (.1, .9)], hind=[(2.05, -.95), (1.3, -1.0), (.7, -2.0), (.18, -2.12), (.08, -1.95)], hindR=[(2.05, -.95), (1.25, -.85), (.66, -1.45), (.18, -1.27), (.08, -1.1)], tail=[(2.38, -1.22), (2.48, -1.6)], r=1.3),      # it stands with one hind leg stretched back
    'pitbull': dict(dir='pitbull', fit=1.36)      # its body was saved this much bigger than its bones, eyes, teeth and claws,
}
def load(d):
    g = json.load(open(d + '/scene.gltf', encoding='utf8')); raw = open(d + '/scene.bin', 'rb').read()
    def get(i):
        a = g['accessors'][i]; v = g['bufferViews'][a['bufferView']]; n = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4, 'MAT4': 16}[a['type']]; t = np.dtype({5126: '<f4', 5123: '<u2', 5125: '<u4', 5121: 'u1'}[a['componentType']]); st = v.get('byteStride') or n * t.itemsize
        return np.ndarray((a['count'], n), t, raw, v.get('byteOffset', 0) + a.get('byteOffset', 0), (st, t.itemsize)).copy()
    def loc(n):
        if 'matrix' in n: return np.array(n['matrix']).reshape(4, 4).T
        x, y, z, w = n.get('rotation', [0, 0, 0, 1]); R = np.array([[1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)], [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)], [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)]]); M = np.eye(4); M[:3, :3] = R * np.array(n.get('scale', [1, 1, 1])); M[:3, 3] = n.get('translation', [0, 0, 0]); return M
    W, order = {}, []
    def walk(i, m):
        W[i] = m @ loc(g['nodes'][i]); order.append(i)
        for c in g['nodes'][i].get('children', []): walk(c, W[i])
    for r in g['scenes'][0]['nodes']: walk(r, np.eye(4))
    P, U, I, B, o = [], [], [], None, 0
    for i in order:
        n = g['nodes'][i]
        if 'mesh' not in n: continue
        for p in g['meshes'][n['mesh']]['primitives']:
            a = p['attributes']; x = get(a['POSITION']).astype(float); bt = g['materials'][p.get('material', 0)]['pbrMetallicRoughness']['baseColorTexture']; tt = bt.get('extensions', {}).get('KHR_texture_transform', {}); U.append(get(a['TEXCOORD_%d' % tt.get('texCoord', bt.get('texCoord', 0))]) * np.array(tt.get('scale', [1, 1])) + tt.get('offset', [0, 0]))
            if 'skin' in n:         # eyes, teeth and claws are skinned apart, each in its own space: bring all of them into the first one's
                sk = g['skins'][n['skin']]; ib = get(sk['inverseBindMatrices']).reshape(-1, 4, 4).transpose(0, 2, 1).astype(float); jn = [g['nodes'][k]['name'] for k in sk['joints']]; bi = np.linalg.inv(ib)
                if B is None: B = ([], [], [], []); base = {}
                for q, m in zip(jn, bi):
                    if q not in base: base[q] = m; B[0].append(q); B[1].append(m[:3, 3])
                J = get(a['JOINTS_0']).astype(int); w = get(a['WEIGHTS_0']).astype(float); w /= np.maximum(w.sum(1, keepdims=True), 1e-9); mv = np.stack([base[q] @ m for q, m in zip(jn, ib)]); x = np.einsum('nk,nkij,nj->ni', w, mv[J], np.c_[x, np.ones(len(x))])[:, :3]; B[2].append(np.array([B[0].index(q) for q in jn])[J]); B[3].append(w)
            else: x = (np.c_[x, np.ones(len(x))] @ W[i].T)[:, :3]
            P.append(x); I.append(get(p['indices']).ravel().astype(np.int64) + o); o += len(x)
    return g, np.concatenate(P), np.concatenate(U), np.concatenate(I), B
def normals(P, I, inv):      # shared across texture seams
    T = P[I.reshape(-1, 3)]; f = np.cross(T[:, 1] - T[:, 0], T[:, 2] - T[:, 0]); N = np.zeros((inv.max() + 1, 3))
    for k in range(3): np.add.at(N, inv[I.reshape(-1, 3)[:, k]], f)
    N = N[inv]; return N / np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-9)
def seg(P, a, b):
    d = b - a; t = np.clip(((P - a) @ d) / max(d @ d, 1e-9), 0, 1); return np.linalg.norm(P - a - t[:, None] * d, axis=1)
def write(id, P, N, U, I, names, rest, JN, WT, extra={}):
    A = [P.astype('<f4'), N.astype('<f4'), U.astype('<f4'), I.astype('<u4'), JN.astype('<u2'), WT.astype('<f4')]
    json.dump(dict(names=names, rest=[list(map(float, r)) for r in rest], n=len(P), ni=len(I), **extra), open(f'{OUT}/{id}.json', 'w')); open(f'{OUT}/{id}.bin', 'wb').write(b''.join(a.tobytes() for a in A)); print(id, 'points', len(P), 'triangles', len(I) // 3, 'box', P.min(0).round(2), P.max(0).round(2))
def spread(im, U, I):          # carry the coat past the edge of each patch, so shrinking the picture brings in no background
    n = 2048; a = np.asarray(im.resize((n, n), Image.LANCZOS)); c = Image.new('1', (n, n)); dr = ImageDraw.Draw(c); T = (U[I.reshape(-1, 3)] * n).round(1)
    for t in T.reshape(-1, 6).tolist(): dr.polygon(t, fill=1)
    k = distance_transform_edt(~binary_erosion(np.asarray(c), iterations=1), return_distances=False, return_indices=True); return Image.fromarray(a[k[0], k[1]])
def picture(id, g, d, U, I):
    m = g['materials'][0]; f = lambda t: d + '/' + g['images'][g['textures'][t['index']]['source']]['uri']; o = os.path.join(HERE, '..', 'models', 'dogs', 'lab-')
    if id == 'boxer': return [Image.open(f(m[k])).convert('RGB').save(f'{o}{id}{n}.webp', quality=q, method=6) for k, n, q in (('normalTexture', '-normal', 80),)] + [Image.open(f(m['pbrMetallicRoughness']['baseColorTexture'])).save(f'{o}{id}.webp', quality=84, method=6)]      # already drawn at its final size
    im = Image.open(f(m['pbrMetallicRoughness']['baseColorTexture'])).convert('RGB'); spread(im, U, I).resize((1024, 1024), Image.LANCZOS).save(f'{o}{id}.webp', quality=86, method=6)
    if id in ('golden', 'pitbull') and 'normalTexture' in m: Image.open(f(m['normalTexture'])).convert('RGB').resize((1024, 1024), Image.LANCZOS).save(f'{o}{id}-normal.webp', quality=82, method=6)
def rig(id, D):
    d = f"{SRC}/{D['dir']}"; g, P, U, I, B = load(d); picture(id, g, d, U, I)
    if B: return own(id, P, U, I, B, D['fit'])
    if D['turn']: P = np.c_[-P[:, 2], P[:, 1], P[:, 0]]
    P[:, 1] -= P[:, 1].min(); h = P[:, 1].max(); t = (P[:, 1] > h * .42) & (P[:, 1] < h * .66); yaw = D['yaw']
    if yaw is None: q = P[t][:, [0, 2]]; q = q - q.mean(0); w, v = np.linalg.eigh(q.T @ q); a = v[:, 1] * np.sign(v[1, 1]); yaw = np.arctan2(a[0], a[1])
    c, s = np.cos(-yaw), np.sin(-yaw); P = np.c_[P[:, 0] * c + P[:, 2] * s, P[:, 1], -P[:, 0] * s + P[:, 2] * c]; lo, hi = np.percentile(P[t][:, 2], [1, 99]); P *= 3 / (hi - lo); P[:, 0] -= np.median(P[t][:, 0]); P[:, 2] -= np.percentile(P[t][:, 2], [1, 99]).mean()
    _, inv = np.unique(P.round(4), axis=0, return_inverse=True); inv = inv.ravel(); N = normals(P, I, inv); x, y, z = P.T; R = {}
    def mid(Y, Z):       # the middle of the body at that spot
        k = (np.abs(z - Z) < .12) & (np.abs(y - Y) < .3); return (np.percentile(x[k], 4) + np.percentile(x[k], 96)) / 2 if k.sum() > 20 else 0
    for n, (Y, Z) in zip(['Back', 'Torso', 'Torso2', 'Torso3'], D['spine']): R[n] = [mid(Y, Z), Y, Z]
    for n, (Y, Z) in zip(['Neck1', 'Neck2', 'Neck3'], D['neck']): R[n] = [mid(Y, Z), Y, Z]
    hy, hz, hx = D['head']; R['Head'] = [hx, hy, hz]; nose = np.array([D['nose'][2], D['nose'][0], D['nose'][1]])
    for s, sg in (('L', 1), ('R', -1)):
        for key, nm in (('front', ['FrontUpperLeg', 'FrontLowerLeg', 'IKFrontLeg', 'FF']), ('hind', ['BackLeg', 'BackUpperLeg', 'BackLowerLeg', 'IKBackLeg', 'FFB'])):
            J = D.get(key + s, D[key]); fz = J[-1][1]; low = (y < .12) & (np.abs(z - fz) < .55) & (x * sg > .02); c0 = np.array([x[low].mean(), z[low].mean()]); shift = c0[1] - np.mean([J[-1][1], J[-2][1]]); path = {}      # follow the leg up from its paw
            cur = c0.copy()
            for Y in np.arange(.06, J[1][0] if key == 'front' else J[2][0] + .05, .05):
                k = (np.abs(y - Y) < .05) & (np.hypot(x - cur[0], z - cur[1]) < .2) & (x * sg > 0)
                if k.sum() > 8: cur = np.array([(x[k].min() + x[k].max()) / 2, (z[k].min() + z[k].max()) / 2])
                path[round(Y, 2)] = cur.copy()
            for i, (n, (Y, Z)) in enumerate(zip(nm, J)):
                last = max(path); q = path[min(path, key=lambda v: abs(v - Y))]
                if Y > last + .06: q = np.array([q[0] * .92, Z + shift * max(0, 1 - (Y - last) * 1.4)])
                if i == len(J) - 1: q = np.array([q[0], q[1] + .1])
                R[f'{n}.{s}'] = [q[0], Y, q[1]]
        a = R['FrontUpperLeg.' + s]; R['FrontShoulder.' + s] = [a[0] * .7, a[1], a[2]]; a = R['BackLeg.' + s]; R['BackShoulder.' + s] = [a[0] * .7, a[1], a[2]]
    for k in range(6): R[f'Tail{k + 1}'] = R['Back'] if not D['tail'] else list(np.array([0, *D['tail'][0]]) * (1 - k / 6) + np.array([x[(z < D['tail'][1][1] + .15)].mean(), *D['tail'][1]]) * (k / 6))
    R = {k: np.array(v, float) for k, v in R.items()}; r = D['r']; S = []; T = lambda n, b, rad: S.append((n, R[n], b, rad * r))
    T('Back', R['Torso'], .46); T('Torso', R['Torso2'], .46); T('Torso2', R['Torso3'], .46); T('Torso3', R['Neck1'], .42); T('Neck1', R['Neck2'], .36); T('Neck2', R['Neck3'], .33); T('Neck3', R['Head'], .3); T('Head', nose, .34)
    S.append(('Back', R['Back'] + [0, 0, -.25], R['Back'], .4 * r))
    for s in 'LR':
        T('FrontUpperLeg.' + s, R['FrontLowerLeg.' + s], .17); T('FrontLowerLeg.' + s, R['IKFrontLeg.' + s], .15); T('IKFrontLeg.' + s, R['FF.' + s], .12); T('FF.' + s, R['FF.' + s] + [0, -.02, .15], .12); T('BackLeg.' + s, R['BackUpperLeg.' + s], .25); T('BackUpperLeg.' + s, R['BackLowerLeg.' + s], .17); T('BackLowerLeg.' + s, R['IKBackLeg.' + s], .12); T('IKBackLeg.' + s, R['FFB.' + s], .11); T('FFB.' + s, R['FFB.' + s] + [0, -.02, .15], .12)
    if D['tail']:
        for k in range(5): T(f'Tail{k + 1}', R[f'Tail{k + 2}'], .2)
        T('Tail6', R['Tail6'] * 2 - R['Tail5'], .2)
    full = inv; _, inv = np.unique(np.floor(P / .035), axis=0, return_inverse=True); inv = inv.ravel()      # weights are worked out on a coarse copy of the body: quick, and it ties loose tufts to what they sit on
    m = inv.max() + 1; first = np.zeros(m, int); first[inv] = np.arange(len(P)); Q = P[first]; names = list(R); far = np.stack([seg(Q, a, b) / rad for _, a, b, rad in S], 1)
    for k, (n, a, b, rad) in enumerate(S):         # a left leg never holds right-side skin; legs stay below the shoulder line
        if n.endswith('.L'): far[:, k] += 9 * (Q[:, 0] < -.02)
        if n.endswith('.R'): far[:, k] += 9 * (Q[:, 0] > .02)
        if n.startswith('Tail'): far[:, k] += 9 * (Q[:, 2] > R['Tail1'][2] + .05)
    W = np.zeros((m, len(names))); W[np.arange(m), [names.index(S[k][0]) for k in far.argmin(1)]] = 1
    E = inv[I.reshape(-1, 3)]; e = np.concatenate([E[:, [0, 1]], E[:, [1, 2]], E[:, [2, 0]]]); A = coo_matrix((np.ones(len(e) * 2), (np.r_[e[:, 0], e[:, 1]], np.r_[e[:, 1], e[:, 0]])), shape=(m, m)).tocsr(); A.setdiag(0); A.eliminate_zeros(); A.data[:] = 1; A = diags(1 / np.maximum(np.asarray(A.sum(1)).ravel(), 1)) @ A
    steps = 14
    for _ in range(steps): W = W * .4 + (A @ W) * .6
    top = np.argsort(-W, 1)[:, :4]; w = np.take_along_axis(W, top, 1); w /= w.sum(1, keepdims=True); write(id, P, N, U, I, names, [R[n] for n in names], top[inv], w[inv], dict(look=D['look'], nose=list(map(float, nose)), eyes=g.get('eyes', []))); print('  cells', m, {n: [round(float(q), 2) for q in v] for n, v in R.items() if n.endswith('.L') or n in ('Back', 'Head')})
def own(id, P, U, I, B, fit):         # the pit bull brought its own skeleton: same joints, other names
    NM = {'Root_M': 'Back', 'RootPart1_M': 'Back', 'Spine1_M': 'Torso', 'Spine1Part1_M': 'Torso2', 'Chest_M': 'Torso3', 'Neck_M': 'Neck1', 'NeckPart1_M': 'Neck2', 'NeckPart2_M': 'Neck3', 'NeckPart3_M': 'Neck3', 'Head_M': 'Head', 'Jaw_M': 'Head', 'joint1': 'Head'}
    for s in 'LR': NM |= {f'Ear_{s}': 'Head', f'Ear02_{s}': 'Head', f'frontRump_{s}': f'FrontShoulder.{s}', f'frontHip_{s}': f'FrontUpperLeg.{s}', f'frontKnee_{s}': f'FrontLowerLeg.{s}', f'frontAnkle_{s}': f'IKFrontLeg.{s}', f'frontToes_{s}': f'FF.{s}', f'backRump_{s}': f'BackLeg.{s}', f'backHip_{s}': f'BackUpperLeg.{s}', f'backKnee_{s}': f'BackLowerLeg.{s}', f'backAnkle_{s}': f'IKBackLeg.{s}', f'backToes_{s}': f'FFB.{s}'}
    NM |= {f'Tail{k}_M': f'Tail{max(1, k)}' for k in range(7)}
    def key(n):
        for k in sorted(NM, key=len, reverse=True):
            if n.startswith(k + '_'): return NM[k]
        return 'Back'
    K = [key(n) for n in B[0]]; X = np.array(B[1]) * fit; big = max(len(q) for q in B[2]); P = P * np.concatenate([np.full(len(q), 1 if len(q) == big else fit) for q in B[2]])[:, None]; up = X[K.index('Head')] - X[K.index('FF.L')]; print('  up', up.round(2), 'nose way', (X[K.index('Head')] - X[K.index('Back')]).round(2), 'left', (X[K.index('FF.L')] - X[K.index('FF.R')]).round(2))
    fwd = X[K.index('Head')] - X[K.index('Back')]; left = X[K.index('FF.L')] - X[K.index('FF.R')]; ax = lambda v, no=(): max((i for i in range(3) if i not in no), key=lambda i: abs(v[i])); il = ax(left); iu = ax(X[K.index('FrontUpperLeg.L')] - X[K.index('FF.L')], (il,)); iz = 3 - il - iu; M = np.zeros((3, 3)); M[0, il] = np.sign(left[il]); M[1, iu] = np.sign((X[K.index('FrontUpperLeg.L')] - X[K.index('FF.L')])[iu]); M[2, iz] = np.sign(fwd[iz])
    P = P @ M.T; X = X @ M.T; lo = P.min(0); k = 2.76 / (P[:, 1].max() - lo[1]); sh = np.array([np.median(P[:, 0]), lo[1], 0]); P = (P - sh) * k; X = (X - sh) * k; print('  mirrored' if np.linalg.det(M) < 0 else '  straight', 'k', round(k, 3))
    names = list(dict.fromkeys(K)); rest = {n: X[K.index(n)] for n in names}; rest['Back'] = X[[i for i, n in enumerate(B[0]) if n.startswith('RootPart1')][0]]
    rest['Back'] = np.array([0, rest['Back'][1], rest['BackLeg.L'][2]]); rest['Torso'] = (rest['Back'] + rest['Torso2']) / 2        # its spine starts at the waist; ours at the hips
    for s in 'LR': names.append('BackShoulder.' + s); rest['BackShoulder.' + s] = rest['BackLeg.' + s]
    zc = (rest['Back'][2] + rest['Torso3'][2]) / 2; P[:, 2] -= zc; rest = {n: v - [0, 0, zc] for n, v in rest.items()}
    J = np.array([names.index(n) for n in K])[np.concatenate(B[2])]; w = np.concatenate(B[3]).astype(float); w /= np.maximum(w.sum(1, keepdims=True), 1e-9); _, inv = np.unique(P.round(4), axis=0, return_inverse=True); inv = inv.ravel(); N = normals(P, I, inv); write(id, P, N, U, I, names, [rest[n] for n in names], J, w, dict(look=0, nose=[0, 2.4, 2.4])); print(json.dumps({n: [round(float(q), 2) for q in v] for n, v in rest.items() if not n.endswith('.R')}))
if __name__ == '__main__':
    for id in (sys.argv[3].split(',') if len(sys.argv) > 3 else DOGS): rig(id, DOGS[id])
