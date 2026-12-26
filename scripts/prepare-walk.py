"""His walk at full size (specs/012 T023), from the painted sheets of the small companion's walk.
Writes public/studio/scene/walk.webp and walk-shadow.webp: eight frames side by side in cells of the same
shape. In a cell his standing height and his soles are where the painted poses have them, so the walk and a
pose can take each other's place. Safe to run again: python scripts/prepare-walk.py"""
import importlib.util
import sys
from pathlib import Path

import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]


def load(path):
    spec = importlib.util.spec_from_file_location(Path(path).stem.replace('-', '_'), ROOT / path)
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


walk = load('art/007b-frames/process_walk.py')
figures = load('scripts/prepare-figures.py')

BODY = 660                      # the height of a pose picture at this size
CELL = (440, 693)               # 1.05 of it: he rises a little on every step (globals.css, `.walker-walk`)
SOLE = .0468                    # as the `frames` pose
SHADOW = (160, 252)
SOLES = CELL[1] - round(BODY * SOLE)


def standing(path):
    a = np.asarray(Image.open(ROOT / path).getchannel('A')) > 128
    top = np.where(a.any(1))[0][0]
    return (a.shape[0] * (1 - SOLE) - top) / a.shape[0]


def shade(cell):
    """Soft towards the head, sharp at the soles (as figures.cast), on the cell's own box."""
    alpha = np.asarray(cell.getchannel('A')).astype(np.float32)
    soles = SOLES
    alpha = np.vstack([alpha[:soles], np.repeat(alpha[soles - 1:soles], cell.height - soles, 0)])
    at = np.clip(np.linspace(1, 0, soles), 0, 1)[:, None] * 3
    soft = [figures.blur(alpha, r)[:soles] for r in (2, 5, 10, 17)]
    out = np.zeros(alpha.shape, np.float32)
    out[:soles] = sum(s * np.clip(1 - np.abs(at - i), 0, 1) for i, s in enumerate(soft))
    return Image.fromarray(out.clip(0, 255).astype(np.uint8)).resize(SHADOW, Image.LANCZOS)


def main():
    sheets = [walk.extract_sheet_frames(walk.SHEETS_DIR / f'walk-sheet-{s}.png') for s in 'ab']
    tall = standing('public/studio/poses/frames.webp') * BODY
    strip = Image.new('RGBA', (CELL[0] * 8, CELL[1]))
    shadow = Image.new('L', (SHADOW[0] * 8, SHADOW[1]))
    for s, frames in enumerate(sheets):
        scale = tall / frames[2]['raw_h']           # upright on one leg: his standing height
        for i, f in enumerate(frames):
            im = Image.fromarray(f['rgba'], 'RGBA')
            im = im.resize((round(im.width * scale), round(im.height * scale)), Image.LANCZOS)
            cell = Image.new('RGBA', CELL)
            x = round(CELL[0] / 2 - f['head_cx'] * scale)
            y = SOLES - im.height
            if x < 0 or x + im.width > CELL[0] or y < 0:
                sys.exit(f'frame {s * 4 + i + 1} leaves its cell: x {x}, right {x + im.width}, y {y}')
            cell.paste(im, (x, y))
            n = s * 4 + i
            strip.paste(cell, (n * CELL[0], 0))
            shadow.paste(shade(cell), (n * SHADOW[0], 0))
    out = ROOT / 'public/studio/scene'
    strip.save(out / 'walk.webp', quality=80, alpha_quality=85, method=6)
    flat = Image.new('RGBA', shadow.size, (*figures.INK, 0))
    flat.putalpha(shadow)
    flat.save(out / 'walk-shadow.webp', quality=50, alpha_quality=75, method=6)
    for name in ('walk', 'walk-shadow'):
        print(name, (out / f'{name}.webp').stat().st_size // 1024, 'KB')


if __name__ == '__main__':
    main()
