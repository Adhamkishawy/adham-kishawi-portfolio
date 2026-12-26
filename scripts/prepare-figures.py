"""Adham's own shadows (specs/012 T017), from his painted poses.
1. Takes the grey wash painted under his shoes out of every pose: it was one flat puddle, cut off at the edges.
2. Puts a soft contact shade under each sole instead, so he stands on the floor.
3. Writes public/studio/scene/figure-<pose>-shadow.webp: his outline in that pose, cut at the soles,
   sharp at the feet and softer towards the head, as a real shadow is. The scene lays it on the floor and up the wall.
Safe to run again. Run from the repo root: python scripts/prepare-figures.py"""
import numpy as np
from PIL import Image, ImageDraw, ImageFilter as F

POSES = {
    'desk': ('public/studio/adham-hero-figure.webp', .037),
    'monitor': ('public/studio/poses/monitor.webp', .0375),
    'shelf': ('public/studio/poses/shelf.webp', .0356),
    'board': ('public/studio/poses/board.webp', .0434),
    'frames': ('public/studio/poses/frames.webp', .0468),
    'door': ('public/studio/poses/door.webp', .0408),
}  # sole margins: SOLE_MARGIN in src/lib/studio-scene.ts
SMALL = 340                     # width of the desk pose served to phones
SHOES = 1000                    # the wash is all below this row
PAD_X, PAD_TOP = .14, .1        # SHADOW_PAD in src/lib/studio-scene.ts
INK = (64, 40, 26)


def morph(m, *steps):
    im = Image.fromarray((m * 255).astype(np.uint8))
    for k in steps:
        im = im.filter(F.MaxFilter(2 * k + 1) if k > 0 else F.MinFilter(-2 * k + 1))
    return np.asarray(im) > 127


def outside(m):
    im = Image.new('L', (m.shape[1] + 2, m.shape[0] + 1), 0)
    im.paste(Image.fromarray((m * 255).astype(np.uint8)), (1, 0))
    ImageDraw.floodfill(im, (0, im.height - 1), 128)
    return (np.asarray(im) == 128)[:-1, 1:-1]


def blur(a, r):
    return np.asarray(Image.fromarray(a.clip(0, 255).astype(np.uint8)).filter(F.GaussianBlur(r))).astype(np.float32)


def grounded(im):
    a = np.asarray(im).copy()
    part = a[SHOES:].astype(np.float32)
    alpha, light = part[..., 3], part[..., :3].mean(-1)
    solid = (alpha > 232) & (light < 172)
    shoes = morph(morph(solid, -3, 3), 3) & solid
    shoes = ~outside(morph(shoes, 2, -2))
    below = np.arange(part.shape[0])[:, None] > 62      # the trousers end above this
    for _ in range(16):         # paper-coloured specks outside the ink outline
        edge = shoes & ~morph(shoes, -1)
        shoes &= ~(edge & below & (light > 104) & (part[..., 0] - part[..., 2] > 12))
    shoes = ~outside(morph(shoes, -1, 1))
    keep = np.minimum(alpha, (blur(shoes * 255., .9) * 1.5 - 64).clip(0, 255))
    ramp = np.clip(np.arange(part.shape[0]) / 12, 0, 1)[:, None]
    keep = alpha * (1 - ramp) + keep * ramp
    # Where a sole meets the floor: the lowest shoe pixel of every column, softened.
    rows = np.arange(part.shape[0])[:, None]
    low = np.where(shoes.any(0), part.shape[0] - 1 - np.argmax(shoes[::-1], 0), -99)
    sole = (rows > low - 16) & (rows < low + 5)
    shade = np.maximum(blur(sole * 255., 3.2) * .62, blur(sole * 255., 9) * .5) * ramp
    k = keep[..., None] / 255
    total = k + shade[..., None] / 255 * (1 - k)
    rgb = (part[..., :3] * k + np.array(INK) * (shade[..., None] / 255) * (1 - k)) / np.maximum(total, 1e-3)
    a[SHOES:] = np.dstack([np.where(k > .995, part[..., :3], rgb), total * 255]).clip(0, 255).astype(np.uint8)
    return Image.fromarray(a), keep


def cast(im, keep, name, sole):
    alpha = np.asarray(im.getchannel('A')).copy()
    alpha[SHOES:] = keep.astype(np.uint8)
    alpha = alpha[:round(im.height * (1 - sole))]
    w, h = im.width, im.height
    full = np.pad(alpha, ((round(h * PAD_TOP), 60), (round(w * PAD_X),) * 2))
    full[-60:] = full[-61]      # the blur must not eat the line at the soles
    up = np.linspace(1, 0, full.shape[0] - 60)[:, None]
    radii = (3, 9, 18, 30)
    soft = [blur(full, r)[:-60] for r in radii]
    at = up * (len(radii) - 1)
    out = sum(s * np.clip(1 - np.abs(at - i), 0, 1) for i, s in enumerate(soft))
    size = (round(full.shape[1] / 2.5), round((full.shape[0] - 60) / 2.5))
    out = Image.fromarray(out.clip(0, 255).astype(np.uint8)).resize(size, Image.LANCZOS)
    s = Image.new('RGBA', size, (*INK, 0))
    s.putalpha(out)
    s.save(f'public/studio/scene/figure-{name}-shadow.webp', quality=60, alpha_quality=80, method=6)
    print(name, im.size, size)


if __name__ == '__main__':
    for name, (path, sole) in POSES.items():
        im, keep = grounded(Image.open(path).convert('RGBA'))
        im.save(path, quality=90, method=6)
        if name == 'desk':
            small = im.resize((SMALL, round(im.height * SMALL / im.width)), Image.LANCZOS)
            small.save(path.replace('.webp', '-sm.webp'), quality=82, method=6)
        cast(im, keep, name, sole)
