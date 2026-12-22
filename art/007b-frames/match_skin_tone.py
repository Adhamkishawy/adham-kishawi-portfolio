"""Non-destructive skin-tone harmonization for the painted companion (007b, batch 15).

The painted sprites drift between pale cream and darker reddish tan across the
sit / stand / fall transitions (measured worst: sitFloorLaptopA dL=-9.5 dRB=+15.1,
fall01 dRB=+17.7, fall07 dL=+5.8 dRB=-2.8). This script measures each sprite's
painted skin (face, neck, ears, hands/wrists) as a soft-weighted CIE LAB mean and
gently shifts ONLY skin-tone pixels toward idle.webp's exact skin mean --
preserving shading, watercolor texture, charcoal ink, beige jacket, white henley,
hair, lips, eyebrows, sunglasses, trousers and shoes.

NON-DESTRUCTIVE: public/studio/mascot/*.webp are read-only inputs. Harmonized
copies land in art/007b-frames/out-skin/ for orchestrator review; nothing in
public/ (or src/, tests/, messages/) is touched.

Outputs:
  - art/007b-frames/out-skin/<name>.webp  (240x320 RGBA, lossless=False q=88 method=6)
  - art/007b-frames/out-skin/skin_match_report.json
  - art/007b-frames/out-skin/skin-before-after.png (BEFORE row / AFTER row proof sheet)

Pillow + NumPy only; sRGB <-> CIE LAB (D65) implemented below in pure NumPy.
"""

from __future__ import annotations

import json
import shutil
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw

from process_walk import load_font

HERE = Path(__file__).resolve().parent
OUT_DIR = HERE / 'out-skin'
MASCOT_DIR = HERE.resolve().parents[1] / 'public' / 'studio' / 'mascot'

CANVAS_W, CANVAS_H = 240, 320
REF = 'idle'

# Base sprites that transition with 007b actions (16) ...
BASE_SPRITES = [
    'sitLaptop', 'sitCoffee', 'sitBook', 'sitFloorLaptopA', 'sitFloorLaptopB',
    'sitFloorCoffee', 'sitFloorBookA', 'sitFloorBookB', 'crouchDown',
    'fallOnFloor', 'getUpPush', 'dustOff', 'dustOffB', 'angry', 'jumpFall',
    'grabbed',
]
# ... plus all 33 promoted 007b action WebPs.
ACTION_SPRITES = (
    [f'walk{i:02d}' for i in range(1, 9)]
    + [f'sitCard{i:02d}' for i in range(1, 4)]
    + [f'sitFloor{i:02d}' for i in range(1, 4)]
    + [f'jump{i:02d}' for i in range(1, 6)]
    + [f'fall{i:02d}' for i in range(1, 9)]
    + ['fall01b', 'fall02b', 'fall03b', 'fall04b', 'fall06b', 'fall07b']
)
SPRITES = BASE_SPRITES + ACTION_SPRITES  # 49; REF is handled separately

# Proof-sheet face crops (BEFORE row on top, AFTER row underneath).
PROOF_FACE = [
    'idle', 'sitLaptop', 'sitCard01', 'sitCard03', 'sitFloor01', 'sitFloor02',
    'sitFloor03', 'sitFloorLaptopA', 'jump01', 'jump02', 'fallOnFloor',
    'fall01', 'fall01b', 'fall02', 'fall02b', 'fall03', 'fall04b', 'fall05',
    'fall07', 'fall07b', 'fall08',
]
PROOF_FULL = ['sitFloorLaptopA', 'fall01']  # full-body jacket/henley leak check
CALIBRATION = ['idle', 'sitFloorLaptopA', 'fall01', 'fall07']  # mask-tuning refs

STRENGTH = 0.85                 # gentle blended shift
CLAMPS = (7.5, 8.5, 7.5)        # max |dL|, |da|, |db|
SKIP_TOL = (1.2, 1.0, 1.2)      # skip shifting below these |d| values
ALPHA_MIN = 64                  # anti-halo clamp (mask is only built above this)
MIN_BYTES, MAX_BYTES = 1_000, 18_000
CREAM = (247, 243, 234)         # #F7F3EA proof-sheet paper

# ---------------------------------------------------------------- sRGB <-> LAB

