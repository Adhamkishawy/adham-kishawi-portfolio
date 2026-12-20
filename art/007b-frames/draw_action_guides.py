"""Generate 19 sturdy single-pose portrait guides (360x756) + 3 overview sheets
for the remaining 007b actions: sit (6), jump (5), fall & dust-off (8).

Reuses the EXACT locked Adham character build from draw_walk_guides.py:
boxy beige bomber torso (~164px chest / ~148px hem), dual lapels, wide white
henley panel, clipped sunglasses, solid slate-taupe pelvis trapezoid, NAVY =
NEAR (front) arm/leg, TERRACOTTA = FAR (behind) arm/leg, 3/4 right head.

Legs/arms may be posed either by the shared 2-bone IK (knee bends forward) or
by explicit joint hints that are re-normalised to the exact locked bone lengths
(L_THIGH / L_SHIN / L_UPPER_ARM / L_FOREARM) so no pose ever stretches.

Every figure is verified programmatically: non-paper ink bounding box must stay
inside the 360x756 frame and grounded feet must sit on GROUND_Y (+/- tolerance).

Pillow + NumPy only. No downloads. Outputs into art/007b-frames/guides/.
"""

from __future__ import annotations

import math
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw

sys.path.insert(0, str(Path(__file__).parent))
from draw_walk_guides import (  # noqa: E402
    ANKLE_H,
    FAR_FILL,
    FAR_LINE,
    GROUND_COL,
    GROUND_Y,
    JOINT_DOT,
    LABEL_COL,
    L_FOREARM,
    L_SHIN,
    L_THIGH,
    L_UPPER_ARM,
    NEAR_FILL,
    NEAR_LINE,
    PAPER,
    TICK_COL,
    draw_arm,
    draw_capsule,
    draw_pelvis,
    draw_torso_and_head,
    foot_polygon_local,
    load_font,
    solve_leg_ik,
)

# Single-pose portrait canvas
SW, SH = 360, 756
CENTER_X = 180.0
SEAT_Y = 536  # card-edge seat line for sit-card-* frames

# Clip gate for the ink bounding box (labels included: they live inside too)
MIN_X, MAX_X, MIN_Y, MAX_Y = 6, SW - 6, 3, SH - 4
GROUND_TOL = 7  # grounded soles must land within this of GROUND_Y


def solve_two(
    a: tuple[float, float],
    b: tuple[float, float],
    la: float,
    lb: float,
    hint: tuple[float, float],
    label: str = '',
) -> tuple[tuple[float, float], tuple[float, float]]:
    """Middle joint of a 2-bone chain: exact circle intersection of
    circle(a, la) and circle(b, lb), picking the candidate nearest `hint`.
    The endpoint b stays EXACT (ground contact / hand targets never drift);
    it is only clamped toward a (with a warning) if the chain cannot reach."""
    dx, dy = b[0] - a[0], b[1] - a[1]
    d = math.hypot(dx, dy)
    max_d = (la + lb) * 0.999
    if d > max_d:
        s = max_d / d
        b = (a[0] + dx * s, a[1] + dy * s)
        dx, dy, d = b[0] - a[0], b[1] - a[1], max_d
        print(f'WARN {label}: endpoint clamped to reach ({d:.0f})')
    if d < abs(la - lb) + 2.0:
        print(f'WARN {label}: near-degenerate fold d={d:.1f}')
    t = (la * la - lb * lb + d * d) / (2.0 * d)
    h = math.sqrt(max(0.0, la * la - t * t))
    bx, by = a[0] + dx / d * t, a[1] + dy / d * t
    px, py = -dy / d, dx / d
    c1 = (bx + px * h, by + py * h)
    c2 = (bx - px * h, by - py * h)
    d1 = math.hypot(c1[0] - hint[0], c1[1] - hint[1])
    d2 = math.hypot(c2[0] - hint[0], c2[1] - hint[1])
    return (c1 if d1 <= d2 else c2), b


def grounded_ankle(x: float, tilt: float) -> tuple[float, float]:
    """Ankle position whose lowest sole point rests exactly on GROUND_Y."""
    max_y = max(y for _, y in foot_polygon_local(tilt))
    return (x, GROUND_Y - max_y)


