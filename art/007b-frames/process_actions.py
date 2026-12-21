"""Cut, normalize, and QA the 25 hand-painted 007b action frames (Pillow + NumPy only).

Matting & halo-decontamination helpers are imported from the proven process_walk.py
pipeline (sample_paper_color / border_flood_bg / remove_small_islands /
decontaminate_and_feather) — do NOT fork that logic here.

Inputs:
  - art/007b-frames/sources/actions/*.jpg  (25 hand-painted frames:
    sitCard01..03, sitFloor01..03, jump01..05, fall01..08 + 6 in-betweens
    fall01b, fall02b, fall03b, fall04b, fall06b, fall07b)
  - public/studio/mascot/*.webp            (reference sprites for the contact sheet)

Outputs:
  - art/007b-frames/out/<id>.webp (240x320 RGBA WebP, lossless=False quality=88 method=6)
  - art/007b-frames/out/actions_qa_report.json
  - art/007b-frames/out/actions-contact-sheet.png (light + dark QA sheet, 4 tiers)
"""

from __future__ import annotations

import json
import sys
from collections import deque
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw

from process_walk import (
    border_flood_bg,
    decontaminate_and_feather,
    load_font,
    paper_distance,
    remove_small_islands,
    sample_paper_color,
)

HERE = Path(__file__).resolve().parent
SOURCES_DIR = HERE / 'sources' / 'actions'
OUT_DIR = HERE / 'out'
MASCOT_DIR = HERE.resolve().parents[1] / 'public' / 'studio' / 'mascot'

CANVAS_W, CANVAS_H = 240, 320
CENTER_X = 120
BASELINE_Y = 308
MIN_X, MAX_X = 6, 233  # inclusive canvas clamp for the figure
MIN_Y, MAX_Y = 4, 314
MAX_FIG_W = 226  # scale clamp so the widest crop still fits MIN_X..MAX_X

# id -> (target_h, bottom_y); heights matched against public/studio/mascot refs
FRAMES: list[tuple[str, int, int]] = [
    ('sitCard01', 258, 308),
    ('sitCard02', 244, 308),
    ('sitCard03', 254, 312),  # matches sitLaptop.webp y=55..314
    ('sitFloor01', 206, 308),  # matches crouchDown.webp h=199
    ('sitFloor02', 186, 308),
    ('sitFloor03', 184, 308),  # matches sitFloorLaptopA.webp h=181
    ('jump01', 208, 308),
    ('jump02', 278, 308),
    ('jump03', 204, 266),  # airborne apex tuck
    ('jump04', 248, 284),  # matches jumpFall.webp y=36..282
    ('jump05', 246, 308),
    ('fall01', 186, 308),   # matches fallOnFloor.webp h=183
    ('fall01b', 188, 308),  # rolling up recovery beat
    ('fall02', 190, 308),
    ('fall02b', 198, 308),  # folding legs sideways toward kneel
    ('fall03', 202, 308),   # matches getUpPush.webp h=195
    ('fall03b', 224, 308),  # mid-push lunge, back knee lifted
    ('fall04', 244, 308),
    ('fall04b', 260, 308),  # rising nearly upright
    ('fall05', 274, 308),
    ('fall06', 283, 308),   # matches dustOff.webp h=283
    ('fall06b', 283, 308),  # brush sleeve beat B
    ('fall07', 264, 308),
    ('fall07b', 264, 308),  # brush trousers beat B
    ('fall08', 283, 308),   # matches angry.webp / idle.webp h=284
]

LIGHT_BG = (247, 243, 234)  # cream paper
DARK_BG = (24, 28, 36)  # #181C24 lamp-on


