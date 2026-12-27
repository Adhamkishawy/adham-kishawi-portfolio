"""The torn edge of his painted letter as one long strip (globals.css `.page-vista::after`).

  python scripts/prepare-torn-edge.py

Reads the outline of public/studio/near/letter.webp: its top, both sides and
the straight part of its bottom, laid end to end and then back again, so the
strip repeats without a seam. Only alpha: the page gives it its own colour.
"""

from pathlib import Path

import numpy as np
from PIL import Image

NEAR = Path(__file__).resolve().parents[1] / 'public' / 'studio' / 'near'
H = 40
DEEP = 2.1  # the tear is a little rougher at the width of a window


def outline(solid: np.ndarray) -> np.ndarray:
    """How far the paper starts from its own bounding edge, per column."""
    depth = solid.argmax(axis=0).astype(float)
    depth = depth[30:-30]
    # Without the slow lean of the sheet, only the tear is left.
    slow = np.convolve(np.pad(depth, 60, 'edge'), np.ones(121) / 121, 'valid')
    return depth - slow


def main() -> None:
    solid = np.array(Image.open(NEAR / 'letter.webp').convert('RGBA'))[:, :, 3] > 128
    sides = [solid, np.rot90(solid), np.rot90(solid, -1), solid[::-1, :430]]
    line: list[float] = []
    for side in sides:
        part = outline(side)
        if line:  # meet without a step
            n = 24
            blend = np.linspace(0, 1, n)
            line[-n:] = list(np.array(line[-n:]) * (1 - blend) + part[:n] * blend)
            part = part[n:]
        line += list(part)
    edge = np.array(line + line[::-1]) * DEEP
    edge = np.convolve(np.pad(edge, 3, 'wrap'), [0.05, 0.12, 0.2, 0.26, 0.2, 0.12, 0.05], 'valid')
    edge = np.clip(edge + H * 0.45, 1, H - 3)
    y = np.arange(H)[:, None]
    alpha = np.clip(y - edge[None, :] + 0.5, 0, 1)
    rgba = np.zeros((H, edge.size, 4), np.uint8)
    rgba[:, :, 3] = (alpha * 255).astype(np.uint8)
    Image.fromarray(rgba, 'RGBA').save(NEAR / 'torn-edge.webp', lossless=True, method=6)
    print(edge.size, 'x', H, 'depth', edge.min().round(1), edge.max().round(1), (NEAR / 'torn-edge.webp').stat().st_size, 'bytes')


if __name__ == '__main__':
    main()
