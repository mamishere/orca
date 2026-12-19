import sys
from PIL import Image, ImageFilter
src, out = sys.argv[1], sys.argv[2]
im = Image.open(src).convert('RGBA')
w, h = im.size
px = im.load()
# Keep the tile's lit edge rim out of the glyph mapping: only pixels well inside the tile may become glyph.
inner = im.getchannel('A').point(lambda v: 255 if v == 255 else 0).filter(ImageFilter.MinFilter(61)).load()
BLUE = (0, 122, 204)  # VS Code blue
def smooth(a, b, x):
    t = max(0.0, min(1.0, (x - a) / (b - a)))
    return t * t * (3 - 2 * t)
for y in range(h):
    for x in range(w):
        r, g, b, a = px[x, y]
        if a < 255:
            continue  # keep the original soft shadow rim
        L = (0.299 * r + 0.587 * g + 0.114 * b) / 255.0
        m = smooth(0.30, 0.50, L) if inner[x, y] == 255 else 0.0  # 0 = tile background, 1 = glyph
        shade = 0.64 + 0.5 * max(0.0, min(1.0, (L - 0.45) / 0.55))  # metallic relief on the glyph
        glyph = tuple(max(0, min(255, int(c * shade + (255 - c) * max(0.0, shade - 1.0) * 0.9))) for c in BLUE)
        t = y / h
        bg = (int(250 - 14 * t), int(251 - 12 * t), int(253 - 10 * t))
        px[x, y] = tuple(int(bg[i] * (1 - m) + glyph[i] * m) for i in range(3)) + (255,)
im.save(out)
