# Draws the Dog Kart wordmark (img/wordmark.svg, all outlines, no font needed). The dog on top is added by tools/logo.html.
#   python tools/build-logo.py <TitanOne-Regular.ttf>     (Titan One, SIL Open Font License; needs: pip install fonttools)
import sys, math, os
from fontTools.ttLib import TTFont
from fontTools.pens.recordingPen import DecomposingRecordingPen
f = TTFont(sys.argv[1]); gs, cmap, hm = f.getGlyphSet(), f.getBestCmap(), f['hmtx']; UP = f['head'].unitsPerEm
def glyphs(text, size, track):
    x, out = 0, []
    for ch in text:
        n = cmap[ord(ch)]; p = DecomposingRecordingPen(gs); gs[n].draw(p); out.append((ch, x, p.value)); x += hm[n][0] * size / UP + track
    return out, x - track
def word(text, size, track, cx, base, arch, grow, slant, skip_hole=False):
    G, w = glyphs(text, size, track); k = size / UP; paths, hole = [], None
    def warp(x, y, ox):
        X = ox + x * k - w / 2; Y = y * k; u = X / (w / 2); s = 1 + grow * (u * u)          # taller towards the ends
        return cx + X + Y * slant, base - Y * s + arch * (u * u)
    for ch, ox, rec in G:
        subs, cur = [], None
        for op, a in rec:
            if op == 'moveTo': cur = [('M', [a[0]])]; last = a[0]
            elif op == 'lineTo':                                                              # cut long lines so they bend too
                for i in range(1, 5): cur.append(('L', [(last[0] + (a[0][0] - last[0]) * i / 4, last[1] + (a[0][1] - last[1]) * i / 4)]))
                last = a[0]
            elif op == 'qCurveTo':
                P = list(a)
                if P[-1] is None: P[-1] = ((P[-2][0] + P[0][0]) / 2, (P[-2][1] + P[0][1]) / 2); cur = [('M', [P[-1]])]     # a contour without a point on the curve
                for i in range(len(P) - 1):
                    c = P[i]; e = P[-1] if i == len(P) - 2 else ((P[i][0] + P[i + 1][0]) / 2, (P[i][1] + P[i + 1][1]) / 2); cur.append(('Q', [c, e])); last = e
            elif op == 'curveTo': cur.append(('C', list(a))); last = a[-1]
            elif op in ('closePath', 'endPath'): subs.append(cur)
        def size_of(s): xs = [p[0] for _, a in s for p in a]; ys = [p[1] for _, a in s for p in a]; return min(xs), max(xs), min(ys), max(ys)
        if skip_hole and ch == 'O' and len(subs) > 1:
            subs.sort(key=lambda s: -(size_of(s)[1] - size_of(s)[0])); a, b, c, d = size_of(subs[0]); hole = warp((a + b) / 2, (c + d) / 2, ox) + ((b - a) * k,); subs = subs[:1]
        for s in subs: paths.append(''.join(op + ' '.join('%.1f,%.1f' % warp(x, y, ox) for x, y in a) for op, a in s) + 'Z')
    return ''.join(paths), hole
dog, o = word('DOG', 300, 4, 470, 300, 26, .10, .06, True); kart, _ = word('KART', 300, 0, 505, 566, 26, .10, .06)
x, y, w = o; r = w * .5
paw = '<g fill="#7a3a10">' + f'<ellipse cx="{x}" cy="{y + r * .24:.1f}" rx="{r * .37:.1f}" ry="{r * .3:.1f}"/>' + ''.join(f'<ellipse cx="{x + a * r:.1f}" cy="{y - b * r:.1f}" rx="{r * .135:.1f}" ry="{r * .195:.1f}" transform="rotate({t} {x + a * r:.1f} {y - b * r:.1f})"/>' for a, b, t in [(-.46, .16, -22), (-.17, .43, -7), (.17, .43, 7), (.46, .16, 22)]) + '</g>'
both = dog + kart
layer = lambda d, w, c, dy=0: f'<path d="{d}" transform="translate(0 {dy})" fill="{c}" stroke="{c}" stroke-width="{w}" stroke-linejoin="round"/>'
svg = f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1000 690" role="img" aria-label="Dog Kart">
<defs><linearGradient id="y" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff27a"/><stop offset=".45" stop-color="#ffc81f"/><stop offset="1" stop-color="#ff8f12"/></linearGradient>
<linearGradient id="r" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ff8a5c"/><stop offset=".45" stop-color="#f0402c"/><stop offset="1" stop-color="#b3121f"/></linearGradient>
<linearGradient id="k" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#454b55"/><stop offset="1" stop-color="#23272e"/></linearGradient>
<clipPath id="a"><path d="{dog}"/></clipPath><clipPath id="b"><path d="{kart}"/></clipPath></defs>
<path d="M20 640Q250 560 500 584T985 600L992 650Q760 616 505 634T30 684Z" fill="#fff"/><path d="M34 642Q250 572 500 594T974 610L979 640Q760 606 505 623T42 674Z" fill="url(#k)"/><path d="M70 652Q250 594 500 608T958 622" fill="none" stroke="#ffc81f" stroke-width="7" stroke-dasharray="44 26"/>
{layer(both, 62, '#ffffff', 10)}{layer(both, 40, '#0a3d27', 12)}{layer(both, 40, '#0f5b3a', 0)}
<path d="{dog}" transform="translate(0 9)" fill="#a34a06" stroke="#a34a06" stroke-width="5" stroke-linejoin="round"/><path d="{kart}" transform="translate(0 9)" fill="#6d0a14" stroke="#6d0a14" stroke-width="5" stroke-linejoin="round"/>
<path d="{dog}" fill="url(#y)"/><path d="{kart}" fill="url(#r)"/>
<g clip-path="url(#a)"><path d="{dog}" fill="none" stroke="#fffbd6" stroke-width="11" transform="translate(0 6)" opacity=".85"/><path d="M0 0H1000V170Q500 250 0 170Z" fill="#fff" opacity=".22"/></g><g clip-path="url(#b)"><path d="{kart}" fill="none" stroke="#ffd2bf" stroke-width="10" transform="translate(0 6)" opacity=".8"/><path d="M0 300H1000V440Q500 505 0 440Z" fill="#fff" opacity=".17"/></g>
{paw}</svg>'''
out = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'img'); os.makedirs(out, exist_ok=True); open(os.path.join(out, 'wordmark.svg'), 'w', encoding='utf8', newline='\n').write(svg); print(len(svg), 'bytes')
