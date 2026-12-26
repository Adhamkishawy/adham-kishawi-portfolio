"""Cut the painted pieces (magenta key) into transparent WebP plates + soft shadows.
Feature 010 "Into the painting": public/studio/scene/<name>.webp and a small <name>-sm.webp.
Run from the repo root: python scripts/prepare-scene.py"""
import os
import sys
import numpy as np
from PIL import Image, ImageFilter, ImageDraw

ART = 'art/010-into-the-painting/'
OUT = 'public/studio/scene/'
SMALL = .5                    # phones
os.makedirs(OUT, exist_ok=True)


def key(im, bg=None):
    """Magenta -> alpha, with the spill pulled out of the edge pixels."""
    a = np.asarray(im.convert('RGB')).astype(np.float32)
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    m = np.minimum(r, b) - g                      # how magenta a pixel is
    bg = np.array(bg, np.float32) if bg else np.median(np.concatenate([a[:6].reshape(-1, 3), a[-6:].reshape(-1, 3)]), axis=0)
    top = max(60.0, float(min(bg[0], bg[2]) - bg[1]))
    alpha = np.clip(1 - (m - 14) / (top * 0.82 - 14), 0, 1)
    safe = np.maximum(alpha, 0.02)[..., None]
    rgb = np.clip((a - bg * (1 - alpha[..., None])) / safe, 0, 255)
    spill = np.clip(np.minimum(rgb[..., 0], rgb[..., 2]) - rgb[..., 1], 0, None)
    edge = (alpha < 0.98)[..., None]
    fixed = rgb - np.stack([spill, np.zeros_like(spill), spill], -1)
    rgb = np.where(edge, np.clip(fixed, 0, 255), a)
    return Image.fromarray(np.dstack([rgb, alpha * 255]).astype(np.uint8), 'RGBA')


