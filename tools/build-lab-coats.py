# Makes the three labs' coats from the downloaded Labrador's picture: python tools/build-lab-coats.py <folder of the download>
# Only the fur is recoloured; eyes, nose, tongue, gums and teeth keep their own colours.
import sys, os
import numpy as np
from PIL import Image, ImageFilter
src, out = sys.argv[1] + '/textures/material_', os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'models', 'dogs', 'lab-')
A = np.asarray(Image.open(src + 'baseColor.png').convert('RGB').resize((1024, 1024), Image.LANCZOS)).astype(np.float32) / 255
r, g, b = A[..., 0], A[..., 1], A[..., 2]; lum = A @ np.array([.3, .59, .11], np.float32); mx, mn = A.max(-1), A.min(-1); sat = (mx - mn) / np.maximum(mx, .02)
hue = np.degrees(np.arctan2(1.732 * (g - b), 2 * r - g - b)) % 360
ramp = lambda x, lo, hi: np.clip((x - lo) / (hi - lo), 0, 1)
fur = ramp(hue, 14, 24) * (1 - ramp(hue, 58, 75)) * ramp(sat, .10, .2)                    # tan and brown, not red gums, white teeth or the black nose
fur = np.asarray(Image.fromarray((fur * 255).astype(np.uint8)).filter(ImageFilter.MaxFilter(5)).filter(ImageFilter.GaussianBlur(2))).astype(np.float32)[..., None] / 255
blur = lambda m, grow, b: np.asarray(Image.fromarray((m * 255).astype(np.uint8)).filter(ImageFilter.MaxFilter(grow)).filter(ImageFilter.GaussianBlur(b))).astype(np.float32)[..., None] / 255
white = ((sat < .27) & (lum > .68)).astype(np.float32); white = np.asarray(Image.fromarray((white * 255).astype(np.uint8)).filter(ImageFilter.MinFilter(3))).astype(np.float32) / 255   # teeth, not single light hairs
yy, xx = np.mgrid[0:1024, 0:1024] / 1024; eye = np.maximum(*[(np.hypot(xx - u, yy - v) < .017).astype(np.float32) for u, v in ((.686, .48), (.302, .76))])
fur = fur * (1 - blur(white, 17, 2)) * (1 - blur(eye, 3, 2))
soft = np.asarray(Image.fromarray((lum * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(26))).astype(np.float32) / 255
detail = (lum / np.maximum(soft, .05))[..., None]
only = sys.argv[3].split(',') if len(sys.argv) > 3 else None
def save(n, im, q=86):
    if only and n not in only: return
    f = out + n + '.webp'; Image.fromarray((np.clip(im, 0, 1) * 255).astype(np.uint8)).save(f, quality=q, method=6); print(n, os.path.getsize(f) // 1024, 'KB')
col = lambda h: np.array([int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)], np.float32)
shade = np.clip(lum[..., None] / .62, 0, 1.35)
def coat(base, k, d): return base * (1 - k + k * shade) * (1 - d + d * detail)
save('yellow', A * (1 - fur) + fur * np.clip(coat(col('#d2a868'), .7, .3), 0, 1))
save('black', A * (1 - fur) + fur * coat(col('#2a2929'), .45, .8))
save('smoke', A * (1 - fur) + fur * coat(col('#62656b'), .6, .6))
nm = Image.open(src + 'normal.png').convert('RGB').resize((1024, 1024), Image.LANCZOS); nm.save(out + 'normal.webp', quality=84); print('normal', os.path.getsize(out + 'normal.webp') // 1024, 'KB')

# ---- dogs reshaped from the Labrador: painted by where each spot sits on the standing dog (x = its left, y = up, z = forward) ----
import json
from scipy.ndimage import map_coordinates, distance_transform_edt, gaussian_filter
g = json.load(open(sys.argv[1] + '/scene.gltf', encoding='utf8')); raw = open(sys.argv[1] + '/scene.bin', 'rb').read()
def get(i):
    a = g['accessors'][i]; v = g['bufferViews'][a['bufferView']]; n = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4}[a['type']]; t = np.dtype({5126: '<f4', 5123: '<u2', 5125: '<u4', 5121: 'u1'}[a['componentType']]); st = v.get('byteStride') or n * t.itemsize; o = v.get('byteOffset', 0) + a.get('byteOffset', 0)
    return np.ndarray((a['count'], n), t, raw, o, (st, t.itemsize)).copy()
pr = g['meshes'][0]['primitives'][0]; PO, UV, IX = get(pr['attributes']['POSITION']), get(pr['attributes']['TEXCOORD_0']), get(pr['indices']).reshape(-1, 3); NM = 1024
kept = os.path.join(sys.argv[1], 'where.npy'); pos = np.zeros((NM, NM, 3), np.float32); hit = np.zeros((NM, NM), bool)
for t in ([] if os.path.exists(kept) else IX):
    q = UV[t] * NM - .5; lo = np.maximum(np.floor(q.min(0)).astype(int), 0); hi = np.minimum(np.ceil(q.max(0)).astype(int) + 1, NM)
    X, Y = np.meshgrid(np.arange(lo[0], hi[0]), np.arange(lo[1], hi[1])); (ax, ay), (bx, by), (cx, cy) = q; d = (by - cy) * (ax - cx) + (cx - bx) * (ay - cy)
    if not X.size or abs(d) < 1e-9: continue
    u = ((by - cy) * (X - cx) + (cx - bx) * (Y - cy)) / d; v = ((cy - ay) * (X - cx) + (ax - cx) * (Y - cy)) / d; m = (u > -.02) & (v > -.02) & (u + v < 1.02)
    if m.any(): pos[Y[m], X[m]] = u[m][:, None] * PO[t[0]] + v[m][:, None] * PO[t[1]] + (1 - u - v)[m][:, None] * PO[t[2]]; hit[Y[m], X[m]] = True
pos = np.load(kept) if os.path.exists(kept) else pos[tuple(distance_transform_edt(~hit, return_indices=True)[1])]; np.save(kept, pos); x, y, z = pos[..., 0], pos[..., 1], pos[..., 2]
vol = gaussian_filter(np.random.default_rng(7).standard_normal((48, 48, 48)), .8, mode='wrap'); vol /= vol.std()
noise = lambda f, a=1, b=1, c=1: map_coordinates(vol, [x * f * a, y * f * b, z * f * c], order=1, mode='grid-wrap')
S = lambda v, a, b: (lambda t: t * t * (3 - 2 * t))(np.clip((v - a) / (b - a), 0, 1)); mix = lambda a, b, t: a + (b - a) * np.asarray(t)[..., None]
full = lambda h: np.broadcast_to(col(h), pos.shape); leg = 1 - S(y, .95, 1.25)
iris = blur(eye, 1, 1.5) * (S(sat, .2, .34) * S(lum, .12, .22))[..., None]
OWN = ('golden', 'husky', 'corgi', 'pitbull', 'mastiff')      # these now come from downloads of their own (tools/rig-dogs.py); their pictures must not be overwritten
def finish(n, base, k, d):
    if n in OWN: return
    B = A * (1 - iris) + iris * np.clip(lum[..., None] * np.array([1.0, 1.75, 2.35], np.float32), 0, 1) if n == 'husky' else A; save(n, B * (1 - fur) + fur * base * coat(np.ones(3, np.float32), k, d))
# the owner's mutt: mostly black, copper brindle, left front leg white half way up, no other white
along = z * 31 + y * 6 * np.sign(z + 9) + noise(2.6) * 2.4 + noise(7) * .9; along = np.where((leg > .5) | (z > 1.75), y * 34 + noise(3) * 2.8 + noise(8) * .8, along)
stripe = S(np.sin(along) + noise(7, 1, .4, 1) * .6, .52, 1.15) * S(noise(2.2, 1.3) + .55 + .5 * leg + .3 * S(np.abs(x), .2, .5), 0, .9)
stripe *= (1 - .75 * S(y, 2.05, 2.25) * (z < 1.6)) * (1 - .85 * S(z, 2.02, 2.15)); brow = np.exp(-(((np.abs(x) - .13) / .06) ** 2 + ((y - 2.6) / .045) ** 2 + ((z - 2.02) / .12) ** 2)); cheek = S(z, 1.85, 2) * (1 - S(z, 2.15, 2.35)) * S(np.abs(x), .14, .26) * (1 - S(y, 2.3, 2.45)) * .55
c = mix(full('#1c1817'), full('#96501f'), np.clip(np.maximum(stripe * .85, np.maximum(brow * .8, cheek * (.5 + .4 * noise(9)))), 0, 1)); white_leg = (1 - S(y + noise(5) * .035, .6, .68)) * (x > 0) * (z > .4); finish('mutt', mix(c, full('#e9e4dc'), white_leg), .4, .5)
# German shepherd: tan with a black saddle, dark ears, muzzle and tail top
sad = S(y + noise(4) * .06 + noise(14) * .02, 1.62, 1.86) * S(z, -1.75, -1.35) * (1 - S(z + noise(4) * .08, 1.25, 1.75)); sad = np.maximum(sad, S(-z, 1.3, 1.5) * S(y + noise(5) * .04, 1.6, 1.68) * .9); ear = S(np.abs(x), .3, .36) * S(y, 2, 2.1) * S(-z, -2.1, -2) * .8
mask = S(z + noise(6) * .03, 2.12, 2.3); top = S(y, 2.5, 2.68) * S(z, 1.5, 1.7) * .55; light = np.maximum(1 - S(y, .3, 1), S(z, 1, 1.3) * (1 - S(y, 1.6, 1.9))) * .5
finish('shepherd', mix(mix(full('#ab8053'), full('#c8a880'), light), full('#1d1816'), np.clip(np.maximum.reduce([sad, ear, mask * .92, top]), 0, 1)), .5, .5)
ax = np.abs(x); head = S(z, 1.6, 1.8) * S(y, 1.9, 2.05); front = S(z, 1, 1.3) * (1 - head); spot = lambda X, Y, Z, r: np.exp(-(((ax - X) ** 2 + (y - Y) ** 2 + (z - Z) ** 2) / r ** 2))
n1, n2, n3 = noise(4), noise(9), noise(16, 1, .4, 1); low = 1 - S(y + n1 * .05, .85, 1.35)
earm = S(ax, .3, .36) * S(y, 2, 2.1) * (1 - S(z, 2, 2.1)); wavy = 1 + .1 * n3 + .06 * n2
finish('golden', mix(full('#b58248'), full('#d9b684'), np.clip(np.maximum.reduce([low * .7, front * .8, .45 * head * S(z, 2.05, 2.3)]) - earm * .3, 0, 1)) * wavy[..., None], .6, .5)
finish('dachshund', mix(full('#6b3a26'), full('#432318'), np.clip(np.maximum(earm * .8, S(y, 1.9, 2.2) * (1 - head) * .6), 0, 1)) * (1 + .05 * n3)[..., None], .55, .4)
hd = np.maximum(S(y + n2 * .015, 2.47, 2.56) * (1 - S(z, 2.0, 2.1)), S(z, 1.95, 2.05) * (1 - S(ax, .035, .07)) * S(y, 2.3, 2.4) * (1 - S(z, 2.3, 2.42)) * .8); hd = np.maximum(hd * (1 - .95 * spot(.13, 2.62, 2.0, .06)), np.maximum(earm * .9, S(-z, -1.78, -1.62)))
bd = S(y + n1 * .06 + n2 * .03, 1.42, 1.62) * (1 - S(z + n1 * .05, 1.2, 1.5) * (1 - S(y, 1.85, 2.05))); dark = np.clip(np.where(head > .5, hd, bd), 0, 1); hs = mix(full('#efeeea'), full('#4b535c'), dark) * (1 + .12 * n3 * dark)[..., None]; finish('husky', hs, .5, .5)
wh = np.clip(np.maximum.reduce([1 - S(y + n1 * .03, .6, .72), S(z, 1.05, 1.3) * (1 - S(y, 1.8, 2.05)) * (1 - S(ax, .3, .42)), S(z + n2 * .02, 2.14, 2.24) * (1 - .0 * y), S(z, 1.85, 1.95) * (1 - S(ax + n2 * .008, .035, .065)) * S(y, 2.3, 2.4), S(z, 1.3, 1.42) * (1 - S(z, 1.58, 1.7)) * (1 - S(y, 2.25, 2.4))]), 0, 1)
finish('corgi', mix(full('#a96f42') * wavy[..., None], full('#f4eee2'), wh), .5, .45)
wh = np.clip(np.maximum.reduce([1 - S(y + n1 * .04, .22, .3), S(z, 1.05, 1.25) * (1 - S(y + n1 * .06, 1.75, 1.95)) * (1 - S(ax + n1 * .03, .18, .28)), S(z, 2.0, 2.1) * (1 - S(ax + n2 * .006, .025, .05)) * S(y, 2.3, 2.4), S(z, 2.1, 2.2) * (1 - S(y, 2.14, 2.2))]), 0, 1)
finish('pitbull', mix(full('#56616d'), full('#e8e8e6'), wh), .55, .5)
finish('frenchie', mix(mix(full('#8d857d'), full('#4d4742'), np.clip(S(z, 2.08, 2.2) * .8 + earm * .35, 0, 1)), full('#ece7de'), np.clip(S(z, 1.05, 1.25) * (1 - S(y + n1 * .06, 1.75, 1.95)) * (1 - S(ax + n1 * .03, .22, .32)), 0, 1)), .5, .5)
mk = np.clip(np.maximum.reduce([S(z + n2 * .02, 2.02, 2.16), earm, 1.1 * spot(.14, 2.5, 2.02, .085)]), 0, 1) * .93; finish('mastiff', mix(full('#b88e58'), full('#1f1916'), mk) * (1 + .04 * n3)[..., None], .6, .5)
pt = np.clip(np.maximum.reduce([S(x + n1 * .02, .06, .1) * S(y, 2.3, 2.36) * S(z, 1.5, 1.6) * (1 - S(z, 2.08, 2.14)), earm * (x > 0), S(noise(1.1) + .1 * n1, .75, .95) * S(y, 1.2, 1.4) * (z < 1.2)]), 0, 1); br = S(np.sin(along) + n2 * .5, .1, .9)
finish('bulldog', mix(full('#eeeae2'), mix(full('#8a5a36'), full('#4a3022'), br * .7), pt), .5, .45)
curls = S(np.sin(x * 60 + n1 * 3) * np.sin(y * 57 + n2 * 2) * np.sin(z * 60 + n1 * 2), -.6, .5); finish('poodle', full('#e9dccb') * (.93 + .07 * curls)[..., None], .5, .4)
if len(sys.argv) > 2: Image.fromarray((fur[..., 0] * 255).astype(np.uint8)).save(sys.argv[2])   # look at what counts as fur