def remove_interior_pockets(
    rgb: np.ndarray, bg: np.ndarray, paper: np.ndarray
) -> tuple[np.ndarray, list[dict]]:
    """Remove enclosed FLAT cream paper pockets while protecting the white henley shirt.

    Measured on the sources: the LIT henley is warm cream-adjacent (R-B 11..15,
    paper_distance as low as ~5), so a warmth test alone CANNOT protect it. Real
    background cutouts (arm/torso, leg/knee gaps) are flat uniform paper completely
    enclosed by dark ink outlines; henley highlights bleed softly into shaded
    light-grey watercolor folds.

    A component of `(~bg) & (dist <= 11.0)` is removed ONLY when ALL of:
      - area >= 40 px
      - flat paper: mean(R - B) >= 12.0 AND mean(dist) <= 3.6 AND max per-channel
        std <= 3.0 (real gaps measure mean dist 2.2..3.4; lit henley 3.9..5.3)
      - dark-ink perimeter on the 3-px dilated outer annulus: dark-ink fraction
        (luma < 130) >= 0.50 AND soft light fabric fraction (luma > 165, dist < 90)
        <= 0.45 (real gaps: 0.60..0.71 dark / 0.20..0.27 soft; henley highlights:
        0.11..0.22 dark / 0.64..0.81 soft — measured on the 19 sources)
    Borderline components are KEPT: a 40px cream speck inside an arm gap is 100x
    better than a punched-out transparent white henley shirt.
    """
    h, w, _ = rgb.shape
    rgbf = rgb.astype(np.float32)
    dist = paper_distance(rgb, paper)
    luma = rgbf @ np.array([0.299, 0.587, 0.114], dtype=np.float32)
    # Enclosed by construction: any dist<=11 pixel reachable from the border through
    # paper (dist<=26) would already be marked bg by border_flood_bg.
    cand = (~bg) & (dist <= 11.0)
    out_bg = bg.copy()
    removed: list[dict] = []
    visited = np.zeros((h, w), dtype=bool)
    ys, xs = np.where(cand)
    for sy, sx in zip(ys.tolist(), xs.tolist()):
        if visited[sy, sx]:
            continue
        comp: list[tuple[int, int]] = []
        q: deque[tuple[int, int]] = deque([(sy, sx)])
        visited[sy, sx] = True
        min_y = max_y = sy
        min_x = max_x = sx
        while q:
            y, x = q.popleft()
            comp.append((y, x))
            if y < min_y:
                min_y = y
            if y > max_y:
                max_y = y
            if x < min_x:
                min_x = x
            if x > max_x:
                max_x = x
            for ny, nx in ((y - 1, x), (y + 1, x), (y, x - 1), (y, x + 1)):
                if 0 <= ny < h and 0 <= nx < w and cand[ny, nx] and not visited[ny, nx]:
                    visited[ny, nx] = True
                    q.append((ny, nx))
        if len(comp) < 40:
            continue
        comp_arr = np.array(comp)
        comp_mask = np.zeros((h, w), dtype=bool)
        comp_mask[comp_arr[:, 0], comp_arr[:, 1]] = True
        px = rgbf[comp_arr[:, 0], comp_arr[:, 1]]
        mean_rb = float((px[:, 0] - px[:, 2]).mean())
        mean_dist = float(dist[comp_mask].mean())
        max_std = float(px.std(axis=0).max())
        if not (mean_rb >= 12.0 and mean_dist <= 3.6 and max_std <= 3.0):
            continue  # not flat uniform paper (real gaps 2.2..3.4; lit henley 3.9..5.3)
        # 3-px dilated outer annulus (8-neighborhood). A 1-px ring only sees the
        # watercolor bleed halo (soft-light 0.7..0.95 on EVERYTHING, gaps included);
        # the ink line cores around real gaps need ~3 px to dominate the annulus.
        dil = comp_mask.copy()
        for _ in range(3):
            grown = dil.copy()
            grown[1:, :] |= dil[:-1, :]
            grown[:-1, :] |= dil[1:, :]
            grown[:, 1:] |= dil[:, :-1]
            grown[:, :-1] |= dil[:, 1:]
            grown[1:, 1:] |= dil[:-1, :-1]
            grown[1:, :-1] |= dil[:-1, 1:]
            grown[:-1, 1:] |= dil[1:, :-1]
            grown[:-1, :-1] |= dil[1:, 1:]
            dil = grown
        ring = dil & ~comp_mask
        ring_luma = luma[ring]
        if ring_luma.size == 0:
            continue
        dark_ring_frac = float((ring_luma < 130.0).mean())
        soft_light_ring_frac = float(((ring_luma > 165.0) & (dist[ring] < 90.0)).mean())
        # Real gaps: dark 0.60..0.71 / soft 0.20..0.27. Henley: dark 0.11..0.22 /
        # soft 0.64..0.81. Both thresholds err toward KEEPING borderline pockets.
        if not (dark_ring_frac >= 0.50 and soft_light_ring_frac <= 0.45):
            continue  # bleeds into soft light shirt fabric — keep opaque (err on keeping)
        out_bg |= comp_mask
        removed.append({
            'area': len(comp),
            'meanRB': round(mean_rb, 1),
            'darkRing': round(dark_ring_frac, 2),
            'softRing': round(soft_light_ring_frac, 2),
            'bbox': [int(min_x), int(min_y), int(max_x), int(max_y)],
        })
    return out_bg, removed


