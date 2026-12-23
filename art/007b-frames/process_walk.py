"""Cut, normalize, and QA the 8 hand-painted 007b walk frames (Pillow + NumPy only).

Inputs:
  - art/007b-frames/sheets/walk-sheet-a.png  (walk01..walk04)
  - art/007b-frames/sheets/walk-sheet-b.png  (walk05..walk08)
  - public/studio/mascot/walkB.webp          (reference scale & palette baseline)
  - public/studio/mascot/idle.webp           (contact-sheet baseline)

Outputs:
  - art/007b-frames/out/walk01.webp .. walk08.webp (240x320 RGBA WebP)
  - art/007b-frames/out/qa_report.json
  - art/007b-frames/out/walk-contact-sheet.png (light + dark bg QA sheet)
"""

from __future__ import annotations

import json
import sys
from collections import deque
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont

ROOT = Path(__file__).resolve().parents[2]
HERE = Path(__file__).resolve().parent
SHEETS_DIR = HERE / 'sheets'
OUT_DIR = HERE / 'out'
MASCOT_DIR = ROOT / 'public' / 'studio' / 'mascot'

CANVAS_W, CANVAS_H = 240, 320
BASELINE_Y = 308
CENTER_X = 120

POSE_LABELS = [
    '01 Contact (N)',
    '02 Down (N)',
    '03 Passing (N)',
    '04 Up (N)',
    '05 Contact (F)',
    '06 Down (F)',
    '07 Passing (F)',
    '08 Up (F)',
]


def sample_paper_color(rgb: np.ndarray) -> np.ndarray:
    """Sample flat cream paper background from border strips."""
    border = np.concatenate([rgb[0, :], rgb[-1, :], rgb[:, 0], rgb[:, -1]], axis=0)
    return np.median(border.astype(np.float32), axis=0)


def paper_distance(rgb: np.ndarray, paper: np.ndarray) -> np.ndarray:
    """Max-channel weighted distance so cream paper separates cleanly from white shirt."""
    diff = np.abs(rgb.astype(np.float32) - paper)
    return np.sqrt((diff ** 2).sum(axis=2))


def border_flood_bg(rgb: np.ndarray, paper: np.ndarray, tol: float = 26.0) -> np.ndarray:
    """4-connected flood-fill from image borders to mark exterior paper background."""
    h, w, _ = rgb.shape
    dist = paper_distance(rgb, paper)
    is_paper = dist <= tol
    bg = np.zeros((h, w), dtype=bool)
    q: deque[tuple[int, int]] = deque()

    for x in range(w):
        if is_paper[0, x] and not bg[0, x]:
            bg[0, x] = True
            q.append((0, x))
        if is_paper[h - 1, x] and not bg[h - 1, x]:
            bg[h - 1, x] = True
            q.append((h - 1, x))
    for y in range(h):
        if is_paper[y, 0] and not bg[y, 0]:
            bg[y, 0] = True
            q.append((y, 0))
        if is_paper[y, w - 1] and not bg[y, w - 1]:
            bg[y, w - 1] = True
            q.append((y, w - 1))

    while q:
        cy, cx = q.popleft()
        if cy > 0 and is_paper[cy - 1, cx] and not bg[cy - 1, cx]:
            bg[cy - 1, cx] = True
            q.append((cy - 1, cx))
        if cy + 1 < h and is_paper[cy + 1, cx] and not bg[cy + 1, cx]:
            bg[cy + 1, cx] = True
            q.append((cy + 1, cx))
        if cx > 0 and is_paper[cy, cx - 1] and not bg[cy, cx - 1]:
            bg[cy, cx - 1] = True
            q.append((cy, cx - 1))
        if cx + 1 < w and is_paper[cy, cx + 1] and not bg[cy, cx + 1]:
            bg[cy, cx + 1] = True
            q.append((cy, cx + 1))

    return bg


