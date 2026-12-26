"""Locked-body wrist wave frame builder (007b, batch 21).

Root cause being fixed: the old `wave.webp` and `waveB.webp` were two
DIFFERENT paintings of the body (wave: left hand out of pocket + open mouth
with teeth; waveB: left hand in pocket + closed warm smile, matching
`idle.webp`). Flipping between them every 250ms teleported Adham's left arm
in/out of his pocket, flashed teeth and jittered the torso/shoes.

This script locks the body 100% to the waveB master (backed up once to
`art/007b-frames/sources/wave-backup/waveB.webp`, never overwritten) and
rotates ONLY the raised open hand around the wrist-to-cuff junction to bake
a friendly 3-angle wrist swing:

  wave01.webp / wave.webp  = +14 deg (inward tilt toward the head)
  wave02.webp              =  0 deg (exact original waveB bytes, neutral)
  wave03.webp / waveB.webp = -14 deg (outward tilt away from the head)

Measured geometry (240x320 RGBA, viewer top-left ROI x < 95, y < 125):
  - open hand (palm + fingers)   y 62..95, x 54..81
  - wrist pinch (junction band)  y 92..95, x 62..79  ->  cut line y = 96
  - body/shoulder content starts y >= 96 at x 84..94 (stays 100% static)
  - the raised forearm is bare skin in this painting (the beige jacket
    sleeve sits lower, at the elbow/shoulder, below the cut and untouched).

Junction technique (batch 21 rework 1 — no static pixels above the cut):
  The rotated layer carries the hand PLUS the wrist's own rows y 96..98
  (wrist columns x <= 78 only, so the shoulder corner stays static), drawn
  ON TOP of the untouched static wrist below. The junction is therefore
  always skin-over-skin: a gap is structurally impossible and no un-rotated
  strip can protrude sideways (which the first anchor-band version did on
  the +14 deg frame, poking a small skin nub out at x ~ 60..66). A tiny
  feathered wrist stub (original wrist rows shifted 2px down) stays strictly
  clipped to the fully-opaque wrist interior as pure tone-smoothing safety.

Rotation uses premultiplied-alpha float bicubic resampling (straight RGBA
bicubic bleeds transparent black into anti-aliased edges -> dark halos).

Idempotent: backups are created only when missing; outputs are always
regenerated from the locked backup master. Pillow + NumPy only.

Outputs (all 240x320):
  public/studio/mascot/{wave,waveB,wave01,wave02,wave03}.webp
  art/007b-frames/out/wave-qa-sheet.png
  art/007b-frames/sources/wave-backup/{wave,waveB}.webp  (one-time)
"""

from __future__ import annotations

import io
import shutil
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw

from process_walk import load_font

HERE = Path(__file__).resolve().parent
MASCOT_DIR = HERE.resolve().parents[1] / 'public' / 'studio' / 'mascot'
BACKUP_DIR = HERE / 'sources' / 'wave-backup'
OUT_DIR = HERE / 'out'

CANVAS_W, CANVAS_H = 240, 320

# Locked geometry (measured on the waveB master, see module docstring).
ROI_MAX_X = 95          # strict ROI: x < 95
ROI_MAX_Y = 125         # strict ROI: y < 125
HAND_CUT_Y = 95         # hand cut mask = alpha > 0 & y <= 95 & x <= 94
HAND_MAX_X = 94
PIVOT = (72.0, 98.0)    # wrist-to-cuff junction centre (px, py)
ANGLE_INWARD_DEG = 14.0  # toward the head (head sits right of the hand)
ANGLE_OUTWARD_DEG = -14.0

# The master stands 16 px further right than `idle.webp` (measured on the legs
# and the head), so he slid sideways when the wave began and ended. Every output
# is moved onto the idle's feet; the geometry above stays in master pixels.
ALIGN_DX = -16

# Wrist overlap: rows 96..98 of the wrist's own columns rotate WITH the hand
# (also kept static in the base below), making the junction skin-over-skin.
# x <= 78 keeps the shoulder corner (x 84..94) 100% static.
OVL_Y0, OVL_Y1 = 96, 99
OVL_MAX_X = 78

