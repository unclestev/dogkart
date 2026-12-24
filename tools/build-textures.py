# Shrinks the chariot's textures: python tools/build-textures.py <chariot folder>
import sys, os
from PIL import Image
src, out = sys.argv[1] + '/textures/Base.002_', os.path.join(os.path.dirname(__file__), '..', 'models', 'karts', 'chariot-')
for a, b, n, q in [('baseColor', 'color', 1024, 84), ('normal', 'normal', 1024, 86), ('metallicRoughness', 'rough', 512, 80)]:
    im = Image.open(src + a + '.png').convert('RGB').resize((n, n), Image.LANCZOS); im.save(out + b + '.webp', quality=q); print(b, os.path.getsize(out + b + '.webp') // 1024, 'KB')