def count_interior_holes(a: np.ndarray, min_area: int = 4) -> int:
    """Count enclosed transparent components strictly inside the opaque silhouette."""
    h, w = a.shape
    transp = ~a
    reach = np.zeros((h, w), dtype=bool)
    q: deque[tuple[int, int]] = deque()
    for x in range(w):
        for y in (0, h - 1):
            if transp[y, x] and not reach[y, x]:
                reach[y, x] = True
                q.append((y, x))
    for y in range(h):
        for x in (0, w - 1):
            if transp[y, x] and not reach[y, x]:
                reach[y, x] = True
                q.append((y, x))
    while q:
        cy, cx = q.popleft()
        for ny, nx in ((cy - 1, cx), (cy + 1, cx), (cy, cx - 1), (cy, cx + 1)):
            if 0 <= ny < h and 0 <= nx < w and transp[ny, nx] and not reach[ny, nx]:
                reach[ny, nx] = True
                q.append((ny, nx))
    enclosed = transp & ~reach
    holes = 0
    visited = np.zeros((h, w), dtype=bool)
    ys, xs = np.where(enclosed)
    for sy, sx in zip(ys.tolist(), xs.tolist()):
        if visited[sy, sx]:
            continue
        area = 0
        q = deque([(sy, sx)])
        visited[sy, sx] = True
        while q:
            y, x = q.popleft()
            area += 1
            for ny, nx in ((y - 1, x), (y + 1, x), (y, x - 1), (y, x + 1)):
                if 0 <= ny < h and 0 <= nx < w and enclosed[ny, nx] and not visited[ny, nx]:
                    visited[ny, nx] = True
                    q.append((ny, nx))
        if area >= min_area:
            holes += 1
    return holes


def measure(rgba: np.ndarray) -> dict:
    """Geometry QA metrics on the final composed 240x320 frame."""
    a = rgba[:, :, 3] > 128
    ys, xs = np.where(a)
    y0, y1 = int(ys.min()), int(ys.max())
    x0, x1 = int(xs.min()), int(xs.max())
    h = y1 - y0 + 1
    band = a[y0 + max(1, int(h * 0.05)): y0 + max(2, int(h * 0.18)), :]
    band_xs = np.where(band.any(axis=0))[0]
    top_band_w = int(band_xs.max() - band_xs.min() + 1) if len(band_xs) else 0
    return {
        'headTopY': y0,
        'bottomY': y1,
        'leftX': x0,
        'rightX': x1,
        'height': h,
        'width': x1 - x0 + 1,
        'topBandW': top_band_w,
        'edgeClipped': bool(x0 <= 0 or x1 >= CANVAS_W - 1 or y0 <= 0 or y1 >= CANVAS_H - 1),
        'interiorHolesCount': count_interior_holes(a),
    }