# Tone-smoothing stub: original wrist rows dropped 2px, feathered on the
# outer columns, and clipped to the FULLY-OPaque wrist interior so it can
# never widen the silhouette or poke outside the rotated wrist.
STUB_SRC_Y0, STUB_SRC_Y1 = 92, 100
STUB_SRC_X0, STUB_SRC_X1 = 62, 83
STUB_DROP = 2
STUB_OPAQUE_MIN = 250   # stub only thickens already-opaque interior pixels

POSE_BUDGET_EACH = 20 * 1024      # MASCOT_POSES per-file gate (companion-dock)
SEQ_BUDGET_EACH = 18_000          # sequence frame gate (< 18 KB, companion-sequences)
POSES_TOTAL_BUDGET = 220 * 1024   # 26 MASCOT_POSES WebPs summed (225_280 B)

POSE_IDS = [
    'idle', 'idleBlink', 'wave', 'waveB', 'walkA', 'walkB', 'walkC',
    'crouchDown', 'sitFloorLaptopA', 'sitFloorLaptopB', 'sitFloorCoffee',
    'sitFloorBookA', 'sitFloorBookB', 'sitLaptop', 'sitCoffee', 'sitBook',
    'glassesReach', 'coolGuide', 'grabbed', 'jumpFall', 'fallOnFloor',
    'getUpPush', 'dustOff', 'dustOffB', 'angry', 'yawnStretch',
]

LIGHT_BG = (245, 241, 232)   # #f5f1e8
DARK_BG = (12, 18, 32)       # #0c1220


def load_rgba(path: Path) -> np.ndarray:
    img = Image.open(path).convert('RGBA')
    assert img.size == (CANVAS_W, CANVAS_H), f'{path.name}: expected 240x320, got {img.size}'
    return np.array(img)


def to_premult(arr: np.ndarray) -> np.ndarray:
    """Straight RGBA uint8 -> premultiplied float32 (rgb * a/255, alpha 0..255)."""
    f = arr.astype(np.float32)
    a = f[:, :, 3:4] / 255.0
    return np.concatenate([f[:, :, :3] * a, f[:, :, 3:4]], axis=2)


def over_premult(dst: np.ndarray, src: np.ndarray) -> np.ndarray:
    """Source-over compositing entirely in premultiplied float32 space."""
    sa = src[:, :, 3:4] / 255.0
    out_rgb = src[:, :, :3] + dst[:, :, :3] * (1.0 - sa)
    out_a = src[:, :, 3:4] + dst[:, :, 3:4] * (1.0 - sa)
    return np.concatenate([out_rgb, out_a], axis=2)


def from_premult(pm: np.ndarray) -> np.ndarray:
    """Premultiplied float32 -> straight RGBA uint8 (un-premultiply where a > 0)."""
    a = pm[:, :, 3:4]
    safe = np.where(a > 0.5, a, 255.0)
    rgb = np.where(a > 0.5, pm[:, :, :3] / (safe / 255.0), 0.0)
    return np.clip(np.concatenate([rgb, a], axis=2), 0, 255).astype(np.uint8)


def rotate_hand_premultiplied(hand_arr: np.ndarray, angle_deg: float) -> np.ndarray:
    """Bicubic rotation of the isolated hand around PIVOT, premultiplied.

    Pillow's plain RGBA rotate resamples un-premultiplied channels, bleeding
    transparent black (0,0,0) into anti-aliased ink edges (dark halos), so the
    hand is rotated as premultiplied uint8 data and un-premultiplied after.
    """
    pm = to_premult(hand_arr)
    pm_img = Image.fromarray(np.clip(pm, 0, 255).astype(np.uint8), 'RGBA')
    rot_img = pm_img.rotate(
        angle_deg,
        resample=Image.Resampling.BICUBIC,
        center=PIVOT,
        fillcolor=(0, 0, 0, 0),
    )
    return to_premult(np.array(rot_img))


