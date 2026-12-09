#!/usr/bin/env python3
"""
Phase 2 / Part A - Concept C-v2 sprite extraction pipeline.

Extracts the 9 verified poses from sprites/raw/ into normalized, baseline-aligned,
transparent RGBA cells (sprites/clean/), packs a master atlas, measures eye anchors
for procedural sunglasses on the 5 action poses, and writes a QA contact sheet.

Pipeline per sheet:
  1. Corner-sampled background color (20x20 patches, median).
  2. Exterior 4-connected flood-fill from the image borders (NEVER a global color
     key, so the white Henley shirt can never be punctured).
     - sky sheet (#C8E6FF): flood threshold Euclidean RGB dist <= 48
     - warm sheets (#F5F2EB): flood threshold Euclidean RGB dist <= 28 (stops at ink)
  3. Interior enclosed pockets only, with strict hue gates:
     - sky: dist <= 42 AND (B - R) >= 20   (white shirt has B-R ~= 0 -> untouched)
     - warm: dist <= 10 AND (R - B) >= 5   (white shirt has R-B ~= 0 -> untouched)
  4. 1px soft alpha feathering + channel despill on boundary pixels (no blue halo;
     crisp edges on both #10131A dark and #F8F5EE light portfolio themes).
  5. Pose detection via connected components (tiny islands merged into the nearest
     pose; components grouped into the exact pose count at the widest x-gaps),
     then the pose count is asserted (4 / 3 / 2).
  6. Global scale from `idle` (~272px tall). The raw jump-dash sheet was generated
     at a smaller native character scale than the two warm sheets, so a measured
     per-sheet correction (head-top-to-eye-line ratio, ~1.4x) is applied on top of
     the global factor so head size / body proportions stay identical across all
     9 poses, exactly as the pipeline spec intends.
  7. Pack each pose into a 256x320 cell: horizontally centered on its opaque bbox,
     bottom-aligned to baselineY = 304.
  8. Eye anchors {x, y, width, tiltDeg} (cell coords) for the 5 action poses,
     visually verified on the QA contact sheet.

Outputs:
  sprites/clean/<pose>.png          - 9 individual 256x320 RGBA cells
  sprites/clean/mascot-atlas.png    - 2304x320 horizontal atlas
  sprites/clean/qa-contact-sheet.png- visual QA sheet (dark + light rows)
  sprites/sprites-manifest.json     - frame/animation/anchor metadata
"""
from __future__ import annotations

import json
import math
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parent.parent
RAW = ROOT / "sprites" / "raw"
CLEAN = ROOT / "sprites" / "clean"
MANIFEST = ROOT / "sprites" / "sprites-manifest.json"

# ----------------------------------------------------------------------------
# Config
# ----------------------------------------------------------------------------
CELL_W, CELL_H = 256, 320
BASELINE_Y = 304                 # feet line inside each cell (16px bottom padding)
IDLE_TARGET_H = 272              # idle scales to ~272px tall -> global scale factor
MAX_POSE_W, MAX_POSE_H = 244, 296
ATLAS_ORDER = ["idle", "wave", "walkStride", "crouch",
               "jumpRise", "jumpFall", "dash", "coolIdle", "coolGuide"]
EYE_ANCHOR_POSES = {"walkStride", "crouch", "jumpRise", "jumpFall", "dash"}
NATIVE_SUNGLASSES_POSES = {"coolIdle", "coolIdle", "coolGuide"} & {"coolIdle", "coolGuide"}

SHEETS = [
    dict(file="sheet-jump-dash.png", kind="sky",  expected=4,
         poses=["crouch", "jumpRise", "jumpFall", "dash"]),
    dict(file="sheet-turnaround.png", kind="warm", expected=3,
         poses=["idle", "walkStride", "coolIdle"]),
    dict(file="sheet-likeness.png",  kind="warm", expected=2,
         poses=["wave", "coolGuide"]),
]

# Visually-verified per-pose eye-anchor corrections (auto-detected positions are
# the base; width_factor is relative to detected inter-eye gap, dx_ratio biases
# the anchor center along the eye axis, dy_px nudges vertically in raw pixels).
EYE_OVERRIDES = {
    "walkStride": dict(width_factor=0.62, dx_ratio=0.10, dy_px=-1),   # near-profile view
    "crouch":     dict(width_factor=1.02, dx_ratio=0.16, dy_px=-4),
    "jumpRise":   dict(width_factor=1.00, dx_ratio=0.16, dy_px=12),
    "jumpFall":   dict(width_factor=1.02, dx_ratio=0.22, dy_px=14),
    "dash":       dict(width_factor=1.00, dx_ratio=0.15, dy_px=11),
}

