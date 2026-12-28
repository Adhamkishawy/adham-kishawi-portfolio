"""Where his head is in every painted frame (Pillow + NumPy only).

  python scripts/measure-companion-heads.py

Writes src/lib/companion-heads.json: frame name -> [middle, top] of his hair in
the 240x320 picture. The canvas slides from one frame's head to the next one's
(src/lib/companion-ease.ts). Run it again after adding or changing a frame.
"""

import json
from pathlib import Path

import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
ART = ROOT / 'public' / 'studio' / 'mascot'


def head(path: Path) -> list[int]:
    pixels = np.array(Image.open(path).convert('RGBA').resize((240, 320)))
    dark = (pixels[:, :, 3] > 128) & (pixels[:, :, :3].max(axis=2) < 72)
    # The first rows with a head's width of hair: a raised hand or a snowflake is not it.
    wide = np.where(dark.sum(axis=1) >= 14)[0]
    top = int(wide[0])
    xs = np.where(dark[top : top + 22].any(axis=0))[0]
    return [int(np.median(np.where(dark[top : top + 22])[1])) if len(xs) else 120, top]


names = {}
for path in sorted([*ART.glob('*.webp'), *(ART / 'acts').glob('*.webp')]):
    if path.stem == 'planeAway':
        continue
    if path.stem in names:
        raise SystemExit(f'two frames are called {path.stem}')
    names[path.stem] = head(path)

lines = ',\n'.join(f'  "{name}": [{x}, {y}]' for name, (x, y) in names.items())
(ROOT / 'src' / 'lib' / 'companion-heads.json').write_text('{\n' + lines + '\n}\n', encoding='utf8')
print(len(names), 'frames')