_SRGB_TO_XYZ = np.array([
    [0.4124564, 0.3575761, 0.1804375],
    [0.2126729, 0.7151522, 0.0721750],
    [0.0193339, 0.1191920, 0.9503041],
], dtype=np.float32)
_XYZ_TO_SRGB = np.array([
    [3.2404542, -1.5371385, -0.4985314],
    [-0.9692660, 1.8760108, 0.0415560],
    [0.0556434, -0.2040259, 1.0572252],
], dtype=np.float32)
_WHITE_D65 = np.array([0.95047, 1.0, 1.08883], dtype=np.float32)
_DELTA = 6.0 / 29.0


def srgb_to_lab(rgb_u8: np.ndarray) -> np.ndarray:
    """(H,W,3) uint8 sRGB -> (H,W,3) float32 CIE LAB (D65, L 0..100, a/b -128..127)."""
    c = rgb_u8.astype(np.float32) / 255.0
    lin = np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)
    xyz = lin @ _SRGB_TO_XYZ.T
    t = xyz / _WHITE_D65
    f = np.where(t > _DELTA ** 3, np.cbrt(t), t / (3.0 * _DELTA * _DELTA) + 4.0 / 29.0)
    L = 116.0 * f[..., 1] - 16.0
    a = 500.0 * (f[..., 0] - f[..., 1])
    b = 200.0 * (f[..., 1] - f[..., 2])
    return np.stack([L, a, b], axis=-1)


def lab_to_srgb(lab: np.ndarray) -> np.ndarray:
    """(H,W,3) LAB -> float32 sRGB in 0..255 (clamped)."""
    fy = (lab[..., 0] + 16.0) / 116.0
    fx = fy + lab[..., 1] / 500.0
    fz = fy - lab[..., 2] / 200.0

    def f_inv(f: np.ndarray) -> np.ndarray:
        return np.where(f > _DELTA, f ** 3, 3.0 * _DELTA * _DELTA * (f - 4.0 / 29.0))

    xyz = np.stack([f_inv(fx), f_inv(fy), f_inv(fz)], axis=-1) * _WHITE_D65
    lin = np.maximum(xyz @ _XYZ_TO_SRGB.T, 0.0)
    srgb = np.where(lin <= 0.0031308, lin * 12.92, 1.055 * lin ** (1.0 / 2.4) - 0.055)
    return np.clip(srgb * 255.0, 0.0, 255.0)


def smoothstep(e0: float, e1: float, x: np.ndarray) -> np.ndarray:
    """GLSL-style smoothstep; e1 < e0 gives a descending ramp (used for L upper edge)."""
    t = np.clip((x - e0) / (e1 - e0), 0.0, 1.0)
    return (t * t * (3.0 - 2.0 * t)).astype(np.float32)


# ------------------------------------------------------------------- analysis

def analyze(rgba: np.ndarray) -> dict:
    """Skin mask + geometry for one 240x320 RGBA sprite.

    Soft continuous weight w in [0, 1]:
      w_a  = smoothstep(7.5, 13.5, a)   real tan/peach skin a ~ 10..24; beige jacket a ~ 1..7
      w_rb = smoothstep(48, 62, R-B)    rejects white henley (rb < 20) and pale beige jacket (35..50)
      w_l  = smoothstep(42, 56, L) * smoothstep(90, 82, L)   rejects ink/hair/brows/trousers and cream highlights
      w_b  = smoothstep(14, 22, b)      rejects cool/neutral grays
      anti-halo clamp: w = 0 where alpha < 64
    """
    alpha = rgba[:, :, 3]
    rgbf = rgba[:, :, :3].astype(np.float32)
    lab = srgb_to_lab(rgba[:, :, :3])
    L, A, B = lab[..., 0], lab[..., 1], lab[..., 2]
    rb = rgbf[..., 0] - rgbf[..., 2]
    w = (
        smoothstep(7.5, 13.5, A)
        * smoothstep(48.0, 62.0, rb)
        * smoothstep(42.0, 56.0, L)
        * smoothstep(90.0, 82.0, L)
        * smoothstep(14.0, 22.0, B)
    )
    w = np.where(alpha >= ALPHA_MIN, w, 0.0).astype(np.float32)
    ys = np.where(alpha > 16)[0]
    y0, y1 = int(ys.min()), int(ys.max())
    return {'w': w, 'lab': lab, 'rgbf': rgbf, 'rb': rb, 'alpha': alpha,
            'y0': y0, 'h': y1 - y0 + 1}