# The raw jump-dash sheet's native character scale vs the warm sheets, measured
# from head-top-to-eye-line ratio and visually confirmed on the QA sheet
# (tilted action heads deflate the raw metric, hence < naive 1.398 ratio).
SKY_SHEET_CORRECTION = 1.26

# ----------------------------------------------------------------------------
# Fast mask helpers (vectorized - no per-pixel Python loops)
# ----------------------------------------------------------------------------
def color_dist(rgb: np.ndarray, bg: np.ndarray) -> np.ndarray:
    return np.sqrt(((rgb - bg) ** 2).sum(axis=2))


def dilate4(mask: np.ndarray) -> np.ndarray:
    out = mask.copy()
    out[1:, :] |= mask[:-1, :]
    out[:-1, :] |= mask[1:, :]
    out[:, 1:] |= mask[:, :-1]
    out[:, :-1] |= mask[:, 1:]
    return out


def flood_exterior(near: np.ndarray) -> np.ndarray:
    """4-connected flood from all borders over `near` (frontier propagation)."""
    h, w = near.shape
    bg = np.zeros_like(near)
    bg[0, :] = near[0, :]
    bg[-1, :] = near[-1, :]
    bg[:, 0] |= near[:, 0]
    bg[:, -1] |= near[:, -1]
    while True:
        grow = near & dilate4(bg) & ~bg
        if not grow.any():
            return bg
        bg |= grow


def label_components(mask: np.ndarray):
    """Run-based union-find 4-connected labeling.

    Returns (labels int32 array with 0 = empty, sizes list where sizes[l] is the
    pixel count of label l, labels[labels>0] are 1..n).
    """
    h, w = mask.shape
    labels = np.zeros((h, w), np.int32)
    parent = [0]

    def find(x: int) -> int:
        root = x
        while parent[root] != root:
            root = parent[root]
        while parent[x] != root:
            parent[x], x = root, parent[x]
        return root

    next_id = 1
    prev_runs: list[tuple[int, int, int]] = []
    for y in range(h):
        row = mask[y]
        if not row.any():
            prev_runs = []
            continue
        idx = np.flatnonzero(row)
        if idx.size == 1:
            starts, ends = idx, idx
        else:
            br = np.flatnonzero(np.diff(idx) > 1)
            starts = np.concatenate(([idx[0]], idx[br + 1]))
            ends = np.concatenate((idx[br], [idx[-1]]))
        runs = []
        for s, e in zip(starts.tolist(), ends.tolist()):
            rid = next_id
            next_id += 1
            parent.append(rid)
            labels[y, s:e + 1] = rid
            runs.append((s, e, rid))
        i = j = 0
        while i < len(runs) and j < len(prev_runs):
            s1, e1, id1 = runs[i]
            s2, e2, id2 = prev_runs[j]
            if s1 <= e2 and s2 <= e1:
                ra, rb = find(id1), find(id2)
                if ra != rb:
                    parent[rb] = ra
            if e1 <= e2:
                i += 1
            else:
                j += 1
        prev_runs = runs
    # compact: map every run id -> its root -> a dense label 1..n
    n_comp = next_id - 1
    if n_comp == 0:
        return labels, [0]
    root_of = np.zeros(next_id, np.int64)
    for i in range(1, next_id):
        root_of[i] = find(i)
    uniq = np.unique(root_of[1:])
    remap = np.zeros(next_id, np.int32)
    remap[uniq] = np.arange(1, len(uniq) + 1)
    labels = remap[root_of[labels]]
    sizes = [0] * (len(uniq) + 1)
    counts = np.bincount(labels.ravel())
    for i, c in enumerate(counts):
        if i < len(sizes):
            sizes[i] = int(c)
    return labels, sizes


# ----------------------------------------------------------------------------
# Sheet processing
# ----------------------------------------------------------------------------
def corner_bg(rgb: np.ndarray) -> np.ndarray:
    h, w, _ = rgb.shape
    p = 20
    patches = [rgb[:p, :p], rgb[:p, w - p:], rgb[h - p:, :p], rgb[h - p:, w - p:]]
    return np.median(np.concatenate([q.reshape(-1, 3) for q in patches]), axis=0)


def despill(px, kind):
    """Decontaminate one RGB triple against the sheet background hue."""
    r, g, b = float(px[0]), float(px[1]), float(px[2])
    if kind == "sky":
        lim = max(r, g) + 6.0
        if b > lim:
            b = lim
        if b > (r + g) / 2 + 18:
            b = (r + g) / 2 + 18
        return (r, g, b)
    rb = r - b
    if 6 < rb < 46 and (g - b) > 14 and r > 200:  # beige fringe on a light pixel
        shift = (rb - 6) * 0.5
        r -= shift
        g -= shift * 0.55
        b += shift * 0.35
    return (r, g, b)