def build_frame(master: np.ndarray, pil_angle: float) -> np.ndarray:
    """One wave frame: locked body + rotated hand-with-wrist-overlap."""
    alpha = master[:, :, 3]
    cut_mask = np.zeros_like(alpha, dtype=bool)
    cut_mask[:HAND_CUT_Y + 1, :HAND_MAX_X + 1] = alpha[:HAND_CUT_Y + 1, :HAND_MAX_X + 1] > 0
    overlap_mask = np.zeros_like(alpha, dtype=bool)
    overlap_mask[OVL_Y0:OVL_Y1, :OVL_MAX_X + 1] = alpha[OVL_Y0:OVL_Y1, :OVL_MAX_X + 1] > 0

    base = master.copy()
    base[cut_mask] = 0  # old raised hand erased above the junction line

    base_pm = to_premult(base)

    # Rotated layer: hand + the wrist's own top rows. Drawing it OVER the
    # untouched static wrist makes the junction skin-over-skin, so a gap is
    # structurally impossible and the layer's bottom boundary is a real
    # rotated wrist contour instead of a straight cut line.
    layer_mask = cut_mask | overlap_mask
    layer_arr = np.zeros_like(master)
    layer_arr[layer_mask] = master[layer_mask]
    layer_pm = rotate_hand_premultiplied(layer_arr, pil_angle)

    # Tone-smoothing stub: original wrist rows dropped 2px, feathered on the
    # outer columns and clipped to the fully-opaque wrist interior only, so
    # it can never widen the silhouette or poke outside the rotated wrist.
    stub = master[STUB_SRC_Y0:STUB_SRC_Y1, STUB_SRC_X0:STUB_SRC_X1].astype(np.float32)
    feather = np.ones(stub.shape[1], dtype=np.float32)
    feather[:2] = (0.55, 0.85)
    feather[-2:] = (0.85, 0.55)
    stub[:, :, 3] *= feather[None, :]
    sy0, sy1 = STUB_SRC_Y0 + STUB_DROP, STUB_SRC_Y1 + STUB_DROP
    opaque = (master[sy0:sy1, STUB_SRC_X0:STUB_SRC_X1, 3] >= STUB_OPAQUE_MIN)
    stub[:, :, 3] *= opaque.astype(np.float32)
    stub_overlay = np.zeros_like(base_pm)
    stub_overlay[sy0:sy1, STUB_SRC_X0:STUB_SRC_X1] = to_premult(
        np.clip(stub, 0, 255).astype(np.uint8))

    composed = over_premult(over_premult(base_pm, stub_overlay), layer_pm)
    out = from_premult(composed)
    # Keep every untouched pixel byte-exact (the premultiply round-trip nudges
    # semi-alpha edges by +-1/255): restore the master everywhere the edit did
    # not actually touch, then confine all writes to the strict ROI by copying
    # the master back outside it (x >= 95 or y >= 125 stay bit-identical).
    touched = layer_mask | (stub_overlay[:, :, 3] > 0)
    out[~touched] = master[~touched]
    final = master.copy()
    final[:ROI_MAX_Y, :ROI_MAX_X] = out[:ROI_MAX_Y, :ROI_MAX_X]
    return final


def encode(img_arr: np.ndarray, path: Path, max_bytes: int) -> str:
    """Save WebP: lossless when it fits the budget, else lossy q92 method 6."""
    img = Image.fromarray(np.roll(img_arr, ALIGN_DX, axis=1), 'RGBA')
    buf = io.BytesIO()
    img.save(buf, 'WEBP', lossless=True, quality=92, method=6)
    mode = 'lossless'
    if buf.tell() > max_bytes:
        buf = io.BytesIO()
        img.save(buf, 'WEBP', lossless=False, quality=92, method=6)
        mode = 'lossy q92 m6'
    path.write_bytes(buf.getvalue())
    return mode


def outside_roi_mask() -> np.ndarray:
    m = np.zeros((CANVAS_H, CANVAS_W), dtype=bool)
    m[ROI_MAX_Y:, :] = True
    m[:, ROI_MAX_X:] = True
    return m


def max_diff_outside_roi(a: np.ndarray, b: np.ndarray) -> int:
    m = outside_roi_mask()
    return int(np.abs(a[m].astype(int) - b[m].astype(int)).max())


def changed_px_outside_roi(a: np.ndarray, b: np.ndarray) -> int:
    m = outside_roi_mask()
    return int((a[m] != b[m]).any(axis=-1).sum())


def hand_centroid_x(arr: np.ndarray, y0: int = 60, y1: int = 80) -> float:
    """Alpha-weighted centroid x of the hand's upper rows (direction check)."""
    region = arr[y0:y1, 0:ROI_MAX_X]
    a = region[:, :, 3].astype(np.float64)
    xs = np.arange(region.shape[1], dtype=np.float64)[None, :]
    return float((a * xs).sum() / a.sum())


