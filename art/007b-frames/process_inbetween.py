"""Cut the painted in-betweens that soften the companion's moves (feature 010, T013).

Same matting and scale rules as `process_actions.py`; the skin is then matched
to `idle.webp` so a new frame never flickers against its neighbours.

    python art/007b-frames/process_inbetween.py            # every frame that is painted
    python art/007b-frames/process_inbetween.py waveUp1    # one frame

Writes `public/studio/mascot/<id>.webp` and the check sheet
`art/007b-frames/out/inbetween-sheet.png` (each new frame between its neighbours).
"""

from __future__ import annotations

import sys

import numpy as np
from PIL import Image

import process_actions as actions
from match_skin_tone import CLAMPS, analyze, harmonize, load, measure_skin

actions.SOURCES_DIR = actions.HERE / 'sources' / 'inbetween'

# id -> (figure height, bottom row, sideways nudge onto its neighbours' feet,
#        frame before, frame after)
FRAMES: dict[str, tuple[int, int, int, str, str]] = {
    'waveUp1': (284, 308, -11, 'idle', 'wave02'),
    'waveUp2': (284, 308, -14, 'idle', 'wave02'),
    'sitCard00': (274, 308, 2, 'idle', 'sitCard01'),
    'sitCard02b': (246, 310, 0, 'sitCard02', 'sitCard03'),
    'sitFloor00': (262, 308, 5, 'idle', 'sitFloor01'),
    'sitFloor01b': (196, 308, 0, 'sitFloor01', 'sitFloor02'),
    'sitFloor02b': (185, 308, 0, 'sitFloor02', 'sitFloor03'),
    'jump00': (252, 308, 0, 'idle', 'jump01'),
    'jump05b': (279, 308, 0, 'jump05', 'idle'),
}


cut_pockets = actions.remove_interior_pockets


def cut_leg_gaps(rgb, bg, paper):
    """Paper closed in between dark trouser legs, which the shirt-safe rule keeps."""
    bg, removed = cut_pockets(rgb, bg, paper)
    ys = np.where((~bg).any(axis=1))[0]
    below = np.zeros_like(bg)
    below[int(ys.min() + 0.6 * (ys.max() - ys.min())):] = True
    gap = (~bg) & below & (actions.paper_distance(rgb, paper) <= 26.0)
    # Only real gaps: a lit crease or a shoe sole is far smaller than this.
    return bg | actions.remove_small_islands(gap, min_area=250), removed


actions.remove_interior_pockets = cut_leg_gaps


def match_skin(img: Image.Image) -> Image.Image:
    ref, _ = measure_skin(analyze(np.array(load('idle'))), 0.06, 0.30)
    arr = np.array(img)
    found = analyze(arr)
    mean, _ = measure_skin(found, 0.05, 0.34)
    if not mean['skinPx']:
        return img
    delta = tuple(
        float(np.clip(ref[k] - mean[k], -c, c)) for k, c in zip(('L', 'a', 'b'), CLAMPS)
    )
    return Image.fromarray(harmonize(arr, found, delta), 'RGBA')


def main() -> None:
    wanted = sys.argv[1:] or [f for f in FRAMES if (actions.SOURCES_DIR / f'{f}.jpg').exists()]
    rows = []
    for fid in wanted:
        height, bottom, dx, before, after = FRAMES[fid]
        img, meta = actions.process_frame(fid, height, bottom)
        img = match_skin(Image.fromarray(np.roll(np.array(img), dx, axis=1), 'RGBA'))
        out = actions.MASCOT_DIR / f'{fid}.webp'
        img.save(out, 'WEBP', lossless=False, quality=88, method=6)
        m = actions.measure(np.array(img))
        size = out.stat().st_size
        print(f'{fid:12s} {size:5d}B h={m["height"]} y={m["headTopY"]}..{m["bottomY"]} '
              f'x={m["leftX"]}..{m["rightX"]} head={m["topBandW"]} holes={m["interiorHolesCount"]} scale={meta["scale"]}')
        assert not m['edgeClipped'] and 1_000 < size < 18_000, fid
        rows.append([(before, load(before)), (fid, img), (after, load(after))])
    actions.OUT_DIR.mkdir(exist_ok=True)
    actions.build_contact_sheet(rows, actions.OUT_DIR / 'inbetween-sheet.png')


if __name__ == '__main__':
    main()