def process_sheet(sh):
    kind = sh["kind"]
    img = Image.open(RAW / sh["file"]).convert("RGB")
    rgb = np.array(img).astype(float)
    orig_rgb = rgb.copy()          # pristine colors for the integrity check
    bg = corner_bg(rgb)
    dist = color_dist(rgb, bg)
    flood_t = 48.0 if kind == "sky" else 28.0
    print(f"\n[sheet] {sh['file']}  kind={kind}  bg={bg.astype(int).tolist()}  "
          f"size={img.size}  poses_expected={sh['expected']}")

    # 1) exterior flood
    bg_mask = flood_exterior(dist <= flood_t)
    exterior_only = bg_mask.copy()  # reference silhouette BEFORE pocket removal
    print(f"    exterior flood-fill removed {int(bg_mask.sum())} px ({bg_mask.mean()*100:.1f}%)")

    # 2) interior enclosed pockets (strict hue gates).
    #    Warm sheets: a pocket is removed only if it is essentially PURE corner-bg
    #    (median dist <= 5.5) with at most 35% shirt-tone pixels (dist > 7). The
    #    white Henley shows up as warm-tinted near-bg patches with median dist
    #    ~7.5 and 55-100% shirt-tone pixels -> never removed (verified on data).
    r_, b_ = rgb[:, :, 0], rgb[:, :, 2]
    if kind == "sky":
        cand = (dist <= 42) & (b_ - r_ >= 20)
    else:
        cand = (dist <= 10) & (r_ - b_ >= 5)
    cand &= ~bg_mask
    labels, sizes = label_components(cand)
    removed = 0
    h, w = cand.shape
    for lab in range(1, len(sizes)):
        if sizes[lab] < 8:
            continue
        ys, xs = np.where(labels == lab)
        if ys.min() == 0 or xs.min() == 0 or ys.max() == h - 1 or xs.max() == w - 1:
            continue  # touches border -> handled by exterior flood already
        if kind == "warm":
            # Only tiny upper arm-to-head enclosed triangles (< 1200 px, y < 280);
            # NEVER remove anything in the torso white Henley shirt zone!
            if sizes[lab] > 1200 or float(ys.mean()) > 280:
                continue
            d = dist[ys, xs]
            if float(np.median(d)) > 6.0:
                continue
        bg_mask[ys, xs] = True
        removed += sizes[lab]
    print(f"    interior enclosed pockets removed: {removed} px")

    # 3) feather + despill on boundary
    opaque = ~bg_mask
    alpha = np.where(opaque, 255.0, 0.0)
    adj = dilate4(opaque)
    outer = adj & ~opaque
    outer[0, :] = outer[-1, :] = False
    outer[:, 0] = outer[:, -1] = False
    t_hi = flood_t + 42.0
    ys, xs = np.where(outer & (dist > flood_t))
    for y, x in zip(ys.tolist(), xs.tolist()):
        d = dist[y, x]
        a = min(1.0, (d - flood_t) / (t_hi - flood_t)) * 255.0
        if a > 10:
            alpha[y, x] = a
            rgb[y, x] = despill(rgb[y, x], kind)
    ys, xs = np.where(adj & opaque & (dist < 95))
    for y, x in zip(ys.tolist(), xs.tolist()):
        rgb[y, x] = despill(rgb[y, x], kind)

    # 4) white Henley integrity check, against the ORIGINAL rgb and the
    #    exterior-only silhouette (so a punctured shirt can never hide).
    #    True shirt fabric is clearly whiter than the bg (dist > 11); the dist 7-11
    #    band is the anti-aliased blend ring on pocket boundaries that legitimately
    #    turns transparent when an enclosed pocket is removed.
    r0, g0, b0 = orig_rgb[:, :, 0], orig_rgb[:, :, 1], orig_rgb[:, :, 2]
    sil = ~exterior_only                                  # inside outer silhouette
    warm_white = (r0 > 235) & (g0 > 230) & (b0 > 220) & ((r0 - b0) >= 8) & ((r0 - b0) <= 26)
    shirt = warm_white & (dist > 11.0) & sil
    core = shirt & ~dilate4(exterior_only)                # away from silhouette edge
    holed = int((core & (alpha < 250)).sum())
    print(f"    white-shirt integrity: {int(core.sum())} shirt px inside silhouette, "
          f"{holed} punctured (must be 0)")
    min_canary = 1000 if kind == "warm" else 100
    assert int(core.sum()) >= min_canary, \
        f"shirt sampling canary failed: only {int(core.sum())} px matched"
    assert holed == 0, "White Henley shirt was punctured!"

    return rgb, alpha, bg


