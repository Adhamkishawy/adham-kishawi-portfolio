"""Cut the painted act sheets into the companion's frames (Pillow + NumPy only).

  python art/014-companion-life/process_acts.py [sheet ...]

Each sheet in `acts/` holds four figures at one body scale, so the whole sheet
is scaled by its plain figure (`ref`), never one figure at a time: a raised arm
must not make him smaller. Matting comes from the 007b pipeline.

Output: public/studio/mascot/acts/<frame>.webp (240x320) and a look-over sheet
in the folder given by ACTS_PREVIEW.
"""

from __future__ import annotations

import os
import sys
from pathlib import Path

import numpy as np
from PIL import Image

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
sys.path.insert(0, str(ROOT / 'art' / '007b-frames'))
from process_actions import remove_interior_pockets  # noqa: E402
from process_walk import (  # noqa: E402
    border_flood_bg,
    decontaminate_and_feather,
    remove_small_islands,
    sample_paper_color,
)

OUT = ROOT / 'public' / 'studio' / 'mascot' / 'acts'
W, H = 240, 320
FEET = 308
# stance -> (height of the plain figure, its bottom row, what is centred on x=120)
STANCES = {'stand': (284, FEET, 'feet'), 'edge': (256, 312, 'body'), 'floor': (184, FEET, 'body')}

# sheet -> (stance, frames left to right, index of the figure that sets the scale)
SHEETS: dict[str, tuple[str, tuple[str, ...], int]] = {
    'acts-01': ('stand', ('phone', 'call', 'note', 'sketch'), 0),
    'acts-02': ('stand', ('level', 'reach', 'carry', 'look'), 2),
    'acts-03': ('stand', ('water', 'tea', 'teaB', 'music'), 1),
    'acts-04': ('stand', ('present', 'pointUp', 'pointDown', 'think'), 0),
    'acts-05': ('stand', ('idea', 'thanks', 'thumb', 'shake'), 2),
    'acts-06': ('stand', ('watch', 'sleeves', 'cold', 'snow'), 0),
    'acts-07': ('stand', ('photo', 'letter', 'planeThrow', 'planeFold'), 1),
    'acts-08': ('stand', ('paint', 'sweep', 'sweepB', 'lace'), 0),
    'acts-09': ('edge', ('edgePhone', 'edgeSketch', 'edgeMusic', 'edgeSky'), 0),
    'acts-10': ('edge', ('edgeLegs', 'edgeLegsB', 'edgeTea', 'edgeWatch'), 2),
    'acts-11': ('floor', ('groundSketch', 'groundNap', 'groundCards', 'groundHouse'), 0),
    'acts-12': ('stand', ('noteB', 'sketchB', 'edgeSketchB', 'callB'), 0),
    # specs/014-companion-guide: he answers, and he uses what stands around him.
    'guide-01': ('stand', ('listen', 'talk', 'talkB', 'come'), 1),
    'guide-02': ('stand', ('globe', 'cord', 'wipe', 'pin'), 0),
    # Half-way into a pose and out of it, so that no arm jumps.
    'half-01': ('stand', ('phoneH', 'callH', 'noteH', 'sketchH'), 0),
    'half-02': ('stand', ('levelH', 'reachH', 'lookH', 'waterH'), 2),
    'half-03': ('stand', ('teaH', 'musicH', 'teaUp', 'thinkH'), 0),
    'half-04': ('stand', ('presentH', 'pointUpH', 'pointDownH', 'ideaH'), 0),
    'half-05': ('stand', ('thanksH', 'thumbH', 'shakeH', 'watchH'), 0),
}


# Painted with the other hand than the pose it leads to.
MIRRORED = {'shakeH'}

# A second beat keeps the head of the first where it was: only his legs move.
HEAD_OF = {'edgeLegsB': 'edgeLegs', 'edgeSketchB': 'edgeSketch'}


# The plane he throws is painted beside his hand: it is taken out of the frame and flies on its own.
PLANE_OF = 'planeThrow'