def remove_exterior_pockets(rgb: np.ndarray, bg: np.ndarray, paper: np.ndarray, tol: float = 16.0) -> np.ndarray:
    """Conservatively remove closed cream paper pockets between legs/arms while protecting the white shirt."""
    h, w, _ = rgb.shape
    fg = ~bg
    ys = np.where(fg.any(axis=1))[0]
    if len(ys) == 0:
        return bg
    y0, y1 = int(ys.min()), int(ys.max())
    fig_h = y1 - y0
    shirt_y_top = y0 + int(fig_h * 0.16)
    shirt_y_bot = y0 + int(fig_h * 0.50)

    dist = paper_distance(rgb, paper)
    # Candidate interior paper-like pixels
    cand = (~bg) & (dist <= tol)
    # Protect the entire chest/jacket band from pocket removal (only clear pockets below waist
    # or strictly outside the torso X span between arm & jacket)
    upper_xs = np.where(fg[shirt_y_top:shirt_y_bot].any(axis=0))[0]
    cx = float(np.median(upper_xs)) if len(upper_xs) else w / 2.0
    torso_half_w = max(24.0, (upper_xs.max() - upper_xs.min()) * 0.32) if len(upper_xs) else 32.0

    # Connected-component flood of candidates
    visited = np.zeros((h, w), dtype=bool)
    out_bg = bg.copy()
    cy_coords, cx_coords = np.where(cand)
    for sy, sx in zip(cy_coords.tolist(), cx_coords.tolist()):
        if visited[sy, sx]:
            continue
        comp = []
        q: deque[tuple[int, int]] = deque([(sy, sx)])
        visited[sy, sx] = True
        min_y, max_y, min_x, max_x = sy, sy, sx, sx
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

        if len(comp) < 12:
            continue
        comp_cy = 0.5 * (min_y + max_y)
        comp_cx = 0.5 * (min_x + max_x)
        # Never punch holes inside the torso/shirt region (head bottom down to jacket hem)
        in_shirt_zone = (y0 <= comp_cy <= y0 + int(fig_h * 0.54)) and (abs(comp_cx - cx) < torso_half_w)
        if in_shirt_zone:
            continue
        for y, x in comp:
            out_bg[y, x] = True

    return out_bg


def remove_small_islands(fg: np.ndarray, min_area: int = 80) -> np.ndarray:
    """Keep only connected foreground islands >= min_area (drops tiny stray specs)."""
    h, w = fg.shape
    visited = np.zeros((h, w), dtype=bool)
    keep = np.zeros((h, w), dtype=bool)
    ys, xs = np.where(fg)
    for sy, sx in zip(ys.tolist(), xs.tolist()):
        if visited[sy, sx]:
            continue
        comp = []
        q: deque[tuple[int, int]] = deque([(sy, sx)])
        visited[sy, sx] = True
        while q:
            y, x = q.popleft()
            comp.append((y, x))
            for ny, nx in ((y - 1, x), (y + 1, x), (y, x - 1), (y, x + 1)):
                if 0 <= ny < h and 0 <= nx < w and fg[ny, nx] and not visited[ny, nx]:
                    visited[ny, nx] = True
                    q.append((ny, nx))
        if len(comp) >= min_area:
            for y, x in comp:
                keep[y, x] = True
    return keep


def decontaminate_and_feather(rgb: np.ndarray, fg: np.ndarray, paper: np.ndarray) -> np.ndarray:
    """Apply 0.55 px feathered alpha and unmix cream paper tint from rim pixels."""
    a_hard = (fg.astype(np.uint8) * 255)
    # Soft anti-aliased edge
    alpha_f = np.array(Image.fromarray(a_hard).filter(ImageFilter.GaussianBlur(0.55)), dtype=np.float32) / 255.0
    # Slight inner pull on 1px rim to eliminate cream halo on dark ink outlines
    eroded = np.array(Image.fromarray(a_hard).filter(ImageFilter.MinFilter(3))) > 127
    rim = fg & ~eroded

    out_rgb = rgb.astype(np.float32).copy()
    # Unmix subtle paper contribution from rim pixels
    dist = paper_distance(rgb, paper)
    mix_mask = rim & (dist < 140.0)
    if mix_mask.any():
        # Gently darken/pull rim away from paper color toward ink/interior
        t = np.clip((dist[mix_mask] - 18.0) / 110.0, 0.25, 1.0)[:, None]
        # Replace cream component using simple alpha-unmix clamp
        unmixed = (out_rgb[mix_mask] - paper * (1.0 - t)) / t
        out_rgb[mix_mask] = np.clip(unmixed, 0.0, 255.0)

    # Zero RGB on fully transparent pixels for clean WebP compression
    out_rgb[alpha_f < 0.02] = 0.0
    rgba = np.dstack([out_rgb.clip(0, 255).astype(np.uint8), (alpha_f * 255.0).clip(0, 255).astype(np.uint8)])
    return rgba


