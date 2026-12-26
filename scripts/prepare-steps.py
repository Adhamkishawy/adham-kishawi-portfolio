"""The pencil drawings pinned to the "how we'll work" notes (feature 010, T016).

White paper becomes transparent and the graphite keeps its own strength, so a
drawing sits on a note of any colour, by day and by night.

    python scripts/prepare-steps.py   ->  public/studio/scene/step-<n>.webp
"""
from pathlib import Path

import numpy as np
from PIL import Image, ImageFilter

ROOT = Path(__file__).resolve().parents[1]
ART = ROOT / 'art' / '010-into-the-painting'
OUT = ROOT / 'public' / 'studio' / 'scene'
# One crop for all of them: the drawings share one scale and one line weight.
BOX = (96, 104, 1056, 776)
WIDTH = 480
INK = (43, 37, 34)

for n in range(1, 5):
    source = ART / f'step-{n}.png'
    if not source.exists():
        print(f'step-{n}: not painted yet')
        continue
    grey = Image.open(source).convert('L')
    dark = np.asarray(grey) < 200
    ys, xs = np.where(dark)
    box = (int(xs.min()), int(ys.min()), int(xs.max()), int(ys.max()))
    assert box[0] >= BOX[0] and box[1] >= BOX[1] and box[2] <= BOX[2] and box[3] <= BOX[3], (n, box)
    # Lines are thickened a little before shrinking, or they go faint on a note.
    grey = grey.crop(BOX).filter(ImageFilter.MinFilter(3))
    grey = grey.resize((WIDTH, round(WIDTH * grey.height / grey.width)), Image.LANCZOS)
    ink = ((246 - np.asarray(grey, np.float32)) / 200).clip(0, 1) ** 0.85
    out = np.zeros((*ink.shape, 4), np.uint8)
    out[..., :3] = INK
    out[..., 3] = (ink * 255).round()
    path = OUT / f'step-{n}.webp'
    Image.fromarray(out, 'RGBA').save(path, 'WEBP', quality=80, alpha_quality=80, method=6)
    print(f'step-{n}: {box} {out.shape[1]}x{out.shape[0]} {path.stat().st_size} B')