def save(im, name, width=None, q=86):
    if width and im.width != width:
        im = im.resize((width, round(im.height * width / im.width)), Image.LANCZOS)
    im.save(f'{OUT}{name}.webp', quality=q, method=6)
    im.resize((round(im.width * SMALL), round(im.height * SMALL)), Image.LANCZOS).save(f'{OUT}{name}-sm.webp', quality=q - 6, method=6)
    print(name, im.size, os.path.getsize(f'{OUT}{name}.webp') // 1024, 'KB')


def branch():
    """The snowy branch between the visitor and the house. Alone: python scripts/prepare-scene.py branch"""
    im = key(Image.open(f'{ART}branch-snow.png'))
    left, top, right, bottom = im.getchannel('A').point(lambda v: 255 if v > 24 else 0).getbbox()
    save(im.crop((0, top - 2, right + 2, bottom + 2)), 'branch', q=84)


def mailbox():
    """The mailbox by the door (feature 012 US4: the sent letter). Alone: python scripts/prepare-scene.py mailbox"""
    im = key(Image.open(f'{ART}mailbox.png'))
    im = im.crop(im.getchannel('A').point(lambda v: 255 if v > 40 else 0).getbbox())
    # The same box in the same place: SentLetter lays the letter and the lid over it.
    x0, y0, x1, y1 = MAILBOX_AT
    out = Image.new('RGBA', (456, 528), (0, 0, 0, 0))
    out.paste(im.resize((x1 - x0, y1 - y0), Image.LANCZOS), (x0, y0))
    save(out, 'mailbox', 456, q=86)


# Where the first, small mailbox stood in its picture.
MAILBOX_AT = (46, 35, 404, 495)
if sys.argv[1:] == ['branch']:
    branch()
    raise SystemExit
if sys.argv[1:] == ['mailbox']:
    mailbox()
    raise SystemExit


def shadow(im, name):
    w, h = im.size
    pad = (round(w * .12), round(h * .12))
    a = Image.new('L', (round(w * 1.24), round(h * 1.12)))
    a.paste(im.getchannel('A'), pad)
    a = a.resize((max(1, a.width // 4), max(1, a.height // 4))).filter(ImageFilter.GaussianBlur(a.width / 4 * .022))
    s = Image.new('RGBA', a.size, (70, 46, 30, 0))
    s.putalpha(a.point(lambda v: int(v * .5)))
    s.save(f'{OUT}{name}-shadow.webp', quality=70)


PAD_X, PAD_TOP = 504, 210      # painting pixels added around the wall (x3200/1344 = world units)


def calm(strip, axis, length):
    """A plain strip repeated (mirrored) to `length`, its blotches softened so the repeat never shows."""
    s = np.asarray(strip).astype(np.float32)
    s = s.mean(axis=axis, keepdims=True) * .75 + s * .25
    pair = np.concatenate([s, np.flip(s, axis)], axis)
    n = length // pair.shape[axis] + 1
    out = np.concatenate([pair] * n, axis)
    return np.take(out, range(length), axis)


def extend(w):
    """Carry the painted wall past its left, right and top edges."""
    a = np.asarray(w).astype(np.float32)
    left = np.flip(calm(a[:, 4:89], 1, PAD_X), 1)
    right = calm(a[:, 4:89], 1, PAD_X)
    cap = np.flip(a[309:346, 1254:1276], 1)        # the coat rack's own end, turned round to finish it
    right[309:346, :cap.shape[1]] = cap
    for i in range(24):                            # melt the joins
        k = (i + 1) / 25
        a[:, i] = a[:, i] * k + left[:, -1 - i] * (1 - k)
        if i < 3:                                  # the coat rack runs to the very edge on the right
            continue
        j = a.shape[1] - 1 - i
        rows = np.r_[0:300, 350:a.shape[0]]
        a[rows, j] = a[rows, j] * k + right[rows, i] * (1 - k)
    a = np.concatenate([left, a, right], 1)
    top = np.flip(calm(a[2:26], 0, PAD_TOP), 0)
    return Image.fromarray(np.concatenate([top, a], 0).clip(0, 255).astype(np.uint8))


def bare(w):
    """The wall without its cork board and frames (feature 012 hangs them itself)."""
    a = np.asarray(w).astype(np.float32)
    clean = a[:, 604:688]
    fill = calm(clean, 1, 420)
    # The light falls off to the right in the painting: follow it.
    left, right = a[205:470, 680:686].mean((0, 1)), a[205:300, 1010:1016].mean((0, 1))
    out = a.copy()
    for x0, y0, x1, y1 in ((688, 196, 950, 474), (912, 196, 1019, 441)):
        ramp = np.linspace(0, 1, 1020 - 680)[x0 - 680:x1 - 680][None, :, None]
        tone = left * (1 - ramp) + right * ramp
        patch = fill[y0:y1, x0 - 680:x1 - 680]
        patch = patch - patch.mean((0, 1)) + tone
        m = Image.new('L', (x1 - x0, y1 - y0), 0)
        ImageDraw.Draw(m).rectangle((7, 7, x1 - x0 - 8, y1 - y0 - 8), fill=255)
        m = np.asarray(m.filter(ImageFilter.GaussianBlur(4))).astype(np.float32)[..., None] / 255
        out[y0:y1, x0:x1] = out[y0:y1, x0:x1] * (1 - m) + patch * m
    return Image.fromarray(out.clip(0, 255).astype(np.uint8))


def unpink(im, hole):
    """The key colour leaves a pink line on the window frame: give those pixels the frame's own warmth."""
    a = np.asarray(im).astype(np.float32)
    x0, y0, x1, y1 = hole
    m = 14
    near = np.zeros(a.shape[:2], bool)
    near[y0 - m:y1 + m, x0 - m:x1 + m] = True
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    a[..., 0] = np.where(near, np.minimum(r, g * 1.16), r)
    a[..., 2] = np.where(near, np.minimum(b, g * .92), b)
    return Image.fromarray(a.astype(np.uint8), 'RGBA')


HOUSE_TOP = 460
HOUSE_SIDE = 72                # the same on the left and right, for a view that swings with the pointer
PAPER = 18                     # the painting fades to bare paper this close to its edge


def widen(a):
    """The house wall carried past its left and right edges: the painting mirrored, without its paper edge."""
    n = HOUSE_SIDE + PAPER
    left, right = a[:, PAPER:PAPER + n][:, ::-1], a[:, -PAPER - n:-PAPER][:, ::-1]
    return np.concatenate([left, a[:, PAPER:-PAPER], right], 1)


BARS = (0, .265, .63)          # crossbars placed so none of them crosses Adham's face


def sash():
    """One casement sash with cold glass, its handle on the meeting side (the right one is this, mirrored).
    Painted wider than half our window: whole columns come out of the middle of the panes,
    where the bars are plain, so posts, corners and handle keep their drawing."""
    im = key(Image.open(f'{ART}sash.png')).crop((186, 197, 648, 1050))
    a = np.asarray(im)
    H = a.shape[0]
    W = round(H * 178 / 426)                       # half the opening
    wood = a[..., 3] > 128
    row = wood[H // 6]                             # through the first panes: post, glass, bar, glass, post
    turns = np.flatnonzero(np.diff(row.astype(int))) + 1
    l0, l1, r0, r1 = (int(v) for v in turns[:4])
    out_of = a.shape[1] - W
    cut = [out_of // 2, out_of - out_of // 2]
    keep = np.ones(a.shape[1], bool)
    for (x0, x1), n in zip(((l0, l1), (r0, r1)), cut):
        m = (x0 + x1) // 2
        keep[m - n // 2:m - n // 2 + n] = False
    a = a[:, keep]
    panes = [(l0, l1 - cut[0]), (r0 - cut[0], r1 - out_of)]
    col = a[:, (panes[0][0] + panes[0][1]) // 2, 3] > 128
    e = np.flatnonzero(np.diff(col.astype(int))) + 1
    rows = [(int(e[k]), int(e[k + 1])) for k in (0, 2, 4)]
    # The crossbars move to BARS by shortening or lengthening plain post beside the glass.
    bar = [(rows[k][1] + rows[k + 1][0]) / 2 for k in (0, 1)]
    more = [round(H * BARS[1] - bar[0])]
    more.append(round(H * BARS[2] - bar[1]) - more[0])
    more.append(-sum(more))
    parts, done, moved = [], 0, 0
    for k, (y0, y1) in enumerate(rows):
        b0, b1 = y0 + 14, y0 + 14 + max(80, 40 - more[k])
        band = Image.fromarray(a[b0:b1], 'RGBA').resize((W, b1 - b0 + more[k]), Image.LANCZOS)
        parts += [a[done:b0], np.asarray(band)]
        rows[k] = (y0 + moved, y1 + moved + more[k])
        done, moved = b1, moved + more[k]
    a = np.concatenate([*parts, a[done:]])
    # Snow and frost gathered in the lower corners of every pane.
    frost = Image.new('L', (W, H), 0)
    f = ImageDraw.Draw(frost)
    glass = Image.new('L', (W, H), 0)
    g = ImageDraw.Draw(glass)
    for x0, x1 in panes:
        for j, (y0, base) in enumerate(rows):
            w, hi = x1 - x0, 34 - 7 * j            # a drift: deep in the outer corner, thin at the other
            curve = [(x0 + w * u / 12, base - 7 - hi * (1 - u / 12) ** 2.2) for u in range(13)]
            f.polygon([(x0, base), *curve, (x1, base)], fill=235)
            g.rectangle((x0 - 2, y0 - 2, x1 + 2, base + 2), fill=255)
    frost = np.asarray(frost.filter(ImageFilter.GaussianBlur(3))).astype(np.uint16) * np.asarray(glass) // 255
    out = Image.new('RGBA', (W, H), (214, 229, 242, 46))
    snow = Image.new('RGBA', (W, H), (248, 250, 253, 0))
    snow.putalpha(Image.fromarray(frost.astype(np.uint8)))
    out = Image.alpha_composite(Image.alpha_composite(out, snow), Image.fromarray(a, 'RGBA'))
    save(out, 'sash')


def piece(name, width):
    p = f'{ART}{name}.png'
    if not os.path.exists(p):
        return print('missing', name)
    im = key(Image.open(p))
    im = im.crop(im.getchannel('A').point(lambda v: 255 if v > 40 else 0).getbbox())
    save(im, name, width)
    shadow(im, name)


for name, width in (('desk', 1500), ('chair', 700), ('bookcase', 900)):
    piece(name, width)
# Adham's shadows, one per pose, come from scripts/prepare-figures.py.

# Where his monitor's glass is, in fractions of the desk plate (DESK_SCREEN in src/lib/studio-scene.ts).
d = np.asarray(Image.open(f'{OUT}desk.webp').convert('RGBA')).astype(int)
dark = (d[..., 3] > 250) & (d[..., :3].sum(-1) < 170) & (d[..., 2] > d[..., 0] + 8)
ys, xs = np.where(dark)
x0, x1, y0, y1 = np.percentile(xs, .5), np.percentile(xs, 99.5), np.percentile(ys, .5), np.percentile(ys, 99.5)
print('DESK_SCREEN', [round(float(v), 4) for v in (x0 / d.shape[1], y0 / d.shape[0], (x1 - x0) / d.shape[1], (y1 - y0) / d.shape[0])])

if os.path.exists(f'{ART}sash.png'):
    sash()
branch()
if os.path.exists(f'{ART}rug-top.png'):
    im = key(Image.open(f'{ART}rug-top.png'))
    save(im.crop(im.getchannel('A').point(lambda v: 255 if v > 40 else 0).getbbox()), 'rug', 1100)
# The floor seen from above: the painting's own planks, unrolled and mirrored so they repeat.
planks = Image.open(f'{ART}wall-empty-morning.png').convert('RGB').crop((40, 668, 1304, 752))
planks = planks.resize((1200, 300), Image.LANCZOS)
tile = Image.new('RGB', (2400, 600))
for i in (0, 1):
    for j in (0, 1):
        c = planks.transpose(Image.FLIP_LEFT_RIGHT) if i else planks
        tile.paste(c.transpose(Image.FLIP_TOP_BOTTOM) if j else c, (i * 1200, j * 300))
save(tile, 'floor')
if os.path.exists(f'{ART}wall-empty-morning.png'):
    w = Image.open(f'{ART}wall-empty-morning.png').convert('RGB')
    w = w.crop((0, 0, w.width, round(w.height * 1546 / 1800)))
    save(extend(w), 'wall-hung', 3763)             # as painted, for the Work page
    save(extend(bare(w)), 'wall', 3763)            # Home: board and frames are things of their own
if os.path.exists(f'{ART}outside-dawn.png'):
    im = key(Image.open(f'{ART}outside-dawn.png'), (255, 0, 255))
    hole = im.getchannel('A').point(lambda v: 255 if v < 90 else 0).getbbox()
    print('WINDOW_BOX', [round(v, 4) for v in (hole[0] / im.width, hole[1] / im.height, (hole[2] - hole[0]) / im.width, (hole[3] - hole[1]) / im.height)])
    im = unpink(im, hole)
    tall = np.asarray(im).astype(np.float32)       # more wall above the window, for tall phone screens
    up = np.flip(calm(tall[2:60], 0, HOUSE_TOP), 0)
    up[..., 3] = 255
    tall = widen(np.concatenate([up, tall], 0))
    save(Image.fromarray(tall.clip(0, 255).astype(np.uint8), 'RGBA'), 'house', 2 * tall.shape[1])


# The Home bookcase (feature 010 US2) is built from this same painting: its back
# board, its plank and the cloth of one of its books, made to repeat.
bk = Image.open(f'{ART}bookcase.png').convert('RGB')


def mirrored(im, both=False):
    w, h = im.size
    out = Image.new('RGB', (w * 2, h * (2 if both else 1)))
    for i in (0, 1):
        for j in range(2 if both else 1):
            c = im.transpose(Image.FLIP_LEFT_RIGHT) if i else im
            out.paste(c.transpose(Image.FLIP_TOP_BOTTOM) if j else c, (i * w, j * h))
    return out


def even(im, keep=.45):
    """Keep the paper grain, calm the large light changes so a repeat never shows."""
    a = np.asarray(im).astype(np.float32)
    low = np.asarray(im.filter(ImageFilter.GaussianBlur(24))).astype(np.float32)
    return Image.fromarray(np.clip(a - low * (1 - keep) + a.mean((0, 1)) * (1 - keep), 0, 255).astype(np.uint8))


back = even(bk.crop((386, 1014, 443, 1088)), .12)
save(mirrored(back.resize((back.width * 3, back.height * 3), Image.LANCZOS), True), 'shelf-back', q=80)
plank = bk.crop((206, 950, 426, 971))
save(mirrored(plank.resize((plank.width * 3, plank.height * 3), Image.LANCZOS)), 'shelf-plank', q=84)
cloth = np.asarray(bk.crop((213, 836, 236, 922)).convert('L').resize((92, 344), Image.LANCZOS)).astype(np.float32)
cloth = np.clip(cloth / np.percentile(cloth, 92), 0, 1) * 255
save(Image.fromarray(cloth.astype(np.uint8)).convert('RGB'), 'book-cloth', q=84)


# The board and the frames as things of their own (feature 012): painted
# stand-ins for the far view, and the cork for the page's own board.
wall = Image.open(f'{ART}wall-empty-morning.png').convert('RGB')
cork_at = [(757, 338, 775, 360), (826, 300, 827, 301)]
rng = np.random.default_rng(7)
cork_rgb = np.median(np.asarray(wall.crop((756, 336, 774, 362))).reshape(-1, 3), axis=0)


def cork(w, h):
    grain = Image.fromarray((rng.random((h // 2, w // 2)) * 255).astype(np.uint8)).resize((w, h), Image.BILINEAR)
    soft = Image.fromarray((rng.random((h // 24 + 1, w // 24 + 1)) * 255).astype(np.uint8)).resize((w, h), Image.BICUBIC)
    n = (np.asarray(grain).astype(np.float32) - 127) * .13 + (np.asarray(soft).astype(np.float32) - 127) * .07
    im = Image.fromarray((cork_rgb[None, None] + n[..., None]).clip(0, 255).astype(np.uint8))
    d = ImageDraw.Draw(im)
    for _ in range(w * h // 5200):
        x, y, r = rng.integers(0, w), rng.integers(0, h), rng.integers(1, 4)
        d.ellipse((x, y, x + r * 2, y + r), fill=tuple(int(c * .74) for c in cork_rgb))
    return im


save(mirrored(cork(360, 300), True), 'cork', q=78)

K = 3
board = Image.new('RGB', (340 * K, 250 * K))
plank_v = plank.resize((250 * K, 14 * K), Image.LANCZOS)
board.paste(cork(340 * K, 250 * K))
NOTES = {'a': (716, 285, 756, 334), 'b': (774, 319, 813, 366), 'c': (729, 344, 756, 377), 'd': (715, 386, 750, 423)}


def note(key, x, y, w):
    im = wall.crop(NOTES[key])
    im = im.resize((round(w * K), round(im.height * w * K / im.width)), Image.LANCZOS)
    m = Image.new('L', im.size, 0)
    ImageDraw.Draw(m).rectangle((6, 6, im.width - 7, im.height - 7), fill=255)
    board.paste(im, (round(x * K), round(y * K)), m.filter(ImageFilter.GaussianBlur(4)))


for key, x, y, w in (('a', 34, 26, 82), ('b', 128, 24, 80), ('a', 222, 26, 82), ('d', 30, 150, 58), ('c', 104, 152, 58), ('d', 180, 150, 58), ('c', 252, 152, 58)):
    note(key, x, y, w)
rail = 13 * K
top = plank.resize((340 * K, rail), Image.LANCZOS)
side = plank.resize((250 * K, rail), Image.LANCZOS).rotate(90, expand=True)
board.paste(side, (0, 0)); board.paste(side, (340 * K - rail, 0)); board.paste(top, (0, 0)); board.paste(top, (0, 250 * K - rail))
save(board, 'board', 1020, q=82)

# The four painted frames, hung in one row and a half on their own plate.
FRAMES = [((846, 250, 926, 352), 8, 0, 92), ((925, 358, 994, 414), 112, 8, 104), ((938, 278, 986, 342), 232, 4, 78), ((846, 367, 912, 451), 118, 122, 84)]
hung = Image.new('RGBA', (330 * K, 270 * K))
for box, x, y, w in FRAMES:
    im = wall.crop(box)
    hung.paste(im.resize((w * K, round(im.height * w * K / im.width)), Image.LANCZOS), (x * K, y * K))
save(hung, 'frames', 990, q=82)

mailbox()