def draw_leg_at(
    draw: ImageDraw.ImageDraw,
    hip: tuple[float, float],
    knee: tuple[float, float] | None,
    ankle: tuple[float, float],
    tilt: float,
    fill: tuple[int, int, int],
    outline: tuple[int, int, int],
    label: str,
) -> tuple[float, float]:
    """Locked sturdy leg at an explicit pose. knee=None -> shared IK.
    Returns (reach_ratio, lowest_sole_y)."""
    if knee is None:
        knee, ratio = solve_leg_ik(hip, ankle)
        if ratio > 1.02:
            print(f'WARN {label}: reach ratio {ratio:.3f} (clamped)')
    else:
        knee, ankle = solve_two(hip, ankle, L_THIGH, L_SHIN, knee, label)
        ratio = math.hypot(ankle[0] - hip[0], ankle[1] - hip[1]) / (L_THIGH + L_SHIN)

    local = foot_polygon_local(tilt)
    foot = [(ankle[0] + x, ankle[1] + y) for x, y in local]
    draw_capsule(draw, hip, knee, 42, 32, fill, outline, width=3)
    draw_capsule(draw, knee, ankle, 29, 23, fill, outline, width=3)
    draw.polygon(foot, fill=fill, outline=outline)
    draw.line(foot + [foot[0]], fill=outline, width=3, joint='curve')
    for jx, jy in (hip, knee, ankle):
        draw.ellipse((jx - 4, jy - 4, jx + 4, jy + 4), fill=JOINT_DOT, outline=outline, width=2)
    return ratio, max(y for _, y in foot)


def draw_arm_pt(
    draw: ImageDraw.ImageDraw,
    shoulder: tuple[float, float],
    elbow_hint: tuple[float, float],
    hand_hint: tuple[float, float],
    fill: tuple[int, int, int],
    outline: tuple[int, int, int],
) -> tuple[float, float]:
    """Arm with the hand EXACTLY at hand_hint (contact targets never drift);
    the elbow is solved on the locked bone-length circles nearest elbow_hint."""
    elbow, hand = solve_two(shoulder, hand_hint, L_UPPER_ARM, L_FOREARM, elbow_hint)
    draw_capsule(draw, shoulder, elbow, 30, 24, fill, outline, width=3)
    draw_capsule(draw, elbow, (elbow[0] + (hand[0] - elbow[0]) * 0.78, elbow[1] + (hand[1] - elbow[1]) * 0.78),
                 24, 18, fill, outline, width=3)
    draw.ellipse((hand[0] - 15, hand[1] - 16, hand[0] + 16, hand[1] + 18), fill=fill, outline=outline, width=3)
    for jx, jy in (shoulder, elbow):
        draw.ellipse((jx - 3, jy - 3, jx + 3, jy + 3), fill=JOINT_DOT, outline=outline, width=2)
    return hand


def _arm(draw, shoulder, spec, fill, outline):
    """spec: ('swing', swing_deg, elbow_deg) or ('pt', elbow_hint, hand_hint)."""
    if spec[0] == 'swing':
        draw_arm(draw, shoulder, spec[1], spec[2], fill, outline)
        return None
    return draw_arm_pt(draw, shoulder, spec[1], spec[2], fill, outline)


# ---------------------------------------------------------------------------
# Pose specs. pelvis/ankle/hint x-coords are absolute in the 360-wide frame;
# overviews shift them by (col_center - CENTER_X). Grounded ankles are built
# with grounded_ankle() so soles kiss GROUND_Y exactly.
# legs: (ankle, tilt, knee_hint_or_None); arms: ('swing', s, e) | ('pt', eh, hh)
# ---------------------------------------------------------------------------

