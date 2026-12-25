"""Seamless painted floor and skirting for the foot of every page.

Cut from the clear stretch of the studio painting between the bookcase and the
door, then mirrored once so the tile repeats without a seam.

Source: public/studio/day/wide-{morning,night}.webp
Output: public/studio/floor/{floor,wall}-{day,night}.webp

Run from the repo root: python scripts/generate-floor-tiles.py  (needs Pillow)
"""

from pathlib import Path

from PIL import Image, ImageOps

STUDIO = Path(__file__).resolve().parent.parent / "public" / "studio"
OUT = STUDIO / "floor"
OUT.mkdir(exist_ok=True)

LEFT, RIGHT = 0.542, 0.752
FLOOR_LINE = 0.8600
WALL_TOP = 0.785

for plate, name in (("morning", "day"), ("night", "night")):
    art = Image.open(STUDIO / "day" / f"wide-{plate}.webp").convert("RGB")
    w, h = art.size
    for part, top, bottom in (("wall", WALL_TOP, FLOOR_LINE), ("floor", FLOOR_LINE, 1.0)):
        cut = art.crop((round(w * LEFT), round(h * top), round(w * RIGHT), round(h * bottom)))
        tile = Image.new("RGB", (cut.width * 2, cut.height))
        tile.paste(cut, (0, 0))
        tile.paste(ImageOps.mirror(cut), (cut.width, 0))
        target = OUT / f"{part}-{name}.webp"
        tile.save(target, quality=80, method=6)
        print(target.name, tile.size, target.stat().st_size)
