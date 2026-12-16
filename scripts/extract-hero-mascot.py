"""Extract Adham's two Concept-C hero poses into aligned transparent PNGs.

Uses edge-connected BFS flood fill so interior white regions (his t-shirt
and eyes) remain 100% opaque while exterior warm studio background is removed
with a smooth 1px edge feather.
"""

from collections import deque
from pathlib import Path

import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "concepts" / "concept-c-mascot-pop.png"
OUT_DIR = ROOT / "public" / "studio"

CANVAS_W = 560
CANVAS_H = 660
TARGET_H = 640
BOTTOM_PAD = 8

BG_THRESHOLD = 28.0
FEATHER_THRESHOLD = 46.0


def extract_pose(crop: Image.Image) -> Image.Image:
    rgba = np.array(crop.convert("RGBA"), dtype=np.uint8)
    rgb = rgba[:, :, :3].astype(np.float32)
    h, w, _ = rgba.shape

    # Sample background color from the four corners of the cropped half
    corners = np.array(
        [rgb[0, 0], rgb[0, w - 1], rgb[h - 1, 0], rgb[h - 1, w - 1]],
        dtype=np.float32,
    )
    bg_rgb = np.median(corners, axis=0)
    dist = np.linalg.norm(rgb - bg_rgb, axis=2)

    visited = np.zeros((h, w), dtype=bool)
    is_bg = np.zeros((h, w), dtype=bool)
    q: deque[tuple[int, int]] = deque()

    # Seed BFS from all 4 perimeter edges where color is close to background
    for x in range(w):
        for y in (0, h - 1):
            if dist[y, x] < BG_THRESHOLD and not visited[y, x]:
                visited[y, x] = True
                q.append((y, x))
    for y in range(h):
        for x in (0, w - 1):
            if dist[y, x] < BG_THRESHOLD and not visited[y, x]:
                visited[y, x] = True
                q.append((y, x))

    while q:
        cy, cx = q.popleft()
        is_bg[cy, cx] = True
        for dy, dx in ((-1, 0), (1, 0), (0, -1), (0, 1)):
            ny, nx = cy + dy, cx + dx
            if 0 <= ny < h and 0 <= nx < w and not visited[ny, nx]:
                if dist[ny, nx] < BG_THRESHOLD:
                    visited[ny, nx] = True
                    q.append((ny, nx))

    # Do NOT flood-fill enclosed bright areas globally — his white t-shirt and
    # eye sclera are close in brightness to the off-white studio background.
    # For the right pose (glasses raised), there is a single enclosed backdrop
    # pocket inside the raised right arm (~x: 24% of pose width, y: 27% of pose
    # height). Seed ONLY there if it is actually background-colored and doesn't
    # leak into a pure-white shirt region (white > 246 across all channels).
    seed_y, seed_x = int(h * 0.27), int(w * 0.24)
    if (
        0 <= seed_y < h
        and 0 <= seed_x < w
        and not visited[seed_y, seed_x]
        and dist[seed_y, seed_x] < 16.0
        and float(rgb[seed_y, seed_x].min()) < 245.0
    ):
        pq: deque[tuple[int, int]] = deque([(seed_y, seed_x)])
        visited[seed_y, seed_x] = True
        while pq:
            cy, cx = pq.popleft()
            is_bg[cy, cx] = True
            for dy, dx in ((-1, 0), (1, 0), (0, -1), (0, 1)):
                ny, nx = cy + dy, cx + dx
                if 0 <= ny < h and 0 <= nx < w and not visited[ny, nx]:
                    if dist[ny, nx] < 20.0 and float(rgb[ny, nx].min()) < 246.0:
                        visited[ny, nx] = True
                        pq.append((ny, nx))

    alpha = np.full((h, w), 255, dtype=np.uint8)
    alpha[is_bg] = 0

    # Smooth 1px anti-aliased edge feather for pixels touching flood-filled bg
    up = np.pad(is_bg[:-1, :], ((1, 0), (0, 0)), constant_values=False)
    down = np.pad(is_bg[1:, :], ((0, 1), (0, 0)), constant_values=False)
    left = np.pad(is_bg[:, :-1], ((0, 0), (1, 0)), constant_values=False)
    right = np.pad(is_bg[:, 1:], ((0, 0), (0, 1)), constant_values=False)
    border = (~is_bg) & (up | down | left | right) & (dist < FEATHER_THRESHOLD)

    t = np.clip((dist - BG_THRESHOLD) / max(1.0, FEATHER_THRESHOLD - BG_THRESHOLD), 0.0, 1.0)
    alpha[border] = (t[border] * 255.0).astype(np.uint8)
    rgba[:, :, 3] = alpha

    # Tightly crop to non-transparent pixels
    ys, xs = np.where(alpha > 8)
    if len(ys) == 0 or len(xs) == 0:
        raise RuntimeError("Pose extraction produced an empty image")
    y0, y1 = int(ys.min()), int(ys.max()) + 1
    x0, x1 = int(xs.min()), int(xs.max()) + 1
    tight = Image.fromarray(rgba[y0:y1, x0:x1], mode="RGBA")

    # Scale both poses to identical height and anchor to the same bottom baseline
    scale = TARGET_H / tight.height
    new_w = max(1, int(round(tight.width * scale)))
    new_h = TARGET_H
    if new_w > CANVAS_W - 16:
        fit_scale = (CANVAS_W - 16) / tight.width
        new_w = CANVAS_W - 16
        new_h = max(1, int(round(tight.height * fit_scale)))

    resized = tight.resize((new_w, new_h), Image.Resampling.LANCZOS)
    canvas = Image.new("RGBA", (CANVAS_W, CANVAS_H), (0, 0, 0, 0))
    paste_x = (CANVAS_W - new_w) // 2
    paste_y = CANVAS_H - BOTTOM_PAD - new_h
    canvas.paste(resized, (paste_x, paste_y), resized)
    return canvas


def main() -> None:
    if not SRC.exists():
        raise FileNotFoundError(f"Missing concept sheet: {SRC}")
    sheet = Image.open(SRC)
    w, h = sheet.size
    mid = w // 2

    wave = extract_pose(sheet.crop((0, 0, mid, h)))
    shades = extract_pose(sheet.crop((mid, 0, w, h)))

    OUT_DIR.mkdir(parents=True, exist_ok=True)
    wave_path = OUT_DIR / "adham-hero-wave.png"
    shades_path = OUT_DIR / "adham-hero-shades.png"
    wave.save(wave_path, format="PNG", optimize=True)
    shades.save(shades_path, format="PNG", optimize=True)
    print(f"Saved {wave_path} ({wave.size}) and {shades_path} ({shades.size})")


if __name__ == "__main__":
    main()