def sprite_tile(img_arr: np.ndarray, bg: tuple[int, int, int], w: int, h: int) -> Image.Image:
    """Sprite composited on a solid bg, scaled to fit a w x h tile."""
    tile = Image.new('RGB', (w, h), bg)
    s = min(w / CANVAS_W, h / CANVAS_H)
    nw, nh = max(1, round(CANVAS_W * s)), max(1, round(CANVAS_H * s))
    resized = Image.fromarray(img_arr, 'RGBA').resize((nw, nh), Image.Resampling.LANCZOS)
    solid = Image.new('RGBA', (nw, nh), bg + (255,))
    solid.alpha_composite(resized)
    tile.paste(solid.convert('RGB'), ((w - nw) // 2, (h - nh) // 2))
    return tile


def crop_tile(img_arr: np.ndarray, bg: tuple[int, int, int], zoom: int = 4) -> Image.Image:
    """4x nearest-neighbour wrist-crop around the pivot on a solid bg."""
    px, py = int(PIVOT[0]), int(PIVOT[1])
    half = 15
    box = (px - half, py - half - 15, px + half, py + half + 15)  # 30x60: hand + wrist
    crop = Image.fromarray(img_arr, 'RGBA').crop(box)
    big = crop.resize((crop.width * zoom, crop.height * zoom), Image.Resampling.NEAREST)
    solid = Image.new('RGBA', big.size, bg + (255,))
    solid.alpha_composite(big)
    return solid.convert('RGB')


def build_qa_sheet(orig_wave: np.ndarray, orig_wave_b: np.ndarray,
                   f01: np.ndarray, f02: np.ndarray, f03: np.ndarray,
                   out_path: Path) -> None:
    tile_w, tile_h, gap, gutter = 132, 176, 12, 96
    label_h, title_h = 22, 30
    crop_w = 120
    row1_y = title_h + 8
    row2_y = row1_y + label_h + tile_h + gap + 6
    sheet_h = row2_y + label_h + tile_h + 14
    x3 = gutter + 3 * (tile_w + gap)
    cell_w = crop_w * 2 + 6
    sheet_w = max(gutter + 5 * (tile_w + gap) + gap, x3 + 2 * cell_w + gap + gutter)

    sheet = Image.new('RGB', (sheet_w, sheet_h), (232, 226, 214))
    draw = ImageDraw.Draw(sheet)
    f_title, f_label = load_font(15), load_font(11)

    draw.text((gutter, 6),
              '007b batch 21 - locked-body wrist wave QA (body locked to waveB master)',
              fill=(52, 46, 38), font=f_title)

    # Row 1 on light bg: originals + the three new frames.
    row1 = [
        ('orig wave (mismatched)', orig_wave),
        ('orig waveB (master)', orig_wave_b),
        ('wave01 (+14 deg)', f01),
        ('wave02 (0 deg)', f02),
        ('wave03 (-14 deg)', f03),
    ]
    for i, (label, arr) in enumerate(row1):
        x = gutter + i * (tile_w + gap)
        draw.text((x + 2, row1_y), label, fill=(52, 46, 38), font=f_label)
        sheet.paste(sprite_tile(arr, LIGHT_BG, tile_w, tile_h), (x, row1_y + label_h))
        draw.rectangle([x - 1, row1_y + label_h - 1, x + tile_w, row1_y + label_h + tile_h],
                       outline=(180, 172, 156))

    # Row 2 on dark bg: new frames + 4x wrist-cuff crops (light beside dark).
    row2 = [('wave01', f01), ('wave02', f02), ('wave03', f03)]
    for i, (label, arr) in enumerate(row2):
        x = gutter + i * (tile_w + gap)
        draw.text((x + 2, row2_y), label, fill=(52, 46, 38), font=f_label)
        sheet.paste(sprite_tile(arr, DARK_BG, tile_w, tile_h), (x, row2_y + label_h))
        draw.rectangle([x - 1, row2_y + label_h - 1, x + tile_w, row2_y + label_h + tile_h],
                       outline=(70, 80, 104))

    crops = [('wave01 wrist x4 (L | D)', f01), ('wave03 wrist x4 (L | D)', f03)]
    for i, (label, arr) in enumerate(crops):
        x = x3 + i * (cell_w + gap)
        draw.text((x + 2, row2_y), label, fill=(52, 46, 38), font=f_label)
        y = row2_y + label_h + (tile_h - 240) // 2
        sheet.paste(crop_tile(arr, LIGHT_BG), (x, y))
        sheet.paste(crop_tile(arr, DARK_BG), (x + crop_w + 6, y))
        draw.rectangle([x - 1, y - 1, x + cell_w, y + 240], outline=(70, 80, 104))

    out_path.parent.mkdir(parents=True, exist_ok=True)
    sheet.save(out_path)


def main() -> None:
    BACKUP_DIR.mkdir(parents=True, exist_ok=True)
    OUT_DIR.mkdir(parents=True, exist_ok=True)

    # 1. One-time backup of the current public sprites (idempotent guard).
    for name in ('wave', 'waveB'):
        src = MASCOT_DIR / f'{name}.webp'
        dst = BACKUP_DIR / f'{name}.webp'
        if not dst.exists():
            shutil.copyfile(src, dst)
            print(f'backup created: {dst}')
        else:
            print(f'backup exists (kept): {dst}')

    # 2. Locked master body.
    master = load_rgba(BACKUP_DIR / 'waveB.webp')
    orig_wave = load_rgba(BACKUP_DIR / 'wave.webp')

    alpha = master[:, :, 3]
    hand_mask = np.zeros_like(alpha, dtype=bool)
    hand_mask[:HAND_CUT_Y + 1, :HAND_MAX_X + 1] = alpha[:HAND_CUT_Y + 1, :HAND_MAX_X + 1] > 0
    overlap_mask = np.zeros_like(alpha, dtype=bool)
    overlap_mask[OVL_Y0:OVL_Y1, :OVL_MAX_X + 1] = alpha[OVL_Y0:OVL_Y1, :OVL_MAX_X + 1] > 0
    ys, xs = np.where(hand_mask)
    oys, oxs = np.where(overlap_mask)
    wrist_rows = master[92:96, 0:ROI_MAX_X, 3] > 100
    wrist_xs = np.where(wrist_rows.any(axis=0))[0]
    print(f'\nmeasured hand bbox: x {xs.min()}..{xs.max()}  y {ys.min()}..{ys.max()}  '
          f'({int(hand_mask.sum())} px)')
    print(f'wrist overlap layer: x {oxs.min()}..{oxs.max()}  y {oys.min()}..{oys.max()}  '
          f'({int(overlap_mask.sum())} px, rotated with the hand)')
    print(f'junction cut line: y = {HAND_CUT_Y + 1}; wrist pinch x '
          f'{wrist_xs.min()}..{wrist_xs.max()}')
    print(f'pivot (px, py) = ({PIVOT[0]:.1f}, {PIVOT[1]:.1f})')

    # 3. Build the tilted frames. PIL rotates counter-clockwise for positive
    #    angles, so the inward (toward-head, top tips right) tilt is -14.
    f01 = build_frame(master, -ANGLE_INWARD_DEG)   # +14 deg inward
    f03 = build_frame(master, -ANGLE_OUTWARD_DEG)  # -14 deg outward
    f02 = master                                   # 0 deg = exact master

    # Direction sanity: inward tips the hand centroid toward the head (right).
    c0 = hand_centroid_x(f02)
    c_in, c_out = hand_centroid_x(f01), hand_centroid_x(f03)
    print(f'hand centroid x: master {c0:.1f} -> inward {c_in:.1f}, outward {c_out:.1f}')
    assert c_in > c0 + 0.5, 'inward tilt must move the hand toward the head (+x)'
    assert c_out < c0 - 0.5, 'outward tilt must move the hand away from the head (-x)'

    # Rotated hand stays inside the strict ROI (gate: outside must be 0-diff).
    for tag, arr in (('wave01', f01), ('wave03', f03)):
        m = np.zeros_like(alpha, dtype=bool)
        m[:ROI_MAX_Y, :ROI_MAX_X] = True
        changed = (arr != f02).any(axis=2) & m
        cys, cxs = np.where(changed)
        print(f'{tag} changed px inside ROI: {int(changed.sum())} '
              f'(x {cxs.min()}..{cxs.max()}, y {cys.min()}..{cys.max()})')
        assert cxs.max() < ROI_MAX_X and cys.max() < ROI_MAX_Y, \
            f'{tag}: edits escaped the ROI'

    # 4. Encode. wave02 is the locked master itself; wave01/03
    #    bytes are shared with wave.webp/waveB.webp (identical pixel content).
    modes: dict[str, str] = {}
    modes['wave01.webp / wave.webp (+14)'] = encode(f01, MASCOT_DIR / 'wave01.webp', SEQ_BUDGET_EACH)
    shutil.copyfile(MASCOT_DIR / 'wave01.webp', MASCOT_DIR / 'wave.webp')
    modes['wave02.webp (0)'] = encode(f02, MASCOT_DIR / 'wave02.webp', SEQ_BUDGET_EACH)
    modes['wave03.webp / waveB.webp (-14)'] = encode(f03, MASCOT_DIR / 'wave03.webp', SEQ_BUDGET_EACH)
    shutil.copyfile(MASCOT_DIR / 'wave03.webp', MASCOT_DIR / 'waveB.webp')

    # 5. Quantitative gates.
    print('\noutput files:')
    outputs = ['wave.webp', 'waveB.webp', 'wave01.webp', 'wave02.webp', 'wave03.webp']
    for name in outputs:
        p = MASCOT_DIR / name
        with Image.open(p) as im:
            size = im.size
        n = p.stat().st_size
        print(f'  {name:13s} {size[0]}x{size[1]}  {n:6d} B')
        assert size == (CANVAS_W, CANVAS_H), f'{name}: bad dimensions {size}'
        assert 1_000 < n <= POSE_BUDGET_EACH, f'{name}: {n} B outside (1000, {POSE_BUDGET_EACH}]'
    print(f'  encode modes: {modes}')

    pose_total = sum((MASCOT_DIR / f'{p}.webp').stat().st_size for p in POSE_IDS)
    print(f'\n26 MASCOT_POSES total: {pose_total} B '
          f'({pose_total / 1024:.1f} KB / budget {POSES_TOTAL_BUDGET} B)')
    assert pose_total <= POSES_TOTAL_BUDGET, '26-pose byte budget exceeded'

    # In-memory lock: body outside the ROI is bit-identical across the cycle.
    d12 = max_diff_outside_roi(f01, f02)
    d32 = max_diff_outside_roi(f03, f02)
    d13 = max_diff_outside_roi(f01, f03)
    n12 = changed_px_outside_roi(f01, f02)
    n32 = changed_px_outside_roi(f03, f02)
    n13 = changed_px_outside_roi(f01, f03)
    print(f'in_memory_max_body_diff outside ROI: 01v02={d12} (changed {n12}px), '
          f'03v02={d32} (changed {n32}px), 01v03={d13} (changed {n13}px)')
    assert d12 == 0 and d32 == 0 and d13 == 0, 'in-memory body lock failed'

    # Decoded (post-WebP) body lock: lossy encodes quantize independently, so
    # this is informational (the in-memory guarantee above is the hard gate).
    dec01, dec02, dec03 = (
        np.roll(load_rgba(MASCOT_DIR / f'{n}.webp'), -ALIGN_DX, axis=1)
        for n in ('wave01', 'wave02', 'wave03')
    )
    print(f'decoded webp_max_body_diff outside ROI: 01v02={max_diff_outside_roi(dec01, dec02)}, '
          f'03v02={max_diff_outside_roi(dec03, dec02)}, '
          f'01v03={max_diff_outside_roi(dec01, dec03)}')
    print(f'decoded changed px outside ROI: 01v02={changed_px_outside_roi(dec01, dec02)}, '
          f'03v02={changed_px_outside_roi(dec03, dec02)}')

    # 6. QA contact sheet.
    qa = OUT_DIR / 'wave-qa-sheet.png'
    build_qa_sheet(orig_wave, master, f01, f02, f03, qa)
    print(f'\nQA sheet: {qa}')
    print('OK: all wave frames rebuilt from the locked waveB body.')


if __name__ == '__main__':
    main()