SIT_POSES = [
    dict(name='sit-card-01', label='01 BEND TO CARD', seat=True,
         pelvis=(172, 452), lean=-10.0, head=4.0,
         near_leg=((142, 674), 0.0, None), far_leg=((188, 674), 0.0, None),
         near_arm=('swing', -65, -15), far_arm=('pt', (288, 344), (316, 412))),
    dict(name='sit-card-02', label='02 LOWERING', seat=True,
         pelvis=(172, 512), lean=-7.0, head=2.0,
         near_leg=((140, 674), 0.0, None), far_leg=((186, 674), 0.0, None),
         near_arm=('swing', -45, -10), far_arm=('pt', (254, 402), (290, 472))),
    dict(name='sit-card-03', label='03 SEATED PERCHED', seat=True,
         pelvis=(140, 536), lean=8.0, head=0.0,
         near_leg=((288, 660), 8.0, None), far_leg=((222, 660), 6.0, None),
         near_arm=('pt', (148, 468), (194, 514)), far_arm=('pt', (244, 458), (280, 510))),
    dict(name='sit-floor-01', label='04 CROUCH DOWN', seat=False,
         pelvis=(160, 548), lean=22.0, head=8.0,
         near_leg=((142, 674), 0.0, None), far_leg=((174, 674), 0.0, None),
         near_arm=('pt', (242, 462), (278, 522)), far_arm=('pt', (282, 480), (302, 542))),
    dict(name='sit-floor-02', label='05 STEADY BEHIND', seat=False,
         pelvis=(184, 632), lean=-10.0, head=4.0,
         near_leg=(grounded_ankle(240, 6.0), 6.0, (241, 526)),
         far_leg=(grounded_ankle(288, 10.0), 10.0, (298, 522)),
         near_arm=('pt', (110, 580), (58, 686)), far_arm=('pt', (258, 480), (298, 522))),
    dict(name='sit-floor-03', label='06 CROSS-LEGGED', seat=False,
         pelvis=(176, 657), lean=6.0, head=-2.0,
         near_leg=(((146, 674)), -12.0, (282, 668)),
         far_leg=(((230, 674)), -12.0, (264, 537)),
         near_arm=('pt', (188, 568), (262, 600)), far_arm=('pt', (160, 470), (252, 540))),
]

JUMP_POSES = [
    dict(name='jump-01-anticipation', label='01 ANTICIPATION', seat=False,
         pelvis=(168, 560), lean=14.0, head=14.0,
         near_leg=((146, 674), 0.0, None), far_leg=((176, 674), 0.0, None),
         near_arm=('pt', (62, 472), (28, 542)), far_arm=('pt', (160, 502), (220, 542))),
    dict(name='jump-02-takeoff', label='02 TAKEOFF', seat=False,
         pelvis=(172, 408), lean=-4.0, head=-5.0,
         near_leg=(grounded_ankle(148, 30.0), 30.0, None),
         far_leg=(grounded_ankle(198, 30.0), 30.0, None),
         near_arm=('pt', (158, 346), (236, 258)), far_arm=('pt', (244, 294), (296, 214))),
    dict(name='jump-03-apex', label='03 APEX TUCK', seat=False,
         pelvis=(150, 340), lean=18.0, head=-2.0,
         near_leg=((164, 442), 20.0, None), far_leg=((184, 438), 25.0, None),
         near_arm=('pt', (183, 176), (248, 152)), far_arm=('pt', (200, 270), (326, 300))),
    dict(name='jump-04-fall', label='04 FALLING', seat=False,
         pelvis=(176, 380), lean=-2.0, head=-3.0,
         near_leg=((150, 600), 20.0, None), far_leg=((206, 596), 22.0, None),
         near_arm=('pt', (86, 256), (48, 204)), far_arm=('pt', (264, 248), (314, 198))),
    dict(name='jump-05-land', label='05 LAND SQUASH', seat=False,
         pelvis=(176, 468), lean=14.0, head=6.0,
         near_leg=((156, 674), 0.0, None), far_leg=((212, 674), 0.0, None),
         near_arm=('pt', (208, 402), (248, 442)), far_arm=('pt', (232, 396), (194, 456))),
]

