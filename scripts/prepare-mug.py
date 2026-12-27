"""The mug from his painted desk, cut out for the footer: public/studio/near/mug.webp

    python scripts/prepare-mug.py

Everything outside the mug's ink line is filled from the edge of the crop; the
thin lines of the table that are left over are then worn away.
"""
from pathlib import Path

import numpy as np
from PIL import Image, ImageChops, ImageFilter

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / 'art/005-spike/station-monitor-closeup.png'
OUT = ROOT / 'public/studio/near/mug.webp'
BOX = (976, 522, 1122, 656)
HANDLE = ((112, 54), (112, 70))  # the wall and the table seen through the handle
INK = 112


def main() -> None:
    crop = Image.open(SRC).convert('RGB').crop(BOX)
    big = crop.resize((crop.width * 3, crop.height * 3), Image.Resampling.LANCZOS)
    walk = np.array(big.convert('L')) > INK
    out = np.zeros_like(walk)
    out[0], out[-1], out[:, 0], out[:, -1] = walk[0], walk[-1], walk[:, 0], walk[:, -1]
    for x, y in HANDLE:
        out[y * 3, x * 3] = True
    while True:
        wide = out.copy()
        wide[1:] |= out[:-1]
        wide[:-1] |= out[1:]
        wide[:, 1:] |= out[:, :-1]
        wide[:, :-1] |= out[:, 1:]
        wide &= walk
        if (wide == out).all():
            break
        out = wide
    solid = Image.fromarray(np.where(out, 0, 255).astype('uint8'))
    opened = solid.filter(ImageFilter.MinFilter(15)).filter(ImageFilter.MaxFilter(17))
    alpha = ImageChops.darker(solid, opened).filter(ImageFilter.GaussianBlur(1.4))
    big.putalpha(alpha)
    mug = big.crop(alpha.point(lambda v: 255 if v > 90 else 0).getbbox())
    mug.thumbnail((112, 112), Image.Resampling.LANCZOS)
    mug.save(OUT, 'WEBP', quality=90, method=6)
    print(mug.size, OUT.stat().st_size)


if __name__ == '__main__':
    main()