def band_slice(a: dict, lo: float, hi: float) -> slice:
    b0 = a['y0'] + max(1, int(a['h'] * lo))
    b1 = a['y0'] + max(b0 - a['y0'] + 1, int(a['h'] * hi))
    return slice(b0, min(CANVAS_H, b1))


def measure_skin(a: dict, lo: float, hi: float) -> tuple[dict, str]:
    """w-weighted mean (L, a, b, RGB) over w > 0.5 pixels inside the y-band."""
    band = band_slice(a, lo, hi)
    sel = a['w'][band] > 0.5
    region = 'band'
    if int(sel.sum()) < 25:  # head not in the band (deep crouch, tumble) -> full body
        sel = a['w'] > 0.5
        region = 'fullbody'
        lab_band, rgb_band = a['lab'], a['rgbf']
        w_band = a['w']
    else:
        lab_band, rgb_band = a['lab'][band], a['rgbf'][band]
        w_band = a['w'][band]
    n = int(sel.sum())
    if n == 0:
        return {'L': None, 'a': None, 'b': None, 'rgb': None, 'skinPx': 0}, region
    ww = w_band[sel]
    lab_sel = lab_band[sel]
    rgb_sel = rgb_band[sel]
    mean = {
        'L': float((lab_sel[:, 0] * ww).sum() / ww.sum()),
        'a': float((lab_sel[:, 1] * ww).sum() / ww.sum()),
        'b': float((lab_sel[:, 2] * ww).sum() / ww.sum()),
        'rgb': [round(float((rgb_sel[:, ch] * ww).sum() / ww.sum()), 1) for ch in range(3)],
        'skinPx': n,
    }
    return mean, region


def jacket_leak(a: dict) -> dict:
    """Safety metric: mask weight landing on beige-jacket pixels below the neck.

    Jacket candidates (measured on the painted sprites): a ~ 1..7, rb ~ 28..52,
    L ~ 45..90. Real skin sits at a ~ 10..24 and rb ~ 63..86, so any leak here
    means the mask is too loose.
    """
    t0 = a['y0'] + int(a['h'] * 0.34)
    t1 = min(CANVAS_H, a['y0'] + int(a['h'] * 0.80))
    if t1 <= t0:
        return {'jacketPx': 0, 'leakedPx': 0, 'meanW': 0.0}
    Ac = a['lab'][t0:t1, :, 1]
    Lc = a['lab'][t0:t1, :, 0]
    rbc = a['rb'][t0:t1]
    jacket = (
        (Ac >= 0.5) & (Ac <= 7.0) & (rbc >= 28.0) & (rbc <= 52.0)
        & (Lc >= 45.0) & (Lc <= 90.0) & (a['alpha'][t0:t1] >= ALPHA_MIN)
    )
    n = int(jacket.sum())
    if n == 0:
        return {'jacketPx': 0, 'leakedPx': 0, 'meanW': 0.0}
    wj = a['w'][t0:t1][jacket]
    return {'jacketPx': n, 'leakedPx': int((wj > 0.2).sum()),
            'meanW': round(float(wj.mean()), 4)}


def harmonize(rgba: np.ndarray, a: dict, delta: tuple[float, float, float]) -> np.ndarray:
    """Gentle blended LAB shift across all w > 0 pixels; alpha stays byte-identical."""
    shift = a['w'][..., None] * np.array(
        [STRENGTH * delta[0], STRENGTH * delta[1], STRENGTH * delta[2]],
        dtype=np.float32)
    rgb_new = lab_to_srgb(a['lab'] + shift)
    apply = a['w'] > 0
    rgb_out = rgba[:, :, :3].copy()
    rgb_out[apply] = np.rint(rgb_new[apply]).astype(np.uint8)
    return np.dstack([rgb_out, rgba[:, :, 3]])


def load(name: str) -> Image.Image:
    img = Image.open(MASCOT_DIR / f'{name}.webp').convert('RGBA')
    assert img.size == (CANVAS_W, CANVAS_H), f'{name}: expected 240x320, got {img.size}'
    return img


# --------------------------------------------------------------- proof sheet