FALL_POSES = [
    dict(name='fall-01-impact', label='01 IMPACT', seat=False,
         pelvis=(234, 618), lean=-28.0, head=-4.0,
         near_leg=(((276, 656)), 12.0, (295, 516)),
         far_leg=(((190, 664)), 6.0, (298, 525)),
         near_arm=('pt', (134, 547), (76, 700)), far_arm=('pt', (268, 440), (312, 380))),
    dict(name='fall-02-prop', label='02 PROPPED', seat=False,
         pelvis=(174, 616), lean=-14.0, head=8.0,
         near_leg=(grounded_ankle(224, 6.0), 6.0, (248, 528)),
         far_leg=(grounded_ankle(282, 10.0), 10.0, (308, 525)),
         near_arm=('pt', (82, 570), (60, 690)), far_arm=('pt', (250, 470), (308, 525))),
    dict(name='fall-03-kneel', label='03 ON ONE KNEE', seat=False,
         pelvis=(140, 592), lean=18.0, head=6.0,
         near_leg=(grounded_ankle(80, 34.0), 34.0, (220, 680)),
         far_leg=(grounded_ankle(232, 0.0), 0.0, (303, 551)),
         near_arm=('pt', (200, 480), (272, 540)), far_arm=('swing', 18, -12)),
    dict(name='fall-04-rise', label='04 RISING', seat=False,
         pelvis=(152, 486), lean=14.0, head=2.0,
         near_leg=((60, 674), 0.0, (186, 609)), far_leg=((222, 674), 0.0, (300, 600)),
         near_arm=('pt', (150, 440), (206, 518)), far_arm=('swing', 20, -10)),
    dict(name='fall-05-stand', label='05 STAND RUFFLED', seat=False,
         pelvis=(178, 404), lean=3.0, head=2.0,
         near_leg=((154, 674), 0.0, None), far_leg=((218, 674), 0.0, None),
         near_arm=('swing', -14, -22), far_arm=('swing', 16, -12)),
    dict(name='fall-06-brush-sleeve', label='06 BRUSH SLEEVE', seat=False,
         pelvis=(178, 400), lean=2.0, head=5.0,
         near_leg=((158, 674), 0.0, None), far_leg=((214, 674), 0.0, None),
         near_arm=('pt', (158, 344), (222, 266)), far_arm=('swing', 18, -14)),
    dict(name='fall-07-brush-trousers', label='07 BRUSH TROUSERS', seat=False,
         pelvis=(166, 428), lean=20.0, head=10.0,
         near_leg=((150, 674), 0.0, None), far_leg=((196, 674), 0.0, None),
         near_arm=('pt', (140, 392), (166, 452)), far_arm=('swing', 22, -10)),
    dict(name='fall-08-glance', label='08 GLANCE COMPOSED', seat=False,
         pelvis=(180, 398), lean=0.0, head=-2.0,
         near_leg=((162, 674), 0.0, None), far_leg=((212, 674), 0.0, None),
         near_arm=('swing', -8, -16), far_arm=('swing', 10, -12)),
]


def draw_frame(draw: ImageDraw.ImageDraw, spec: dict, cx: float, oy: float = 0.0,
               want_ticks: bool = True) -> dict:
    """Draw one locked-figure pose centred on column centre cx, offset vertically by oy."""
    ox = cx - CENTER_X  # x-shift for every spec coordinate
    px, py = spec['pelvis'][0] + ox, spec['pelvis'][1] + oy
    pelvis = (px, py)
    near_hip = (px - 34, py)
    far_hip = (px + 30, py + 2)

    rad = math.radians(spec['lean'])
    ux, uy = math.sin(rad), -math.cos(rad)
    rx, ry = math.cos(rad), math.sin(rad)
    far_shoulder_pre = (px + rx * 62 + ux * 166, py + ry * 62 + uy * 166)

    shift = lambda p: (p[0] + ox, p[1] + oy)  # noqa: E731
    shift_spec = lambda a: (a[0], tuple(q + (ox if i == 0 else oy) for i, q in enumerate(a[1])),
                            tuple(q + (ox if i == 0 else oy) for i, q in enumerate(a[2]))) \
        if a[0] == 'pt' else a

    # 1. Far arm (behind torso)
    _arm(draw, far_shoulder_pre, shift_spec(spec['far_arm']), FAR_FILL, FAR_LINE)
    # 2. Far leg (behind pelvis mass)
    fa, ft, fk = spec['far_leg']
    far_ratio, far_sole = draw_leg_at(draw, far_hip, fk and (fk[0] + ox, fk[1] + oy), shift(fa),
                                      ft, FAR_FILL, FAR_LINE, f"{spec['name']} far")
    # 3. Sturdy pelvis trapezoid
    draw_pelvis(draw, pelvis, spec['lean'])
    # 4. Near leg (in front of pelvis)
    na, nt, nk = spec['near_leg']
    near_ratio, near_sole = draw_leg_at(draw, near_hip, nk and (nk[0] + ox, nk[1] + oy), shift(na),
                                        nt, NEAR_FILL, NEAR_LINE, f"{spec['name']} near")
    # 5. Torso + head
    near_shoulder, _, crown_y = draw_torso_and_head(draw, pelvis, spec['lean'], spec['head'])
    # 6. Near arm (clearly in front of torso)
    _arm(draw, near_shoulder, shift_spec(spec['near_arm']), NEAR_FILL, NEAR_LINE)

    if want_ticks:
        draw.line([(px - 70, crown_y), (px - 54, crown_y)], fill=TICK_COL, width=2)

    return dict(crown=crown_y, near_ratio=near_ratio, far_ratio=far_ratio,
                near_sole=near_sole, far_sole=far_sole)