def process_frame(frame_id: str, target_h: int, bottom_y: int) -> tuple[Image.Image, dict]:
    """Mat, normalize scale, and compose one source JPG onto the 240x320 canvas."""
    src = Image.open(SOURCES_DIR / f'{frame_id}.jpg').convert('RGB')
    rgb = np.array(src)
    paper = sample_paper_color(rgb)
    bg = border_flood_bg(rgb, paper, tol=26.0)
    bg, pockets = remove_interior_pockets(rgb, bg, paper)
    fg = remove_small_islands(~bg, min_area=80)
    rgba = decontaminate_and_feather(rgb, fg, paper)

    # Tight crop on opaque figure bounds (keep the feathered rim)
    a = rgba[:, :, 3] > 100
    ys, xs = np.where(a)
    cy0, cy1 = int(ys.min()), int(ys.max())
    cx0, cx1 = int(xs.min()), int(xs.max())
    crop = rgba[cy0:cy1 + 1, cx0:cx1 + 1]
    crop_h, crop_w = crop.shape[0], crop.shape[1]

    # Uniform anatomical scale: hit target height unless the figure would get too wide
    scale = min(target_h / crop_h, MAX_FIG_W / crop_w)
    new_w = max(1, int(round(crop_w * scale)))
    new_h = max(1, int(round(crop_h * scale)))
    scaled = Image.fromarray(crop, 'RGBA').resize((new_w, new_h), Image.Resampling.LANCZOS)

    # Center on CENTER_X, bottom aligned to bottom_y, clamped inside the safe rect
    paste_x = int(round(CENTER_X - new_w / 2))
    paste_x = max(MIN_X, min(paste_x, MAX_X - new_w + 1))
    paste_y = int(round(bottom_y - (new_h - 1)))
    paste_y = max(MIN_Y, min(paste_y, MAX_Y - new_h + 1))

    out_img = Image.new('RGBA', (CANVAS_W, CANVAS_H), (0, 0, 0, 0))
    out_img.paste(scaled, (paste_x, paste_y), scaled)

    meta = {
        'paperRGB': [round(float(v), 1) for v in paper],
        'pocketsRemoved': pockets,
        'rawCrop': [crop_w, crop_h],
        'scale': round(float(scale), 4),
    }
    return out_img, meta


def build_contact_sheet(tiers: list[list[tuple[str, Image.Image]]], out_path: Path) -> None:
    """Render 4 tiers x 2 rows (Light #F7F3EA + Dark #181C24) with a red baseline at y=308."""
    cw, ch = 180, 240
    scale = cw / CANVAS_W
    pad = 12
    label_h = 26
    tier_gap = 18
    bgs = [LIGHT_BG, DARK_BG]
    cols = max(len(t) for t in tiers)
    rows_per_tier = len(bgs)
    sheet_w = pad + cols * (cw + pad)
    sheet_h = pad + sum(rows_per_tier * (ch + label_h + pad) + tier_gap for _ in tiers)
    canvas = Image.new('RGB', (sheet_w, sheet_h), (232, 226, 214))
    draw = ImageDraw.Draw(canvas)
    font = load_font(12)

    row_rects: list[tuple[int, int]] = []
    ty = pad
    for tier in tiers:
        for bg in bgs:
            ry = ty  # ty advances exactly once per rendered row (below) — no double offset
            row_rects.append((ry, ry + ch))
            for col, (label, img) in enumerate(tier):
                rx = pad + col * (cw + pad)
                tile = Image.new('RGBA', (cw, ch), bg + (255,))
                resized = img.resize((cw, ch), Image.Resampling.LANCZOS)
                tile = Image.alpha_composite(tile, resized)
                # Subtle horizontal red baseline at y=308 in EVERY cell
                by = int(round(BASELINE_Y * scale))
                line = Image.new('RGBA', (cw, ch), (0, 0, 0, 0))
                ImageDraw.Draw(line).line([(0, by), (cw, by)], fill=(220, 65, 65, 115), width=1)
                tile = Image.alpha_composite(tile, line).convert('RGB')
                canvas.paste(tile, (rx, ry))
                draw.text((rx + 4, ry + ch + 5), label, fill=(52, 46, 38), font=font)
            ty += ch + label_h + pad
        ty += tier_gap
    # Layout sanity: content (minus trailing tier gap) fits the canvas, every row is
    # inside [0, sheet_h], and no two of the 8 rows overlap (Light+Dark x 4 tiers).
    assert ty - tier_gap <= sheet_h, f'contact-sheet rows overflow height: {ty - tier_gap} > {sheet_h}'
    for y0, y1 in row_rects:
        assert 0 <= y0 and y1 <= sheet_h, f'row {y0}..{y1} outside canvas 0..{sheet_h}'
    ordered = sorted(row_rects)
    for (a0, a1), (b0, b1) in zip(ordered, ordered[1:]):
        assert b0 >= a1, f'overlapping contact-sheet rows: {a0}..{a1} vs {b0}..{b1}'
    canvas.save(out_path)