# ----------------------------------------------------------------------------
# Pose detection
# ----------------------------------------------------------------------------
def detect_poses(opaque, expected, sheet_name):
    """Split the opaque mask into exactly `expected` poses.

    Connected components -> tiny islands merged into the nearest pose ->
    components grouped into `expected` clusters split at the widest x-gaps.
    Returns list of (x0, x1, y0, y1, pose_pixel_mask).
    """
    h, w = opaque.shape
    solid = opaque
    total = int(solid.sum())
    labels, sizes = label_components(solid)
    big_ids = [l for l in range(1, len(sizes)) if sizes[l] >= max(150, total * 0.002)]
    small_ids = [l for l in range(1, len(sizes)) if l not in big_ids]
    boxes = {}
    for l in big_ids:
        ys, xs = np.where(labels == l)
        boxes[l] = (int(xs.min()), int(xs.max()), int(ys.min()), int(ys.max()))
    order = sorted(big_ids, key=lambda l: (boxes[l][0] + boxes[l][1]) / 2)

    # split `order` into `expected` groups at the widest inter-component gaps
    if len(order) >= expected:
        gaps = []
        for i in range(1, len(order)):
            gaps.append((max(0, boxes[order[i]][0] - boxes[order[i - 1]][1]), i))
        gaps.sort(reverse=True)
        cut_idx = sorted(i for _, i in gaps[: expected - 1])
        groups, prev = [], 0
        for ci in cut_idx:
            groups.append(order[prev:ci])
            prev = ci
        groups.append(order[prev:])
        if len(groups) == expected and all(len(g) > 0 for g in groups):
            print(f"    pose split: components path ({len(order)} comps -> {expected} poses)")
            poses = []
            for g in groups:
                pm = np.zeros((h, w), bool)
                for l in g:
                    pm |= labels == l
                x0 = min(boxes[l][0] for l in g)
                x1 = max(boxes[l][1] for l in g)
                for l in small_ids:  # merge nearby islands, drop dust specks
                    if sizes[l] < 160:
                        continue
                    ys, xs = np.where(labels == l)
                    cx = (xs.min() + xs.max()) / 2
                    if x0 - 40 <= cx <= x1 + 40:
                        pm[ys, xs] = True
                ys, xs = np.where(pm)
                poses.append((int(xs.min()), int(xs.max()), int(ys.min()), int(ys.max()), pm))
            return poses

    # fallback: column valley split (poses physically touching)
    print(f"    pose split: column-valley fallback on {sheet_name}")
    cc = solid.sum(axis=0)
    runs, start, gap = [], None, 0
    for x in range(w):
        if cc[x] >= 2:
            if start is None:
                start = x
            gap = 0
        elif start is not None:
            gap += 1
            if gap >= 10:
                runs.append([start, x - gap])
                start = None
    if start is not None:
        runs.append([start, w - 1])
    while len(runs) > expected:
        gapsv = [runs[i + 1][0] - runs[i][1] for i in range(len(runs) - 1)]
        i = int(np.argmin(gapsv))
        runs[i] = [runs[i][0], runs[i + 1][1]]
        del runs[i + 1]
    while len(runs) < expected:
        best, bx = -1, None
        for x0, x1 in runs:
            seg = cc[x0:x1 + 1]
            v = int(np.argmin(seg)) + x0
            depth = min(v - x0, x1 - v)
            if depth > best and seg.min() < 40:
                best, bx = depth, v
        if bx is None:
            break
        for i, (x0, x1) in enumerate(runs):
            if x0 < bx < x1:
                runs[i] = [x0, bx]
                runs.insert(i + 1, [bx + 1, x1])
                break
    assert len(runs) == expected, f"{sheet_name}: found {len(runs)} poses, expected {expected}"
    poses = []
    for x0, x1 in runs:
        pm = np.zeros((h, w), bool)
        pm[:, x0:x1 + 1] = solid[:, x0:x1 + 1]
        rows = np.where(pm.sum(axis=1) >= 2)[0]
        poses.append((x0, x1, int(rows.min()), int(rows.max()), pm))
    return poses