def split_four_columns(fg_sheet: np.ndarray) -> list[tuple[int, int]]:
    """Find 4 figure x-spans by locating the 3 widest vertical empty gaps near 1/4, 2/4, 3/4."""
    w = fg_sheet.shape[1]
    col_any = fg_sheet.any(axis=0)
    cuts = [0]
    for k in (1, 2, 3):
        expected = int(w * k / 4)
        search_lo = max(0, expected - int(w * 0.09))
        search_hi = min(w - 1, expected + int(w * 0.09))
        empty = np.where(~col_any[search_lo:search_hi])[0]
        if len(empty) > 0:
            # Choose center of the widest empty run inside the search window
            runs = []
            start = prev = int(empty[0])
            for e in empty[1:].tolist():
                if e == prev + 1:
                    prev = e
                else:
                    runs.append((prev - start + 1, start, prev))
                    start = prev = e
            runs.append((prev - start + 1, start, prev))
            _, rs, re = max(runs, key=lambda r: r[0])
            cuts.append(search_lo + (rs + re) // 2)
        else:
            # Fallback to column with minimum foreground pixels in window
            counts = fg_sheet[:, search_lo:search_hi].sum(axis=0)
            cuts.append(search_lo + int(np.argmin(counts)))
    cuts.append(w)
    return [(cuts[i], cuts[i + 1]) for i in range(4)]


def measure_metrics(rgba: np.ndarray) -> dict:
    """Measure figure geometry & color metrics for automated QA."""
    a = rgba[:, :, 3] > 128
    rgb = rgba[:, :, :3].astype(np.float32)
    ys, xs = np.where(a)
    y0, y1 = int(ys.min()), int(ys.max())
    x0, x1 = int(xs.min()), int(xs.max())
    h = y1 - y0 + 1

    # Hair band: top 12% of figure pixels (jet-black curly hair check)
    hair_slice = a[y0:y0 + max(8, int(h * 0.12)), :]
    hair_rgb = rgb[y0:y0 + max(8, int(h * 0.12)), :][hair_slice]
    hair_luma = float((hair_rgb @ np.array([0.299, 0.587, 0.114])).mean()) if len(hair_rgb) else 255.0

    # Head width (10-20% band)
    head_band = a[y0 + int(h * 0.05):y0 + int(h * 0.19), :]
    head_xs = np.where(head_band.any(axis=0))[0]
    head_w = int(head_xs.max() - head_xs.min() + 1) if len(head_xs) else 0
    head_cx = float(np.median(head_xs)) if len(head_xs) else CENTER_X

    # Body-width bands (to catch any progressive slimming / side-profile collapse)
    def band_median_width(frac0: float, frac1: float) -> int:
        band = a[y0 + int(h * frac0):y0 + int(h * frac1), :]
        widths = [int(np.where(r)[0].max() - np.where(r)[0].min() + 1) for r in band if r.any()]
        return int(round(np.median(widths))) if widths else 0

    shoulder_w = band_median_width(0.21, 0.34)
    chest_w = band_median_width(0.26, 0.46)
    hem_w = band_median_width(0.42, 0.50)
    hip_w = band_median_width(0.54, 0.66)

    # Jacket palette (24-48% band, bright warm beige pixels)
    j_rgb = rgb[y0 + int(h * 0.24):y0 + int(h * 0.48), :][a[y0 + int(h * 0.24):y0 + int(h * 0.48), :]]
    j_luma = j_rgb @ np.array([0.299, 0.587, 0.114])
    jacket_mask = (j_luma > 165) & (j_rgb[:, 0] - j_rgb[:, 2] > 18)  # exclude white shirt
    jacket_med = np.median(j_rgb[jacket_mask], axis=0).tolist() if jacket_mask.any() else [0, 0, 0]

    # Trouser palette (52-80% band, dark brown pixels)
    t_rgb = rgb[y0 + int(h * 0.52):y0 + int(h * 0.80), :][a[y0 + int(h * 0.52):y0 + int(h * 0.80), :]]
    t_luma = t_rgb @ np.array([0.299, 0.587, 0.114])
    trouser_mask = (t_luma > 45) & (t_luma < 145)
    trouser_med = np.median(t_rgb[trouser_mask], axis=0).tolist() if trouser_mask.any() else [0, 0, 0]

    clipped = bool(x0 <= 0 or x1 >= CANVAS_W - 1 or y0 <= 0 or y1 >= CANVAS_H - 1)
    return {
        'headTopY': y0,
        'bottomY': y1,
        'leftX': x0,
        'rightX': x1,
        'height': h,
        'width': x1 - x0 + 1,
        'headWidth': head_w,
        'shoulderWidth': shoulder_w,
        'chestWidth': chest_w,
        'hemWidth': hem_w,
        'hipWidth': hip_w,
        'headCenterX': round(head_cx, 1),
        'hairMeanLuma': round(hair_luma, 1),
        'jacketRGB': [round(v, 1) for v in jacket_med],
        'trouserRGB': [round(v, 1) for v in trouser_med],
        'edgeClipped': clipped,
    }


def load_font(size: int) -> ImageFont.ImageFont:
    for path in ('C:/Windows/Fonts/arialbd.ttf', 'C:/Windows/Fonts/arial.ttf'):
        if Path(path).exists():
            return ImageFont.truetype(path, size)
    return ImageFont.load_default()


def build_contact_sheet(
    frames: list[tuple[str, Image.Image]],
    ref_head_y: int,
    ref_shoulder_w: int,
    out_path: Path,
) -> None:
    """Render 2-row QA contact sheet on Daylight (#F7F3EA) and Lamp-on (#1A1E26) backgrounds."""
    cols = len(frames)
    cw, ch = 180, 240
    scale = cw / CANVAS_W
    pad = 12
    label_h = 26
    sheet_w = pad + cols * (cw + pad)
    sheet_h = pad + 2 * (ch + label_h + pad)
    canvas = Image.new('RGB', (sheet_w, sheet_h), (232, 226, 214))
    draw = ImageDraw.Draw(canvas)
    font = load_font(12)

    bgs = [(247, 243, 234), (26, 30, 38)]
    txt_cols = [(52, 46, 38), (225, 220, 210)]

    for row, (bg, tc) in enumerate(zip(bgs, txt_cols)):
        ry = pad + row * (ch + label_h + pad)
        for col, (label, img) in enumerate(frames):
            rx = pad + col * (cw + pad)
            tile = Image.new('RGBA', (cw, ch), bg + (255,))
            resized = img.resize((cw, ch), Image.Resampling.LANCZOS)
            tile = Image.alpha_composite(tile, resized).convert('RGB')
            td = ImageDraw.Draw(tile)
            # Baseline y=308 (red) & median headTopY (blue)
            by = int(round(BASELINE_Y * scale))
            hy = int(round(ref_head_y * scale))
            td.line([(0, by), (cw, by)], fill=(220, 65, 65), width=1)
            td.line([(0, hy), (cw, hy)], fill=(65, 130, 220), width=1)
            # Center X line (faint) + green shoulder-width envelope from walkB.webp
            td.line([(cw // 2, 0), (cw // 2, ch)], fill=(140, 140, 140), width=1)
            half_sw = int(round((ref_shoulder_w * scale) / 2))
            td.line([(cw // 2 - half_sw, int(round(hy + 32))), (cw // 2 - half_sw, int(round(hy + 120)))], fill=(60, 180, 110), width=1)
            td.line([(cw // 2 + half_sw, int(round(hy + 32))), (cw // 2 + half_sw, int(round(hy + 120)))], fill=(60, 180, 110), width=1)
            canvas.paste(tile, (rx, ry))
            draw.text((rx + 4, ry + ch + 5), label, fill=tc if row == 0 else (40, 36, 32), font=font)

    canvas.save(out_path)


def extract_sheet_frames(sheet_path: Path) -> list[dict]:
    img = Image.open(sheet_path).convert('RGB')
    rgb = np.array(img)
    paper = sample_paper_color(rgb)
    bg = border_flood_bg(rgb, paper, tol=28.0)
    fg_sheet = ~bg
    cols = split_four_columns(fg_sheet)
    print(f'{sheet_path.name}: size={img.size} paper={paper.round(1).tolist()} cols={cols}')

    extracted = []
    for i, (x0, x1) in enumerate(cols):
        sub_rgb = rgb[:, x0:x1]
        sub_bg = bg[:, x0:x1]
        sub_bg = remove_exterior_pockets(sub_rgb, sub_bg, paper, tol=18.0)
        sub_fg = remove_small_islands(~sub_bg, min_area=120)
        rgba = decontaminate_and_feather(sub_rgb, sub_fg, paper)

        # Tighten to opaque figure bounds
        a = rgba[:, :, 3] > 100
        ys, xs = np.where(a)
        fy0, fy1 = int(ys.min()), int(ys.max())
        fx0, fx1 = int(xs.min()), int(xs.max())
        crop = rgba[fy0:fy1 + 1, fx0:fx1 + 1]
        fh = crop.shape[0]
        # Head/torso center X (top 18% of figure = head & hair, rock solid across strides)
        head_band = crop[:max(10, int(fh * 0.18)), :, 3] > 100
        head_xs = np.where(head_band.any(axis=0))[0]
        head_cx = float(np.median(head_xs)) if len(head_xs) else crop.shape[1] / 2.0

        extracted.append({
            'rgba': crop,
            'raw_h': fh,
            'raw_w': crop.shape[1],
            'head_cx': head_cx,
        })
    return extracted


def main() -> None:
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    sheet_a = SHEETS_DIR / 'walk-sheet-a.png'
    sheet_b = SHEETS_DIR / 'walk-sheet-b.png'
    if not sheet_a.exists() or not sheet_b.exists():
        print('ERROR: Missing walk-sheet-a.png or walk-sheet-b.png', file=sys.stderr)
        sys.exit(1)

    walk_b_ref = Image.open(MASCOT_DIR / 'walkB.webp').convert('RGBA')
    idle_ref = Image.open(MASCOT_DIR / 'idle.webp').convert('RGBA')
    ref_metrics = measure_metrics(np.array(walk_b_ref))
    idle_metrics = measure_metrics(np.array(idle_ref))
    ref_h = ref_metrics['height']
    print(
        f'Reference idle.webp : height={idle_metrics["height"]}px shoulderW={idle_metrics["shoulderWidth"]} '
        f'chestW={idle_metrics["chestWidth"]} hemW={idle_metrics["hemWidth"]} hipW={idle_metrics["hipWidth"]}'
    )
    print(
        f'Reference walkB.webp: height={ref_h}px headTopY={ref_metrics["headTopY"]} bottomY={ref_metrics["bottomY"]} '
        f'shoulderW={ref_metrics["shoulderWidth"]} chestW={ref_metrics["chestWidth"]} hemW={ref_metrics["hemWidth"]} '
        f'hipW={ref_metrics["hipWidth"]} jacket={ref_metrics["jacketRGB"]} trouser={ref_metrics["trouserRGB"]}'
    )

    raw_frames = extract_sheet_frames(sheet_a) + extract_sheet_frames(sheet_b)
    if len(raw_frames) != 8:
        print(f'ERROR: Expected 8 frames, got {len(raw_frames)}', file=sys.stderr)
        sys.exit(1)

    # Per-sheet uniform scale (Sheet A anchored on walk03 Passing, Sheet B on walk07 Passing)
    # so both sheets match walkB.webp's standing height while preserving each sheet's Down/Up bob!
    scale_a = ref_h / raw_frames[2]['raw_h']
    scale_b = ref_h / raw_frames[6]['raw_h']
    print(f'Per-sheet uniform scales: A={scale_a:.4f} (raw03={raw_frames[2]["raw_h"]})  B={scale_b:.4f} (raw07={raw_frames[6]["raw_h"]}) -> {ref_h}px')

    report_frames = []
    qa_images: list[tuple[str, Image.Image]] = [('idle (ref)', idle_ref), ('walkB (ref)', walk_b_ref)]
    total_bytes = 0

    for idx, rf in enumerate(raw_frames):
        scale = scale_a if idx < 4 else scale_b
        src_img = Image.fromarray(rf['rgba'], 'RGBA')
        new_w = int(round(rf['raw_w'] * scale))
        new_h = int(round(rf['raw_h'] * scale))
        scaled = src_img.resize((new_w, new_h), Image.Resampling.LANCZOS)

        # Place on 240x320 canvas: head center X -> 120, lowest opaque pixel -> BASELINE_Y (308)
        scaled_a = np.array(scaled)[:, :, 3] > 128
        sy, _ = np.where(scaled_a)
        lowest_local_y = int(sy.max())
        scaled_head_cx = rf['head_cx'] * scale

        paste_x = int(round(CENTER_X - scaled_head_cx))
        paste_y = int(round(BASELINE_Y - lowest_local_y))

        # Keep inside horizontal/vertical bounds without clipping if slightly wide
        if paste_x < 1:
            paste_x = 1
        elif paste_x + new_w > CANVAS_W - 1:
            paste_x = CANVAS_W - 1 - new_w
        if paste_y < 1:
            paste_y = 1

        out_img = Image.new('RGBA', (CANVAS_W, CANVAS_H), (0, 0, 0, 0))
        out_img.paste(scaled, (paste_x, paste_y), scaled)

        out_file = OUT_DIR / f'walk0{idx + 1}.webp'
        out_img.save(out_file, 'WEBP', quality=74, alpha_quality=76, method=6)
        fbytes = out_file.stat().st_size
        total_bytes += fbytes

        m = measure_metrics(np.array(out_img))
        j_dist = float(np.linalg.norm(np.array(m['jacketRGB']) - np.array(ref_metrics['jacketRGB'])))
        t_dist = float(np.linalg.norm(np.array(m['trouserRGB']) - np.array(ref_metrics['trouserRGB'])))
        m.update({
            'id': f'walk0{idx + 1}',
            'label': POSE_LABELS[idx],
            'bytes': fbytes,
            'jacketPaletteDist': round(j_dist, 1),
            'trouserPaletteDist': round(t_dist, 1),
        })
        report_frames.append(m)
        qa_images.append((POSE_LABELS[idx], out_img))
        print(
            f'  walk0{idx + 1} ({POSE_LABELS[idx]:14s}): {fbytes:5d}B  '
            f'h={m["height"]:3d}  headY={m["headTopY"]:2d}  botY={m["bottomY"]:3d}  '
            f'headW={m["headWidth"]:2d}  shW={m["shoulderWidth"]:2d}  chW={m["chestWidth"]:2d}  '
            f'hemW={m["hemWidth"]:2d}  hipW={m["hipWidth"]:2d}  '
            f'hairLuma={m["hairMeanLuma"]:4.1f}  jDist={j_dist:4.1f}  tDist={t_dist:4.1f}  clip={m["edgeClipped"]}'
        )

    med_head_y = int(round(np.median([f['headTopY'] for f in report_frames])))
    med_head_w = float(np.median([f['headWidth'] for f in report_frames]))
    head_w_spread = max(abs(f['headWidth'] - med_head_w) / med_head_w for f in report_frames)
    shoulder_ws = [f['shoulderWidth'] for f in report_frames]
    chest_ws = [f['chestWidth'] for f in report_frames]
    hem_ws = [f['hemWidth'] for f in report_frames]
    hip_ws = [f['hipWidth'] for f in report_frames]
    med_shoulder_w = float(np.median(shoulder_ws))
    shoulder_w_spread = max(abs(w - med_shoulder_w) / med_shoulder_w for w in shoulder_ws) if med_shoulder_w else 0.0

    summary = {
        'totalBytes': total_bytes,
        'totalKB': round(total_bytes / 1024, 1),
        'referenceIdle': idle_metrics,
        'referenceWalkB': ref_metrics,
        'medianHeadTopY': med_head_y,
        'medianHeadWidth': med_head_w,
        'maxHeadWidthDriftPct': round(head_w_spread * 100, 1),
        'shoulderWidths': shoulder_ws,
        'chestWidths': chest_ws,
        'hemWidths': hem_ws,
        'hipWidths': hip_ws,
        'medianShoulderWidth': med_shoulder_w,
        'maxShoulderWidthDriftPct': round(shoulder_w_spread * 100, 1),
        'bobHeadTopY': [f['headTopY'] for f in report_frames],
        'anyClipped': any(f['edgeClipped'] for f in report_frames),
        'maxHairLuma': max(f['hairMeanLuma'] for f in report_frames),
        'baselineRange': [min(f['bottomY'] for f in report_frames), max(f['bottomY'] for f in report_frames)],
        'frames': report_frames,
    }

    (OUT_DIR / 'qa_report.json').write_text(json.dumps(summary, indent=2), encoding='utf-8')
    build_contact_sheet(qa_images, med_head_y, idle_metrics['shoulderWidth'], OUT_DIR / 'walk-contact-sheet.png')
    print(
        f'TOTAL: {summary["totalKB"]} KB | headTopY bob: {summary["bobHeadTopY"]} | '
        f'shoulderW: {shoulder_ws} (drift {summary["maxShoulderWidthDriftPct"]}%, idle={idle_metrics["shoulderWidth"]}) | '
        f'chestW: {chest_ws} | hemW: {hem_ws} | hipW: {hip_ws} | anyClipped: {summary["anyClipped"]}'
    )
    print(f'Contact sheet: {OUT_DIR / "walk-contact-sheet.png"}')


if __name__ == '__main__':
    main()