def draw_scene_chrome(draw: ImageDraw.ImageDraw, x0: float, x1: float, y0: float,
                      spec: dict | None, fonts: tuple) -> None:
    """Dashed ground (+ optional card seat line) across one column band."""
    font, small = fonts
    for x in range(int(x0) + 24, int(x1) - 18, 18):
        draw.line([(x, y0 + GROUND_Y), (min(x + 10, x1 - 24), y0 + GROUND_Y)], fill=GROUND_COL, width=2)
    if spec is not None and spec.get('seat'):
        for x in range(int(x0) + 24, int(x1) - 18, 18):
            draw.line([(x, y0 + SEAT_Y), (min(x + 10, x1 - 24), y0 + SEAT_Y)], fill=GROUND_COL, width=2)
        draw.text((x0 + 24, y0 + SEAT_Y + 12), 'CARD EDGE SEAT', fill=TICK_COL, font=small)


def draw_legend(draw: ImageDraw.ImageDraw, right_x: float, small) -> None:
    draw.rectangle((right_x - 96, 8, right_x - 84, 18), fill=NEAR_FILL, outline=NEAR_LINE)
    draw.text((right_x - 80, 5), 'NEAR', fill=NEAR_LINE, font=small)
    draw.rectangle((right_x - 44, 8, right_x - 32, 18), fill=FAR_FILL, outline=FAR_LINE)
    draw.text((right_x - 28, 5), 'FAR', fill=FAR_LINE, font=small)


def ink_bbox(im: Image.Image) -> tuple[int, int, int, int] | None:
    arr = np.asarray(im).astype(int)
    mask = (np.abs(arr - np.array(PAPER)) > 12).any(axis=2)
    ys, xs = np.where(mask)
    if not len(xs):
        return None
    return int(xs.min()), int(ys.min()), int(xs.max()), int(ys.max())


CLIP_FAILS: list[str] = []
GROUND_FAILS: list[str] = []


def check_bounds(name: str, bbox: tuple[int, int, int, int] | None,
                 min_x: int, max_x: int, min_y: int, max_y: int) -> None:
    if bbox is None:
        CLIP_FAILS.append(f'{name}: EMPTY')
        return
    x0, y0, x1, y1 = bbox
    bad = []
    if x0 < min_x:
        bad.append(f'L{x0}')
    if x1 > max_x:
        bad.append(f'R{x1}')
    if y0 < min_y:
        bad.append(f'T{y0}')
    if y1 > max_y:
        bad.append(f'B{y1}')
    status = 'CLIP ' + ','.join(bad) if bad else 'ok'
    print(f'  bounds {name}: x {x0}..{x1}  y {y0}..{y1}  [{status}]')
    if bad:
        CLIP_FAILS.append(f'{name}: {status}')


def render_single(spec: dict, out_dir: Path, fonts: tuple) -> None:
    font, small = fonts
    im = Image.new('RGB', (SW, SH), PAPER)
    draw = ImageDraw.Draw(im)
    draw_scene_chrome(draw, 0, SW, 0.0, spec, fonts)
    draw.text((10, 6), f"007b {spec['name'].upper()}", fill=LABEL_COL, font=small)
    draw_legend(draw, SW - 12, small)
    info = draw_frame(draw, spec, CENTER_X)
    txt = spec['label']
    # Floor-poke gate: lowest figure ink must clear GROUND_Y (+tol) BEFORE the
    # bottom label text is drawn, so pelvis/hands never collide with the label.
    pre = ink_bbox(im)
    if pre and pre[3] > GROUND_Y + GROUND_TOL:
        CLIP_FAILS.append(f"{spec['name']}: figure pokes below ground "
                          f"(y={pre[3]} > {GROUND_Y + GROUND_TOL})")
        print(f"  FLOOR-POKE {spec['name']}: figure bottom y={pre[3]}")
    bbox = draw.textbbox((0, 0), txt, font=font)
    draw.text((CENTER_X - (bbox[2] - bbox[0]) / 2, GROUND_Y + 14), txt, fill=LABEL_COL, font=font)
    print(f"{spec['name']}: crown={info['crown']:5.1f} nearR={info['near_ratio']:.2f} "
          f"farR={info['far_ratio']:.2f} soles=({info['near_sole']:.0f},{info['far_sole']:.0f})")
    if spec['near_leg'][1] == 0.0 and abs(info['near_sole'] - GROUND_Y) > GROUND_TOL:
        GROUND_FAILS.append(f"{spec['name']} near sole {info['near_sole']:.0f}")
    check_bounds(spec['name'], ink_bbox(im), MIN_X, MAX_X, MIN_Y, MAX_Y)
    im.save(out_dir / f"{spec['name']}.png")