def pieces(solid: np.ndarray) -> list[np.ndarray]:
    """Connected parts of a figure, the biggest first."""
    left = solid.copy()
    out = []
    while left.any():
        part = np.zeros_like(left)
        part[tuple(np.argwhere(left)[0])] = True
        size = 0
        while part.sum() != size:
            size = part.sum()
            grown = part.copy()
            for _ in range(24):
                wide = grown.copy()
                wide[1:] |= grown[:-1]
                wide[:-1] |= grown[1:]
                wide[:, 1:] |= grown[:, :-1]
                wide[:, :-1] |= grown[:, 1:]
                grown = wide & left
            part = grown
        out.append(part)
        left &= ~part
    return sorted(out, key=lambda m: -int(m.sum()))


def take_plane(small: Image.Image) -> tuple[Image.Image, Image.Image, tuple[int, int]]:
    """The thrower without his plane, the plane by itself, and the plane's middle in the figure."""
    a = np.array(small)
    parts = pieces(a[:, :, 3] > 60)
    if len(parts) < 2:
        raise SystemExit(f'{PLANE_OF}: the plane touches his hand, cut it apart in the sheet first')
    ys, xs = np.where(parts[1])
    box = (max(0, xs.min() - 2), max(0, ys.min() - 2), xs.max() + 3, ys.max() + 3)
    alone = np.array(small)
    alone[parts[0], 3] = 0
    for _ in range(2):  # the soft edge of his fingertips goes with them
        hand = parts[0].copy()
        hand[1:] |= parts[0][:-1]
        hand[:-1] |= parts[0][1:]
        hand[:, 1:] |= parts[0][:, :-1]
        hand[:, :-1] |= parts[0][:, 1:]
        parts[0] = hand & ~parts[1]
        alone[parts[0], 3] = 0
    plane = Image.fromarray(alone, 'RGBA').crop(box)
    a[box[1]:box[3], box[0]:box[2], 3][~parts[0][box[1]:box[3], box[0]:box[2]]] = 0
    return Image.fromarray(a, 'RGBA'), plane, ((box[0] + box[2]) // 2, (box[1] + box[3]) // 2)


def figures(fg: np.ndarray) -> list[tuple[int, int, np.ndarray]]:
    """Column range and own pixels of the four figures, left to right."""
    runs = columns(fg)
    if len(runs) == 4:
        return [(a, b, fg[:, a:b + 1]) for a, b in runs]
    # A hand reaches over the next one's elbow: tell them apart by what is connected.
    parts = pieces(fg)
    bodies = sorted(parts[:4], key=lambda m: np.where(m.any(axis=0))[0].mean())
    if bodies[0].sum() < parts[0].sum() * 0.4 or len(parts) < 4:
        raise SystemExit(f'found {len(runs)} figures, not 4: two of them touch')
    middles = [np.where(m.any(axis=0))[0].mean() for m in bodies]
    for bit in parts[4:]:
        bodies[int(np.argmin(np.abs(np.array(middles) - np.where(bit.any(axis=0))[0].mean())))] |= bit
    out = []
    for m in bodies:
        xs = np.where(m.any(axis=0))[0]
        out.append((int(xs.min()), int(xs.max()), m[:, xs.min():xs.max() + 1]))
    return out


def head(im: Image.Image) -> tuple[int, int]:
    """Middle and top of his hair."""
    solid = np.array(im)[:, :, 3] > 128
    top = int(np.where(solid.any(axis=1))[0][0])
    xs = np.where(solid[top + 6:top + 30].any(axis=0))[0]
    return int(xs.min() + xs.max()) // 2, top


def columns(fg: np.ndarray) -> list[tuple[int, int]]:
    """Runs of columns with ink, joined across the smallest gaps until four are left."""
    on = fg.sum(axis=0) > 0
    runs: list[list[int]] = []
    for x, v in enumerate(on):
        if v and runs and runs[-1][1] == x - 1:
            runs[-1][1] = x
        elif v:
            runs.append([x, x])
    while len(runs) > 4:
        gaps = [runs[i + 1][0] - runs[i][1] for i in range(len(runs) - 1)]
        i = int(np.argmin(gaps))
        runs[i][1] = runs[i + 1][1]
        del runs[i + 1]
    return [(a, b) for a, b in runs]


def cut(name: str) -> dict[str, Image.Image]:
    stance, frames, ref = SHEETS[name]
    rgb = np.array(Image.open(HERE / 'acts' / f'{name}.jpg').convert('RGB'))
    paper = sample_paper_color(rgb)
    bg = border_flood_bg(rgb, paper, tol=26.0)
    bg, _ = remove_interior_pockets(rgb, bg, paper)
    fg = remove_small_islands(~bg, min_area=60)
    rgba = decontaminate_and_feather(rgb, fg, paper)

    crops = []
    for a, b, own in figures(fg):
        part = rgba[:, a:b + 1].copy()
        # Soft edge included: two pixels around what is his.
        near = own.copy()
        for _ in range(2):
            wide = near.copy()
            wide[1:] |= near[:-1]
            wide[:-1] |= near[1:]
            wide[:, 1:] |= near[:, :-1]
            wide[:, :-1] |= near[:, 1:]
            near = wide
        part[:, :, 3][~near] = 0
        ys = np.where((part[:, :, 3] > 100).any(axis=1))[0]
        crops.append(part[ys.min():ys.max() + 1])
    height, bottom, centre = STANCES[stance]
    scale = height / crops[ref].shape[0]
    out = {}
    for frame, crop in zip(frames, crops):
        if frame in MIRRORED:
            crop = crop[:, ::-1]
        own_bottom, own_centre, own_scale = bottom, centre, scale
        if stance == 'stand' and frame.startswith('edge'):
            own_scale, own_bottom, own_centre = STANCES['edge'][0] / crop.shape[0], STANCES['edge'][1], 'body'
        w, h = round(crop.shape[1] * own_scale), round(crop.shape[0] * own_scale)
        small = Image.fromarray(crop, 'RGBA').resize((w, h), Image.Resampling.LANCZOS)
        plane_at = None
        if frame == PLANE_OF:
            small, out['planeAway'], plane_at = take_plane(small)
        solid = np.array(small)[:, :, 3] > 128
        band = solid[int(h * 0.92):] if own_centre == 'feet' else solid[int(h * 0.05):int(h * 0.42)]
        xs = np.where(band.any(axis=0))[0]
        x = round(W / 2 - (xs.min() + xs.max()) / 2)
        x = max(2, min(x, W - 2 - w)) if w <= W - 4 else (W - w) // 2
        y = own_bottom - h + 1
        if frame in HEAD_OF:
            first = out.get(HEAD_OF[frame]) or Image.open(OUT / f'{HEAD_OF[frame]}.webp').convert('RGBA')
            (hx, hy), (fx, fy) = head(small), head(first)
            x, y = x + (fx - (hx + x)), fy - hy
        canvas = Image.new('RGBA', (W, H), (0, 0, 0, 0))
        canvas.paste(small, (x, y), small)
        out[frame] = canvas
        if plane_at:
            print(f'  the plane leaves {x + plane_at[0] - W // 2} ahead, {own_bottom - (own_bottom - h + 1 + plane_at[1])} up')
        clipped = w > W or own_bottom - h + 1 < 0
        print(f'  {frame:12s} {w}x{h} at x={x}{"  CLIPPED" if clipped else ""}')
    return out


def main() -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    names = sys.argv[1:] or [n for n in SHEETS if (HERE / 'acts' / f'{n}.jpg').exists()]
    made: dict[str, Image.Image] = {}
    for name in names:
        print(name)
        made |= cut(name)
    for frame, im in made.items():
        im.save(OUT / f'{frame}.webp', 'WEBP', quality=88, method=6)
    preview = os.environ.get('ACTS_PREVIEW')
    if preview:
        refs = ['idle', 'sitCoffee', 'sitFloorCoffee']
        tiles = [Image.open(ROOT / 'public/studio/mascot' / f'{r}.webp').convert('RGBA') for r in refs] + list(made.values())
        cols = 8
        sheet = Image.new('RGB', (cols * W, -(-len(tiles) // cols) * H))
        for i, tile in enumerate(tiles):
            spot = Image.new('RGB', (W, H), (247, 243, 234) if (i + i // cols) % 2 == 0 else (40, 44, 58))
            spot.paste(tile, (0, 0), tile)
            for x in range(0, W, 4):
                spot.putpixel((x, FEET), (220, 65, 65))
            sheet.paste(spot, (i % cols * W, i // cols * H))
        sheet.save(preview, quality=90)


if __name__ == '__main__':
    main()