def main() -> None:
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    missing = [f'{fid}.jpg' for fid, _, _ in FRAMES if not (SOURCES_DIR / f'{fid}.jpg').exists()]
    if missing:
        print(f'ERROR: Missing source frames: {missing}', file=sys.stderr)
        sys.exit(1)

    report_frames: list[dict] = []
    by_id: dict[str, Image.Image] = {}
    total_bytes = 0

    for fid, target_h, bottom_y in FRAMES:
        out_img, meta = process_frame(fid, target_h, bottom_y)
        out_file = OUT_DIR / f'{fid}.webp'
        out_img.save(out_file, 'WEBP', lossless=False, quality=88, method=6)
        fbytes = out_file.stat().st_size
        total_bytes += fbytes

        m = measure(np.array(out_img))
        m.update({'id': fid, 'bytes': fbytes, 'targetH': target_h, 'targetBottomY': bottom_y, **meta})
        report_frames.append(m)
        by_id[fid] = out_img
        removed_px = sum(p['area'] for p in m['pocketsRemoved'])
        largest = max(m['pocketsRemoved'], key=lambda p: p['area'], default=None)
        largest_s = f"{largest['area']}@{largest['bbox']}" if largest else 'none'
        print(
            f'  {fid:10s}: {fbytes:5d}B  h={m["height"]:3d} (target {target_h})  '
            f'y={m["headTopY"]:3d}..{m["bottomY"]:3d}  x={m["leftX"]:3d}..{m["rightX"]:3d}  '
            f'topBandW={m["topBandW"]:3d}  holes={m["interiorHolesCount"]}  '
            f'pockets={len(m["pocketsRemoved"])} px={removed_px} max={largest_s}  clip={m["edgeClipped"]}'
        )

    def ref(name: str) -> Image.Image:
        return Image.open(MASCOT_DIR / f'{name}.webp').convert('RGBA')

    tiers = [
        [
            ('idle (ref)', ref('idle')),
            ('sitLaptop (ref)', ref('sitLaptop')),
            ('sitFloor (ref)', ref('sitFloorLaptopA')),
            ('sitCard01', by_id['sitCard01']),
            ('sitCard02', by_id['sitCard02']),
            ('sitCard03', by_id['sitCard03']),
            ('sitFloor01', by_id['sitFloor01']),
            ('sitFloor02', by_id['sitFloor02']),
            ('sitFloor03', by_id['sitFloor03']),
        ],
        [
            ('jumpFall (ref)', ref('jumpFall')),
            ('jump01', by_id['jump01']),
            ('jump02', by_id['jump02']),
            ('jump03', by_id['jump03']),
            ('jump04', by_id['jump04']),
            ('jump05', by_id['jump05']),
        ],
        [
            ('fallOnFloor (ref)', ref('fallOnFloor')),
            ('fall01', by_id['fall01']),
            ('fall01b', by_id['fall01b']),
            ('fall02', by_id['fall02']),
            ('fall02b', by_id['fall02b']),
            ('fall03', by_id['fall03']),
            ('fall03b', by_id['fall03b']),
            ('fall04', by_id['fall04']),
            ('fall04b', by_id['fall04b']),
        ],
        [
            ('fall05', by_id['fall05']),
            ('fall06', by_id['fall06']),
            ('fall06b', by_id['fall06b']),
            ('fall07', by_id['fall07']),
            ('fall07b', by_id['fall07b']),
            ('fall08', by_id['fall08']),
        ],
    ]
    build_contact_sheet(tiers, OUT_DIR / 'actions-contact-sheet.png')

    summary = {
        'totalBytes': total_bytes,
        'totalKB': round(total_bytes / 1024, 1),
        'anyClipped': any(f['edgeClipped'] for f in report_frames),
        'frames': report_frames,
    }
    (OUT_DIR / 'actions_qa_report.json').write_text(json.dumps(summary, indent=2), encoding='utf-8')

    failures = [
        f'{f["id"]}: edgeClipped={f["edgeClipped"]} bytes={f["bytes"]}'
        for f in report_frames
        if f['edgeClipped'] or f['bytes'] < 1_000 or f['bytes'] >= 18_000
    ]
    print(f'TOTAL: {summary["totalKB"]} KB across {len(report_frames)} WebPs | anyClipped: {summary["anyClipped"]}')
    print(f'QA report: {OUT_DIR / "actions_qa_report.json"}')
    print(f'Contact sheet: {OUT_DIR / "actions-contact-sheet.png"}')
    if failures:
        print(f'QA GATE FAILED: {failures}', file=sys.stderr)
        sys.exit(1)
    print('QA GATE PASSED: all 25 frames clean.')


if __name__ == '__main__':
    main()