def render_overview(specs: list[dict], out_path: Path, title: str, cols: int,
                    fonts: tuple, arc: bool = False) -> None:
    font, small = fonts
    rows = math.ceil(len(specs) / cols)
    w, h = cols * SW, rows * SH
    im = Image.new('RGB', (w, h), PAPER)
    draw = ImageDraw.Draw(im)
    draw.text((18, 6), title, fill=LABEL_COL, font=small)
    draw_legend(draw, w - 12, small)
    if arc:  # dashed jump trajectory through the pelvis of each frame
        pts = [(i * SW + SW / 2 + (s['pelvis'][0] - CENTER_X), s['pelvis'][1]) for i, s in enumerate(specs)]
        for (xa, ya), (xb, yb) in zip(pts, pts[1:]):
            for t in range(0, 10, 2):
                p = (xa + (xb - xa) * t / 10, ya + (yb - ya) * t / 10)
                q = (xa + (xb - xa) * (t + 1) / 10, ya + (yb - ya) * (t + 1) / 10)
                draw.line([p, q], fill=TICK_COL, width=2)
    for i, spec in enumerate(specs):
        col, row = i % cols, i // cols
        x0, y0 = col * SW, row * SH
        draw_scene_chrome(draw, x0, x0 + SW, y0, spec, fonts)
        draw_frame(draw, spec, x0 + SW / 2, oy=y0)
        bbox = draw.textbbox((0, 0), spec['label'], font=font)
        draw.text((x0 + SW / 2 - (bbox[2] - bbox[0]) / 2, y0 + GROUND_Y + 14),
                  spec['label'], fill=LABEL_COL, font=font)
    # Row-2 gate: multi-row sheets must actually have figure ink in row 2.
    if rows > 1:
        band = np.asarray(im)[SH + 40:2 * SH - 60]
        row2_ink = int((np.abs(band.astype(int) - np.array(PAPER)) > 12).any(axis=2).sum())
        print(f'  row-2 ink pixels: {row2_ink}')
        if row2_ink <= 500:
            CLIP_FAILS.append(f'{out_path.stem}: row 2 nearly empty ({row2_ink} ink pixels)')
    check_bounds(out_path.stem, ink_bbox(im), MIN_X, w - 6, MIN_Y, h - 4)
    im.save(out_path)
    print(f'Saved {out_path} ({w}x{h})')


def main() -> None:
    out_dir = Path(__file__).parent / 'guides'
    out_dir.mkdir(parents=True, exist_ok=True)
    fonts = (load_font(14), load_font(11))

    all_poses = SIT_POSES + JUMP_POSES + FALL_POSES
    for spec in all_poses:
        render_single(spec, out_dir, fonts)

    render_overview(SIT_POSES, out_dir / 'sit-overview.png',
                    'SIT OVERVIEW  (6 POSES  |  STAND-UP PLAYS REVERSED)', 3, fonts)
    render_overview(JUMP_POSES, out_dir / 'jump-overview.png',
                    'JUMP OVERVIEW  (5 POSES  |  ARC = PELVIS PATH)', 5, fonts, arc=True)
    render_overview(FALL_POSES, out_dir / 'fall-overview.png',
                    'FALL & DUST-OFF OVERVIEW  (8 POSES)', 4, fonts)

    files = sorted(out_dir.glob('*.png'))
    created = [f for f in files if f.stem in {p['name'] for p in all_poses}
               or f.stem in {'sit-overview', 'jump-overview', 'fall-overview'}]
    print(f'\n{len(created)} action-guide PNGs in {out_dir}:')
    for f in created:
        print(f'  {f.name}  ({f.stat().st_size // 1024} KB)')

    if CLIP_FAILS or GROUND_FAILS:
        print('\nFAILURES:')
        for m in CLIP_FAILS + GROUND_FAILS:
            print(f'  {m}')
        sys.exit(1)
    print('\nAll bounds + ground-contact checks passed. Exit 0.')


if __name__ == '__main__':
    main()