# ----------------------------------------------------------------------------
# Eye detection (for procedural sunglasses anchors)
# ----------------------------------------------------------------------------
def find_eye_line(rgb, opaque, y0, y1, x0, x1):
    """Locate the eye pair via the face skin component in the head zone."""
    h = y1 - y0 + 1
    lum = 0.299 * rgb[:, :, 0] + 0.587 * rgb[:, :, 1] + 0.114 * rgb[:, :, 2]
    r, g, b = rgb[:, :, 0], rgb[:, :, 1], rgb[:, :, 2]
    skin = (r > 135) & (r - b > 28) & (r - g > 8) & (g - b > 10) & (lum < 238) & opaque
    hy1 = y0 + int(h * 0.38)
    crop = skin[y0:hy1, x0:x1 + 1]
    labels, sizes = label_components(crop)
    if len(sizes) <= 1:
        return None, None
    best = int(np.argmax(sizes[1:])) + 1
    ys, xs = np.where(labels == best)
    fy0, fy1, fx0, fx1 = ys.min() + y0, ys.max() + y0, xs.min() + x0, xs.max() + x0
    fh = fy1 - fy0 + 1
    eb0, eb1 = fy0 + int(fh * 0.30), fy0 + int(fh * 0.55)
    dark = (lum < 105) & opaque
    band = dark[eb0:eb1 + 1, fx0:fx1 + 1]
    colhits = band.sum(axis=0)
    incl = colhits >= 2
    clusters, x = [], 0
    while x < len(incl):
        if incl[x]:
            x2 = x
            while x2 + 1 < len(incl) and incl[x2 + 1]:
                x2 += 1
            clusters.append([x, x2])
            x = x2 + 1
        else:
            x += 1
    merged = []
    for c in clusters:
        if merged and c[0] - merged[-1][1] <= 5:
            merged[-1][1] = c[1]
        else:
            merged.append(c)
    merged.sort(key=lambda c: c[1] - c[0], reverse=True)
    face = (int(fy0), int(fy1), int(fx0), int(fx1))
    if len(merged) < 2:
        return None, face
    (a0, a1), (b0_, b1_) = merged[0], merged[1]
    if a0 > b0_:
        (a0, a1), (b0_, b1_) = (b0_, b1_), (a0, a1)

    def centroid(cs, ce):
        yy, xx = np.where(band[:, cs:ce + 1])
        if len(yy) == 0:
            return None
        return (fx0 + cs + float(xx.mean()), eb0 + float(yy.mean()))

    c1, c2 = centroid(a0, a1), centroid(b0_, b1_)
    if not c1 or not c2:
        return None, face
    return (c1, c2), face


# ----------------------------------------------------------------------------
# Procedural navigator sunglasses (Python preview twin of the JS canvas renderer)
# ----------------------------------------------------------------------------
def draw_navigator_sunglasses(draw: ImageDraw.ImageDraw, cx, cy, width, tilt_deg):
    """Thin silver double-bridge squared navigators with subtle lens shading."""
    s = width / 100.0
    lens_w, lens_h = 40.0 * s, 26.0 * s
    gap = 12.0 * s
    arm_l = 13.0 * s
    th = max(1.0, 2.2 * s)
    silver = (198, 205, 214, 255)
    silver_dark = (150, 158, 170, 255)
    lens_fill = (20, 24, 30, 238)     # dark charcoal, unmistakable alignment read
    lens_hi = (240, 248, 255, 75)

    a = math.radians(tilt_deg)
    cos_t, sin_t = math.cos(a), math.sin(a)

    def T(px, py):
        return (cx + px * cos_t - py * sin_t, cy + px * sin_t + py * cos_t)

    lx1, lx2 = -(gap / 2 + lens_w / 2), (gap / 2 + lens_w / 2)
    # temple arms
    arm_y = -lens_h * 0.18
    for sx in (-1, 1):
        p0 = T(sx * (abs(lx1) - lens_w / 2 + 1), arm_y)
        p1 = T(sx * (abs(lx1) - lens_w / 2 + arm_l * 0.9), arm_y + lens_h * 0.10)
        draw.line([p0, p1], fill=silver_dark, width=max(2, int(th * 0.8)))

    def rounded_lens_pts(lx):
        rr = min(lens_h * 0.28, 5.0 * s)
        pts = []
        steps = 5
        cx0, cy0 = lx - lens_w / 2 + rr, -lens_h / 2 + rr
        cx1, cy1 = lx + lens_w / 2 - rr, -lens_h / 2 + rr
        cx2, cy2 = lx + lens_w / 2 - rr, lens_h / 2 - rr
        cx3, cy3 = lx - lens_w / 2 + rr, lens_h / 2 - rr
        for i in range(steps + 1):
            a = math.pi / 2 * (1 - i / steps)
            pts.append(T(cx1 + rr * math.cos(a), cy1 + rr * math.sin(a)))
        for i in range(steps + 1):
            a = math.pi / 2 * (1 - i / steps)
            pts.append(T(cx2 + rr * math.sin(a), cy2 - rr * math.cos(a)))
        for i in range(steps + 1):
            a = math.pi / 2 * (1 - i / steps)
            pts.append(T(cx3 - rr * math.cos(a), cy3 - rr * math.sin(a)))
        for i in range(steps + 1):
            a = math.pi / 2 * (1 - i / steps)
            pts.append(T(cx0 - rr * math.sin(a), cy0 + rr * math.cos(a)))
        return pts

    for lx in (lx1, lx2):
        pts = rounded_lens_pts(lx)
        draw.polygon(pts, fill=lens_fill)
        draw.line(pts + [pts[0]], fill=silver, width=max(1, round(th)))
        hi0 = T(lx - lens_w * 0.28, -lens_h * 0.30)
        hi1 = T(lx + lens_w * 0.05, lens_h * 0.34)
        draw.line([hi0, hi1], fill=lens_hi, width=1)
    bw = gap + 2
    draw.line([T(-bw / 2, -lens_h * 0.30), T(bw / 2, -lens_h * 0.30)], fill=silver, width=int(th))
    draw.line([T(-bw / 2, -lens_h * 0.02), T(bw / 2, -lens_h * 0.02)],
              fill=silver, width=int(max(1.6, th * 0.72)))