def face_crop_box(a: dict) -> tuple[int, int, int, int]:
    """Tight box around the head-band skin (computed on BEFORE, reused on AFTER)."""
    top = max(0, a['y0'] - 2)
    bot = min(CANVAS_H, a['y0'] + max(4, int(0.42 * a['h'])))
    band = a['w'][top:bot] > 0.3
    if int(band.sum()) >= 10:
        ys, xs = np.where(band)
        x0, x1 = int(xs.min()), int(xs.max())
        y0, y1 = int(ys.min()) + top, int(ys.max()) + top
        pad = 14
        x0, x1 = max(0, x0 - pad), min(CANVAS_W - 1, x1 + pad)
        y0, y1 = max(0, y0 - pad), min(CANVAS_H - 1, y1 + pad)
        return (x0, y0, x1 + 1, y1 + 1)
    return (0, top, CANVAS_W, bot)  # fallback: full-width head band


def full_crop_box(a: dict) -> tuple[int, int, int, int]:
    ys, xs = np.where(a['alpha'] > 16)
    pad = 6
    x0, x1 = max(0, int(xs.min()) - pad), min(CANVAS_W, int(xs.max()) + 1 + pad)
    y0, y1 = max(0, int(ys.min()) - pad), min(CANVAS_H, int(ys.max()) + 1 + pad)
    return (x0, y0, x1, y1)


