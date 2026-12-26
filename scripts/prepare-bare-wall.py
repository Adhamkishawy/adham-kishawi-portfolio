"""The stretch of wall beside him at the welcome, without the door, the mailbox and the coat
(specs/010, BARE_WALL of src/lib/studio-scene.ts): the page's first words are written on it.
Made only from the painted wall on both sides of the door. Safe to run again.
Run from the repo root: python scripts/prepare-bare-wall.py"""
import numpy as np
from PIL import Image, ImageFilter as F

WALL_X, WALL_W, FLOOR_Y, WALL_H = 1600 - 2800, 5600, 1546, 2046
X, Y, W, H = 2130, 440, 1250, 1106  # BARE_WALL

wall = Image.open('public/studio/scene/wall.webp').convert('RGB')
k = wall.width / WALL_W
px = lambda x: round((x - WALL_X) * k)
py = lambda y: round((y - (FLOOR_Y - WALL_H)) * wall.height / WALL_H)
a = np.asarray(wall, np.float32)[py(Y):py(FLOOR_Y)]
x0, w, h = px(X), px(X + W) - px(X), a.shape[0]

def mirrored(lo, hi, start, step):
    """Columns lo..hi of the wall, walked to and fro so no edge shows."""
    n = hi - lo
    t = np.abs((start + step * np.arange(w)) % (2 * n) - n).astype(int).clip(0, n - 1)
    return a[:, lo + t]

left = mirrored(px(1720), px(2200), 0, 1)
right = mirrored(px(3400), px(4000), 0, 1)
t = np.linspace(0, 1, w, dtype=np.float32)
t = (1 - np.cos(np.pi * t)) / 2
out = left * (1 - t)[None, :, None] + right * t[None, :, None]
# Meet the real wall's own colour at both edges and at the top.
real = np.asarray(Image.fromarray(a[:, x0:x0 + w].astype(np.uint8)).filter(F.GaussianBlur(3)), np.float32)
low = np.asarray(Image.fromarray(out.clip(0, 255).astype(np.uint8)).filter(F.GaussianBlur(3)), np.float32)
edge = 22
for i, at in ((0, slice(0, edge)), (1, slice(w - edge, w))):
    shift = (real[:, at] - low[:, at]).mean(1, keepdims=True)
    # Only its broad light, never a thing that hangs near the edge.
    shift = np.repeat(np.median(shift, 0, keepdims=True), h, 0)
    out += shift * ((1 - t) if i == 0 else t)[None, :, None] * .9
alpha = np.ones((h, w), np.float32)
ramp = np.clip(np.arange(w) / 40, 0, 1)
alpha *= np.minimum(ramp, ramp[::-1])[None]
alpha *= np.clip(np.arange(h) / 40, 0, 1)[:, None]
img = Image.fromarray(np.dstack([out.clip(0, 255), alpha * 255]).astype(np.uint8), 'RGBA')
img.save('public/studio/scene/bare-wall.webp', quality=82, method=6)
img.resize((640, round(640 * h / w)), Image.LANCZOS).save('public/studio/scene/bare-wall-sm.webp', quality=80, method=6)
print(img.size)