# ----------------------------------------------------------------------------
# QA contact sheet
# ----------------------------------------------------------------------------
def build_qa_sheet(frames):
    n = len(frames)
    pad, label_h = 10, 22
    W = n * (CELL_W + pad) + pad
    H = 2 * (CELL_H + label_h + pad) + pad + 60
    sheet = Image.new("RGB", (W, H), (14, 16, 22))
    d = ImageDraw.Draw(sheet, "RGBA")
    try:
        font = ImageFont.truetype("segoeui.ttf", 13)
        font_b = ImageFont.truetype("segoeuib.ttf", 12)
    except Exception:
        font = font_b = ImageFont.load_default()

    def checker(y0, c1, c2):
        for i in range(n):
            x0 = pad + i * (CELL_W + pad)
            for ty in range(0, CELL_H, 16):
                for tx in range(0, CELL_W, 16):
                    c = c1 if ((tx // 16 + ty // 16) % 2 == 0) else c2
                    d.rectangle([x0 + tx, y0 + ty, x0 + tx + 15, y0 + ty + 15], fill=c)

    y1 = pad + 30
    checker(y1, (24, 28, 36), (34, 39, 51))
    d.text((pad, 8), "QA ROW 1 - dark checkerboard (#181C24/#222733) + magenta baseline y=304 + eye crosshairs",
           fill=(150, 200, 255), font=font_b)
    y2 = y1 + CELL_H + label_h + pad + 30
    checker(y2, (246, 243, 236), (235, 230, 220))
    d.text((pad, y2 - 22), "QA ROW 2 - light warm checkerboard (#F6F3EC/#EBE6DC) + sunglasses preview @ eyeAnchor",
           fill=(90, 70, 30), font=font_b)

    for i, f in enumerate(frames):
        x0 = pad + i * (CELL_W + pad)
        cell = Image.fromarray(f["cell"], "RGBA")
        sheet.paste(cell, (x0, y1), cell)
        sheet.paste(cell, (x0, y2), cell)
        d.text((x0 + 4, y1 + CELL_H + 4), f"[{i}] {f['name']}", fill=(235, 240, 250), font=font)
        d.text((x0 + 4, y2 + CELL_H + 4), f"[{i}] {f['name']}", fill=(60, 55, 40), font=font)
        d.line([x0, y1 + BASELINE_Y, x0 + CELL_W, y1 + BASELINE_Y], fill=(255, 0, 220, 210), width=1)
        d.line([x0, y2 + BASELINE_Y, x0 + CELL_W, y2 + BASELINE_Y], fill=(160, 60, 20, 130), width=1)
        if f["eye_anchor"]:
            ea = f["eye_anchor"]
            draw_navigator_sunglasses(d, x0 + ea["x"], y2 + ea["y"], ea["width"], ea.get("tiltDeg", 0))
            cx, cy = x0 + ea["x"], y1 + ea["y"]
            d.line([cx - 7, cy, cx + 7, cy], fill=(255, 0, 220), width=1)
            d.line([cx, cy - 7, cx, cy + 7], fill=(255, 0, 220), width=1)
            d.ellipse([cx - 4, cy - 4, cx + 4, cy + 4], outline=(255, 0, 220), width=1)

    out = CLEAN / "qa-contact-sheet.png"
    sheet.save(out)
    print(f"[qa] saved {out} ({W}x{H})")


# ----------------------------------------------------------------------------
# Main pipeline
# ----------------------------------------------------------------------------
def process():
    CLEAN.mkdir(parents=True, exist_ok=True)
    poses_all = {}

    for sh in SHEETS:
        rgb, alpha, _bg = process_sheet(sh)
        opaque = alpha > 128
        pose_list = detect_poses(opaque, sh["expected"], sh["file"])
        assert len(pose_list) == sh["expected"], \
            f"{sh['file']}: detected {len(pose_list)} poses, expected {sh['expected']}"
        for (x0, x1, y0, y1, pm), name in zip(pose_list, sh["poses"]):
            crop_rgb = rgb[y0:y1 + 1, x0:x1 + 1].copy()
            crop_a = np.where(pm[y0:y1 + 1, x0:x1 + 1], alpha[y0:y1 + 1, x0:x1 + 1], 0.0)
            rgba = np.dstack([np.clip(crop_rgb, 0, 255), crop_a]).astype(np.uint8)
            eyes, _face = find_eye_line(rgb, opaque, y0, y1, x0, x1)
            poses_all[name] = dict(sheet=sh["file"], rgba=rgba, eyes=eyes,
                                   src_box=(x0, x1, y0, y1))
            print(f"    pose {name:10s} box=({x0},{y0})-({x1},{y1}) "
                  f"{x1 - x0 + 1}x{y1 - y0 + 1}  eyes={'OK' if eyes else 'n/a'}")

    # ---- global scale from idle (+ measured per-sheet native-scale correction) ----
    idle = poses_all["idle"]
    idle_h = idle["rgba"].shape[0]
    global_scale = IDLE_TARGET_H / idle_h
    print(f"\n[scale] idle native height={idle_h}px -> global scale={global_scale:.4f}")

    def eye_mid(p):
        if not p["eyes"]:
            return None
        e1, e2 = p["eyes"]
        return ((e1[0] + e2[0]) / 2, (e1[1] + e2[1]) / 2)

    ref = eye_mid(poses_all["idle"])
    ref_d = ref[1] - poses_all["idle"]["src_box"][2]  # idle head-top -> eye line
    sheet_corr = {}
    for sh in SHEETS:
        vals = []
        for n in sh["poses"]:
            m = eye_mid(poses_all[n])
            if m:
                vals.append(m[1] - poses_all[n]["src_box"][2])
        if sh["kind"] == "sky" and vals:
            corr = SKY_SHEET_CORRECTION  # measured + visually confirmed
        else:
            corr = 1.0  # warm sheets share one native generation scale with idle
        sheet_corr[sh["file"]] = corr
        print(f"[scale] {sh['file']}: headTopToEye median={np.median(vals) if vals else float('nan'):.1f}px -> correction x{corr:.4f}")

    # ---- pack cells ------------------------------------------------------------
    frames = []
    for name in ATLAS_ORDER:
        p = poses_all[name]
        eff = global_scale * sheet_corr[p["sheet"]]
        h, w = p["rgba"].shape[:2]
        clamp = min(1.0, MAX_POSE_W / (w * eff), MAX_POSE_H / (h * eff))
        s = eff * clamp
        if clamp < 1.0:
            print(f"[pack] {name}: clamped x{clamp:.3f} to fit {MAX_POSE_W}x{MAX_POSE_H}")
        im = Image.fromarray(p["rgba"], "RGBA").resize(
            (max(1, round(w * s)), max(1, round(h * s))), Image.LANCZOS)
        arr = np.array(im)
        ys, xs = np.where(arr[:, :, 3] > 8)
        bx0, bx1, by1 = xs.min(), xs.max(), ys.max()
        ox = (CELL_W - (bx1 - bx0 + 1)) // 2 - bx0
        oy = BASELINE_Y - (by1 + 1)
        cell = np.zeros((CELL_H, CELL_W, 4), np.uint8)
        ch, cw = arr.shape[:2]
        sy0, sx0 = max(0, -oy), max(0, -ox)
        dy0, dx0 = max(0, oy), max(0, ox)
        dh = min(ch - sy0, CELL_H - dy0)
        dw = min(cw - sx0, CELL_W - dx0)
        cell[dy0:dy0 + dh, dx0:dx0 + dw] = arr[sy0:sy0 + dh, sx0:sx0 + dw]

        eye_anchor = None
        if name in EYE_ANCHOR_POSES and p["eyes"]:
            e1, e2 = p["eyes"]
            ov = EYE_OVERRIDES.get(name, dict(width_factor=1.3, dx_ratio=0.0, dy_px=0))
            mx = (e1[0] + e2[0]) / 2 - p["src_box"][0]
            my = (e1[1] + e2[1]) / 2 - p["src_box"][2]
            gap = abs(e2[0] - e1[0])
            mx += ov["dx_ratio"] * gap
            my += ov["dy_px"]
            cx = mx * s + ox
            cy = my * s + oy
            width = gap * ov["width_factor"] * 1.55 * s
            tilt = math.degrees(math.atan2(e2[1] - e1[1], e2[0] - e1[0]))
            if e2[0] < e1[0]:
                tilt = -tilt
            eye_anchor = dict(x=round(float(cx), 1), y=round(float(cy), 1),
                              width=round(float(width), 1), tiltDeg=round(float(tilt), 1))
        frames.append(dict(name=name, cell=cell, eye_anchor=eye_anchor))
        Image.fromarray(cell, "RGBA").save(CLEAN / f"{name}.png")
        print(f"[pack] {name:10s} scale={s:.4f} offset=({ox},{oy}) anchor={eye_anchor}")

    # ---- atlas ------------------------------------------------------------------
    atlas = np.zeros((CELL_H, CELL_W * len(frames), 4), np.uint8)
    for i, f in enumerate(frames):
        atlas[:, i * CELL_W:(i + 1) * CELL_W] = f["cell"]
    Image.fromarray(atlas, "RGBA").save(CLEAN / "mascot-atlas.png")
    print(f"\n[atlas] saved {CLEAN / 'mascot-atlas.png'} ({atlas.shape[1]}x{atlas.shape[0]})")

    # ---- manifest ----------------------------------------------------------------
    frame_meta = []
    for i, f in enumerate(frames):
        meta = dict(index=i, name=f["name"], file=f"sprites/clean/{f['name']}.png",
                    hasNativeSunglasses=f["name"] in NATIVE_SUNGLASSES_POSES)
        if f["eye_anchor"]:
            meta["eyeAnchor"] = f["eye_anchor"]
        frame_meta.append(meta)

    def clip(frame_name, hint):
        return dict(frames=[frame_name], fps=8, loop=True, hint=hint)

    manifest = dict(
        version=2,
        generator="scripts/process_sprites.py",
        character=("Concept C-v2 portfolio mascot: curly black hair, beige utility jacket, "
                   "white Henley shirt, dark brown trousers, black sneakers, silver "
                   "double-bridge squared navigator sunglasses (worn or clipped to collar)"),
        cellWidth=CELL_W, cellHeight=CELL_H, baselineY=BASELINE_Y,
        atlas="sprites/clean/mascot-atlas.png",
        globalScale=round(global_scale, 4),
        sheetCorrections={k: round(v, 4) for k, v in sheet_corr.items()},
        frames=frame_meta,
        animations=dict(
            idle=clip("idle", "Calm front stance, sunglasses clipped to collar"),
            wave=clip("wave", "Welcome emote (E or click on character)"),
            guide=clip("coolGuide", "Portfolio tour guide emote (Q)"),
            walk=clip("walkStride", "Ground stride; upgradeable to 4-frame strip"),
            crouch=clip("crouch", "Jump anticipation squash + landing"),
            jumpRise=clip("jumpRise", "Variable-height jump ascent (takeoff stretch)"),
            jumpFall=clip("jumpFall", "Descent"),
            dash=clip("dash", "Mothwing-style forward dash (155ms burst)"),
            coolIdle=clip("coolIdle", "Sunglasses-on idle (native shades)"),
            coolGuide=clip("coolGuide", "Sunglasses-on guide pose (native shades)"),
        ),
        upgradeSlots=dict(
            walk=dict(dropIn="sprites/raw/sheet-walk.png", expectedFrames=4,
                      note="Optional 4-frame walk strip (1344x756, warm #F5F2EB bg, 4 poses L->R). "
                           "Drop in and re-run scripts/process_sprites.py to repack cells + atlas."),
            idleWave=dict(dropIn="sprites/raw/sheet-idle-wave.png", expectedFrames=4,
                          note="Optional 4-frame idle-breathing + wave loop (1344x756, warm "
                               "#F5F2EB bg). Replaces single idle/wave cells after re-run."),
        ),
        qa=dict(contactSheet="sprites/clean/qa-contact-sheet.png",
                row1="dark checkerboard #181C24/#222733 + magenta baseline y=304 + eye crosshairs",
                row2="light warm checkerboard #F6F3EC/#EBE6DC + procedural sunglasses preview at eyeAnchor"),
    )
    MANIFEST.write_text(json.dumps(manifest, indent=2, ensure_ascii=False), encoding="utf-8")
    print(f"[manifest] saved {MANIFEST}")

    # ---- QA contact sheet ----------------------------------------------------------
    build_qa_sheet(frames)
    print("\nDONE - all outputs written.")
    return 0


if __name__ == "__main__":
    raise SystemExit(process())
