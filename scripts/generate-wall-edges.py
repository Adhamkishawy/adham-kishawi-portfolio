"""Stretchable wall strips for both ends of the painted studio.

The split framing (src/lib/studio-day.ts, SPLIT_FRAMING) lets the camera look a
little past the painting. There the wall and floor simply run on: each strip is
the mean of the plate's own outermost columns, one pixel row per painted row.

Source: public/studio/day/wide-{plate}.webp
Output: public/studio/day/edge-{plate}.webp (right), edge-{plate}-left.webp

Run from the repo root: python scripts/generate-wall-edges.py  (needs Pillow)
"""

from pathlib import Path

from PIL import Image, ImageFilter

DAY = Path(__file__).resolve().parent.parent / "public" / "studio" / "day"
PLATES = ("morning", "noon", "golden", "dusk", "night")
HEIGHT = 900
# Between the ceiling moulding and the skirting there is only plaster: smooth
# it, so brush marks do not turn into long horizontal bands.
PLASTER = (0.07, 0.80)
# The coat rail runs off the right end of the painting: its rows are wall again.
RAIL = (0.355, 0.525)


def strip(plate: Image.Image, left: int, right: int, rail: bool) -> Image.Image:
    column = plate.crop((left, 0, right, plate.height)).resize((1, plate.height), Image.BOX)
    out = column.resize((8, HEIGHT), Image.LANCZOS)
    if rail:
        above, below = (round(HEIGHT * f) for f in RAIL)
        clean = Image.new("RGB", (1, 2))
        clean.putpixel((0, 0), out.crop((0, above - 40, 8, above)).resize((1, 1), Image.BOX).getpixel((0, 0)))
        clean.putpixel((0, 1), out.crop((0, below, 8, below + 40)).resize((1, 1), Image.BOX).getpixel((0, 0)))
        for y in range(above, below):
            t = (y - above) / (below - above)
            a, b = clean.getpixel((0, 0)), clean.getpixel((0, 1))
            out.paste(tuple(round(a[i] * (1 - t) + b[i] * t) for i in range(3)), (0, y, 8, y + 1))
    top, bottom = (round(HEIGHT * f) for f in PLASTER)
    wall = out.crop((0, top, 8, bottom)).resize((60, bottom - top))
    wall = wall.filter(ImageFilter.GaussianBlur(26)).crop((26, 0, 34, bottom - top))
    out.paste(wall, (0, top))
    return out


for name in PLATES:
    plate = Image.open(DAY / f"wide-{name}.webp").convert("RGB")
    for suffix, box in (("", (plate.width - 14, plate.width - 2)), ("-left", (16, 44))):
        target = DAY / f"edge-{name}{suffix}.webp"
        strip(plate, *box, rail=not suffix).save(target, quality=90, method=6)
        print(target.name, target.stat().st_size)