def render_tile(img: Image.Image, box: tuple[int, int, int, int], size: int = 168) -> Image.Image:
    crop = img.crop(box)
    s = min(size / crop.width, size / crop.height)
    nw = max(1, int(round(crop.width * s)))
    nh = max(1, int(round(crop.height * s)))
    resized = crop.resize((nw, nh), Image.Resampling.LANCZOS)
    tile = Image.new('RGBA', (size, size), CREAM + (255,))
    tile.paste(resized, ((size - nw) // 2, (size - nh) // 2), resized)
    return tile.convert('RGB')


def build_proof_sheet(columns: list[tuple[str, tuple[int, int, int, int], Image.Image, Image.Image]],
                      out_path: Path) -> None:
    """BEFORE row on top, AFTER row underneath, on #F7F3EA cream paper."""
    tile, gap, gutter = 168, 10, 88
    label_h, title_h = 24, 34
    sheet_w = gutter + len(columns) * (tile + gap) + gap
    sheet_h = title_h + label_h + 2 * (tile + gap) + 6
    canvas = Image.new('RGB', (sheet_w, sheet_h), (232, 226, 214))
    draw = ImageDraw.Draw(canvas)
    f_title, f_col, f_row = load_font(15), load_font(11), load_font(13)
    draw.text((gutter + 2, 8),
              '007b skin-tone harmonization - BEFORE (top row) vs AFTER (bottom row) - reference: idle.webp',
              fill=(52, 46, 38), font=f_title)
    for col, (label, _box, before, after) in enumerate(columns):
        cx = gutter + col * (tile + gap)
        draw.text((cx + 2, title_h + 4), label, fill=(52, 46, 38), font=f_col)
        canvas.paste(render_tile(before, _box), (cx, title_h + label_h))
        canvas.paste(render_tile(after, _box), (cx, title_h + label_h + tile + gap))
    for row, text in enumerate(('BEFORE', 'AFTER')):
        ry = title_h + label_h + row * (tile + gap) + tile // 2 - 8
        draw.text((6, ry), text, fill=(120, 44, 36) if row else (36, 60, 120), font=f_row)
    canvas.save(out_path)


# ----------------------------------------------------------------------- main

def main() -> None:
    OUT_DIR.mkdir(parents=True, exist_ok=True)

    # Reference: idle.webp skin mean from the upper head band (w > 0.5, w-weighted).
    ref_img = load(REF)
    ref_arr = np.array(ref_img)
    ref_a = analyze(ref_arr)
    ref_mean, ref_region = measure_skin(ref_a, 0.06, 0.30)
    assert ref_mean['skinPx'] >= 25, f'reference {REF}: only {ref_mean["skinPx"]} skin px found'
    ref_jacket = jacket_leak(ref_a)
    print(f'REFERENCE {REF}: region={ref_region} skinPx={ref_mean["skinPx"]} '
          f'L={ref_mean["L"]:.2f} a={ref_mean["a"]:.2f} b={ref_mean["b"]:.2f} '
          f'rgb={ref_mean["rgb"]} jacketLeak={ref_jacket}')

    entries: list[dict] = []
    before_imgs: dict[str, Image.Image] = {REF: ref_img}
    after_imgs: dict[str, Image.Image] = {}
    boxes: dict[str, tuple[int, int, int, int]] = {}
    failures: list[str] = []

    for name in [REF] + SPRITES:
        img = before_imgs.get(name) or load(name)
        before_imgs[name] = img
        arr = np.array(img)
        a = analyze(arr)

        # LAB roundtrip guard on opaque pixels (float32 pipeline sanity).
        rt = lab_to_srgb(srgb_to_lab(arr[:, :, :3]))
        rt_err = float(np.abs(rt[arr[:, :, 3] >= ALPHA_MIN]
                              - arr[:, :, :3][arr[:, :, 3] >= ALPHA_MIN].astype(np.float32)).max())
        assert rt_err <= 1.0, f'{name}: LAB roundtrip error {rt_err:.2f} > 1.0'

        mean, region = measure_skin(a, 0.05, 0.34)
        jacket = jacket_leak(a)
        out_file = OUT_DIR / f'{name}.webp'

        entry = {'id': name, 'region': region, 'skinPx': mean['skinPx'],
                 'jacketLeakCheck': jacket}
        if name == REF or mean['skinPx'] == 0:
            status = 'reference' if name == REF else 'no-skin'
            shutil.copyfile(MASCOT_DIR / f'{name}.webp', out_file)  # byte-identical
            entry.update({'status': status, 'before': mean, 'after': mean,
                          'delta': {'dL': 0.0, 'da': 0.0, 'db': 0.0,
                                    'applied': [0.0, 0.0, 0.0]},
                          'residual': {'dL': 0.0, 'da': 0.0, 'db': 0.0}})
        else:
            dL = float(np.clip(ref_mean['L'] - mean['L'], -CLAMPS[0], CLAMPS[0]))
            da = float(np.clip(ref_mean['a'] - mean['a'], -CLAMPS[1], CLAMPS[1]))
            db = float(np.clip(ref_mean['b'] - mean['b'], -CLAMPS[2], CLAMPS[2]))
            if abs(dL) < SKIP_TOL[0] and abs(da) < SKIP_TOL[1] and abs(db) < SKIP_TOL[2]:
                status = 'skipped'
                shutil.copyfile(MASCOT_DIR / f'{name}.webp', out_file)  # byte-identical
            else:
                status = 'shifted'
                out_arr = harmonize(arr, a, (dL, da, db))
                changed = int(((out_arr[:, :, :3] != arr[:, :, :3]).any(axis=2)).sum())
                entry['changedPx'] = changed
                Image.fromarray(out_arr, 'RGBA').save(
                    out_file, 'WEBP', lossless=False, quality=88, method=6)
            entry.update({'status': status, 'before': mean,
                          'delta': {'dL': round(dL, 2), 'da': round(da, 2),
                                    'db': round(db, 2),
                                    'applied': [round(STRENGTH * dL, 2),
                                                round(STRENGTH * da, 2),
                                                round(STRENGTH * db, 2)]}})

        # Verify the written file: dims, byte size, alpha fidelity, after-drift.
        out_img = Image.open(out_file).convert('RGBA')
        assert out_img.size == (CANVAS_W, CANVAS_H), f'{name}: output size {out_img.size}'
        out_arr = np.array(out_img)
        alpha_diff = int(np.abs(out_arr[:, :, 3].astype(int)
                                - arr[:, :, 3].astype(int)).max())
        nbytes = out_file.stat().st_size
        after_a = analyze(out_arr)
        after_mean, _ = measure_skin(after_a, 0.05, 0.34)
        resid = {
            'dL': round(ref_mean['L'] - after_mean['L'], 2) if after_mean['L'] is not None else None,
            'da': round(ref_mean['a'] - after_mean['a'], 2) if after_mean['a'] is not None else None,
            'db': round(ref_mean['b'] - after_mean['b'], 2) if after_mean['b'] is not None else None,
        }
        entry['after'] = after_mean if after_mean['L'] is not None else mean
        entry['residual'] = resid
        entry['bytes'] = nbytes
        entry['alphaMaxDiff'] = alpha_diff
        entries.append(entry)
        after_imgs[name] = out_img
        boxes[name] = face_crop_box(a)
        boxes[f'{name}#full'] = full_crop_box(a)

        if nbytes < MIN_BYTES or nbytes >= MAX_BYTES:
            failures.append(f'{name}: bytes={nbytes} outside [{MIN_BYTES},{MAX_BYTES})')
        if alpha_diff > 2:
            failures.append(f'{name}: alphaMaxDiff={alpha_diff} > 2')

    # Drift gates: every shifted sprite must land within 2.0 LAB of the reference.
    for e in entries:
        if e['status'] == 'shifted':
            r = e['residual']
            if abs(r['dL']) > 2.0 or abs(r['da']) > 2.0 or abs(r['db']) > 2.0:
                failures.append(f'{e["id"]}: residual {r} exceeds 2.0')

    # Mask-tightness gate on the calibration sprites (jacket mean weight < 0.05).
    for e in entries:
        if e['id'] in CALIBRATION and e['jacketLeakCheck']['meanW'] >= 0.05:
            failures.append(f'{e["id"]}: jacket leak meanW={e["jacketLeakCheck"]["meanW"]} >= 0.05')

    # ---------------------------------------------------------------- report
    report = {
        'generatedBy': 'art/007b-frames/match_skin_tone.py',
        'reference': {'id': REF, 'region': ref_region, **ref_mean,
                      'jacketLeakCheck': ref_jacket},
        'mask': {'aBand': [7.5, 13.5], 'rbBand': [48.0, 62.0],
                 'lLoBand': [42.0, 56.0], 'lHiBand': [82.0, 90.0],
                 'bBand': [14.0, 22.0], 'alphaMin': ALPHA_MIN,
                 'weighting': 'w-weighted mean over w > 0.5 pixels'},
        'strength': STRENGTH, 'clamps': list(CLAMPS), 'skipTolerance': list(SKIP_TOL),
        'sprites': entries,
    }
    (OUT_DIR / 'skin_match_report.json').write_text(
        json.dumps(report, indent=2), encoding='utf-8')

    # Console drift table.
    print(f'\n{"id":16s} {"status":9s} {"before L/a/b":21s} {"after L/a/b":21s} '
          f'{"applied dL/da/db":19s} {"resid L/a/b":16s} {"skinPx":7s} jktW')
    for e in entries:
        b, af = e['before'], e['after']
        d, r = e['delta'], e['residual']
        print(f'{e["id"]:16s} {e["status"]:9s} '
              f'{b["L"]:6.1f} {b["a"]:6.1f} {b["b"]:6.1f}   '
              f'{af["L"]:6.1f} {af["a"]:6.1f} {af["b"]:6.1f}   '
              f'{d["applied"][0]:+5.1f} {d["applied"][1]:+5.1f} {d["applied"][2]:+5.1f}   '
              f'{r["dL"]:+5.1f} {r["da"]:+5.1f} {r["db"]:+5.1f}   '
              f'{e["skinPx"]:7d} {e["jacketLeakCheck"]["meanW"]:.3f}')

    # Proof sheet: 21 tight face crops + full-body jacket/henley leak tiles.
    columns = []
    for name in PROOF_FACE:
        columns.append((name, boxes[name], before_imgs[name] if name in before_imgs else load(name),
                        after_imgs[name]))
    for name in PROOF_FULL:
        columns.append((f'FULL {name}', boxes[f'{name}#full'],
                        before_imgs[name] if name in before_imgs else load(name),
                        after_imgs[name]))
    build_proof_sheet(columns, OUT_DIR / 'skin-before-after.png')

    shifted = sum(1 for e in entries if e['status'] == 'shifted')
    skipped = sum(1 for e in entries if e['status'] == 'skipped')
    total_kb = sum(e['bytes'] for e in entries) / 1024
    print(f'\nTOTAL: {len(entries)} WebPs ({shifted} shifted, {skipped} skipped, '
          f'1 reference) = {total_kb:.1f} KB in {OUT_DIR}')
    print(f'Report: {OUT_DIR / "skin_match_report.json"}')
    print(f'Proof sheet: {OUT_DIR / "skin-before-after.png"}')
    if failures:
        print(f'QA GATE FAILED: {failures}', file=sys.stderr)
        sys.exit(1)
    print('QA GATE PASSED: sizes, alpha fidelity, drift <= 2.0, jacket leak < 0.05.')


if __name__ == '__main__':
    main()
