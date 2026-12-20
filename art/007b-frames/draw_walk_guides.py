"""Generate exact 8-frame color-coded 2-bone IK walk guide sheets (007b).

Outputs (1344x756, 16:9, 4 equal columns matching sheet-4-walk.png):
  - art/007b-frames/guides/walk-guide-a.png  (Frames 01-04: near leg forward)
  - art/007b-frames/guides/walk-guide-b.png  (Frames 05-08: far leg forward)

Color coding (unambiguous limb order for image-generator):
  - Far arm & far leg (behind torso): muted terracotta (#B86B52 / #7A3E2C)
  - Torso & head (3/4 right profile): neutral beige    (#D6CBB8 / #4A4238)
  - Sturdy pelvis/hip trapezoid:      slate-taupe      (#968C80 / #4A4238)
  - Near arm & near leg (in front):   deep navy blue   (#3A5A78 / #1F3549)

No external assets or downloads required (Pillow + NumPy only).
"""

from __future__ import annotations

import math
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

OUT_DIR = Path(__file__).parent / 'guides'
W, H = 1344, 756
GROUND_Y = 716

# Colors
PAPER = (247, 243, 234)
GROUND_COL = (182, 172, 156)
TICK_COL = (160, 150, 136)
LABEL_COL = (88, 78, 66)

FAR_FILL = (184, 107, 82)
FAR_LINE = (122, 62, 44)
NEAR_FILL = (58, 90, 120)
NEAR_LINE = (31, 53, 73)
BODY_FILL = (214, 203, 184)
BODY_LINE = (74, 66, 56)
PELVIS_FILL = (150, 140, 128)  # slate-taupe sturdy hip/trouser mass (distinct from beige torso)
HEAD_SHADE = (196, 184, 164)
JOINT_DOT = (247, 243, 234)
HAIR_COL = (160, 150, 138)

# Proportions matched to art/007-mascot-sheet/sheet-4-walk.png & base-walkB.png
# Total figure height ~668-680 px inside 756 px height (head crown ~44-70, sole 716)
L_THIGH = 140.0
L_SHIN = 142.0
L_UPPER_ARM = 110.0
L_FOREARM = 124.0
ANKLE_H = 42.0       # vertical distance from ankle joint to flat sole
SOLE_HEEL = -26.0    # heel back from ankle
SOLE_TOE = 62.0      # toe forward from ankle

STRIDE_X = 72.0      # relaxed confident half-stride leaving clean column margins for sturdy build
HIP_BASE_Y = 398.0   # upright hip height so Contact & Passing stance legs read tall & natural
TORSO_H = 200.0      # hip to shoulder line
NECK_LEN = 26.0
HEAD_RX = 48.0
HEAD_RY = 62.0

# Column centers (exact 336 px columns matching 1344 px sheet)
COL_XS = [168, 504, 840, 1176]

# Keyframe parameters per leg phase (0..7)
# Each tuple: (ankle_dx, ankle_lift, foot_tilt_deg)
# foot_tilt_deg > 0 = heel lifted (toe down / push-off), < 0 = toes lifted (heel strike)
LEG_POSES = [
    # 0: Contact (heel strike forward, straight leg)
    (+STRIDE_X, 0.0, -16.0),
    # 1: Down (flat foot bearing full weight, knee softly cushioned)
    (+STRIDE_X * 0.42, 0.0, 0.0),
    # 2: Passing (stance foot flat directly under hip, tall leg)
    (-STRIDE_X * 0.04, 0.0, 0.0),
    # 3: Up (heel lifting, pushing off ball/toe, tallest point)
    (-STRIDE_X * 0.48, 0.0, +20.0),
    # 4: Trailing toe-off (pushing behind)
    (-STRIDE_X * 0.96, 0.0, +30.0),
    # 5: Early swing (foot lifted behind, knee bending naturally)
    (-STRIDE_X * 0.56, 26.0, +24.0),
    # 6: Mid swing / passing (knee bent gently forward, shoe clearing ground)
    (+STRIDE_X * 0.06, 26.0, +8.0),
    # 7: Late swing (shin reaching forward, preparing heel strike)
    (+STRIDE_X * 0.58, 16.0, -10.0),
]

# Classic 8-pose relaxed confident stroll specification (arms slightly tighter for sturdy build)
FRAMES = [
    # Sheet A: Near leg leads (01-04)
    {'num': '01', 'label': 'CONTACT (NEAR FWD)', 'near_q': 0, 'far_q': 4, 'bob': -6,  'lean': 3.0, 'near_arm': +15, 'near_el': -10, 'far_arm': -16, 'far_el': -14, 'head_tilt': 0.5},
    {'num': '02', 'label': 'DOWN (NEAR WEIGHT)', 'near_q': 1, 'far_q': 5, 'bob': +10, 'lean': 4.0, 'near_arm': +18, 'near_el': -12, 'far_arm': -18, 'far_el': -16, 'head_tilt': 1.0},
    {'num': '03', 'label': 'PASSING (NEAR STD)', 'near_q': 2, 'far_q': 6, 'bob': -6,  'lean': 1.5, 'near_arm': +2,  'near_el': -10, 'far_arm': -2,  'far_el': -12, 'head_tilt': 0.0},
    {'num': '04', 'label': 'UP (NEAR PUSH)',     'near_q': 3, 'far_q': 7, 'bob': -16, 'lean': 2.5, 'near_arm': -12, 'near_el': -14, 'far_arm': +12, 'far_el': -10, 'head_tilt': -0.8},
    # Sheet B: Far leg leads (05-08)
    {'num': '05', 'label': 'CONTACT (FAR FWD)',  'near_q': 4, 'far_q': 0, 'bob': -6,  'lean': 3.0, 'near_arm': -16, 'near_el': -14, 'far_arm': +15, 'far_el': -10, 'head_tilt': 0.5},
    {'num': '06', 'label': 'DOWN (FAR WEIGHT)',  'near_q': 5, 'far_q': 1, 'bob': +10, 'lean': 4.0, 'near_arm': -18, 'near_el': -16, 'far_arm': +18, 'far_el': -12, 'head_tilt': 1.0},
    {'num': '07', 'label': 'PASSING (FAR STD)',  'near_q': 6, 'far_q': 2, 'bob': -6,  'lean': 1.5, 'near_arm': -2,  'near_el': -12, 'far_arm': +2,  'far_el': -10, 'head_tilt': 0.0},
    {'num': '08', 'label': 'UP (FAR PUSH)',      'near_q': 7, 'far_q': 3, 'bob': -16, 'lean': 2.5, 'near_arm': +12, 'near_el': -10, 'far_arm': -12, 'far_el': -14, 'head_tilt': -0.8},
]


def foot_polygon_local(tilt_deg: float) -> list[tuple[float, float]]:
    """Return sneaker outline relative to ankle (0, 0), rotated by tilt_deg (+ = heel up)."""
    # Local shoe shape (heel back-left, toe forward-right, flat sole at y=+ANKLE_H)
    pts = [
        (-22, -4),
        (16, -2),
        (36, 18),
        (SOLE_TOE, 26),
        (SOLE_TOE + 4, ANKLE_H - 4),
        (SOLE_TOE - 6, ANKLE_H),
        (SOLE_HEEL + 4, ANKLE_H),
        (SOLE_HEEL - 2, ANKLE_H - 8),
        (SOLE_HEEL, 16),
    ]
    rad = math.radians(tilt_deg)
    c, s = math.cos(rad), math.sin(rad)
    return [(x * c - y * s, x * s + y * c) for x, y in pts]


def solve_leg_ik(hip: tuple[float, float], ankle: tuple[float, float]) -> tuple[tuple[float, float], float]:
    """Two-bone IK keeping knee bent forward (+X). Returns (knee_xy, reach_ratio)."""
    hx, hy = hip
    ax, ay = ankle
    dx, dy = ax - hx, ay - hy
    d = math.hypot(dx, dy)
    max_reach = (L_THIGH + L_SHIN) * 0.996
    ratio = d / (L_THIGH + L_SHIN)
    if d > max_reach:
        scale = max_reach / d
        dx *= scale
        dy *= scale
        d = max_reach
    # Angle from hip to ankle relative to straight-down (0, +1); +angle = forward (+X)
    base = math.atan2(dx, dy)
    cos_bend = max(-1.0, min(1.0, (L_THIGH ** 2 + d ** 2 - L_SHIN ** 2) / (2.0 * L_THIGH * d)))
    bend = math.acos(cos_bend)
    # Knee bends forward (+X) in screen space
    thigh_angle = base + bend
    kx = hx + L_THIGH * math.sin(thigh_angle)
    ky = hy + L_THIGH * math.cos(thigh_angle)
    return (kx, ky), ratio


def draw_capsule(
    draw: ImageDraw.ImageDraw,
    p0: tuple[float, float],
    p1: tuple[float, float],
    r0: float,
    r1: float,
    fill: tuple[int, int, int],
    outline: tuple[int, int, int],
    width: int = 3,
) -> None:
    """Draw a smooth tapered capsule segment between p0 and p1."""
    x0, y0 = p0
    x1, y1 = p1
    dx, dy = x1 - x0, y1 - y0
    dist = math.hypot(dx, dy) or 1.0
    nx, ny = -dy / dist, dx / dist

    # Outline polygon + endcaps
    poly_out = [
        (x0 + nx * r0, y0 + ny * r0),
        (x1 + nx * r1, y1 + ny * r1),
        (x1 - nx * r1, y1 - ny * r1),
        (x0 - nx * r0, y0 - ny * r0),
    ]
    draw.ellipse((x0 - r0, y0 - r0, x0 + r0, y0 + r0), fill=outline)
    draw.ellipse((x1 - r1, y1 - r1, x1 + r1, y1 + r1), fill=outline)
    draw.polygon(poly_out, fill=outline)

    # Inner fill inset by outline width
    ir0 = max(1.0, r0 - width)
    ir1 = max(1.0, r1 - width)
    poly_in = [
        (x0 + nx * ir0, y0 + ny * ir0),
        (x1 + nx * ir1, y1 + ny * ir1),
        (x1 - nx * ir1, y1 - ny * ir1),
        (x0 - nx * ir0, y0 - ny * ir0),
    ]
    draw.ellipse((x0 - ir0, y0 - ir0, x0 + ir0, y0 + ir0), fill=fill)
    draw.ellipse((x1 - ir1, y1 - ir1, x1 + ir1, y1 + ir1), fill=fill)
    draw.polygon(poly_in, fill=fill)


def draw_leg(
    draw: ImageDraw.ImageDraw,
    hip: tuple[float, float],
    cx: float,
    q: int,
    fill: tuple[int, int, int],
    outline: tuple[int, int, int],
    label: str,
) -> dict:
    dx, lift, tilt = LEG_POSES[q]
    local_foot = foot_polygon_local(tilt)
    max_local_y = max(y for _, y in local_foot)
    # Place ankle so lowest sole point hits GROUND_Y - lift
    ankle_x = cx + dx
    ankle_y = GROUND_Y - lift - max_local_y
    knee, ratio = solve_leg_ik(hip, (ankle_x, ankle_y))
    if ratio > 1.02:
        print(f'WARN {label} q={q}: reach ratio {ratio:.3f} (clamped slightly)')

    foot_world = [(ankle_x + x, ankle_y + y) for x, y in local_foot]
    draw_capsule(draw, hip, knee, 42, 32, fill, outline, width=3)
    draw_capsule(draw, knee, (ankle_x, ankle_y), 29, 23, fill, outline, width=3)
    draw.polygon(foot_world, fill=fill, outline=outline)
    # Thick outline on shoe
    draw.line(foot_world + [foot_world[0]], fill=outline, width=3, joint='curve')
    # Joint dots
    for jx, jy in (hip, knee, (ankle_x, ankle_y)):
        draw.ellipse((jx - 4, jy - 4, jx + 4, jy + 4), fill=JOINT_DOT, outline=outline, width=2)

    return {'hip': hip, 'knee': knee, 'ankle': (ankle_x, ankle_y), 'sole_y': GROUND_Y - lift, 'ratio': ratio}


def draw_arm(
    draw: ImageDraw.ImageDraw,
    shoulder: tuple[float, float],
    swing_deg: float,
    elbow_deg: float,
    fill: tuple[int, int, int],
    outline: tuple[int, int, int],
) -> None:
    # swing_deg: + = arm swings back (-X), - = arm swings forward (+X) matching canvas convention
    a1 = math.radians(-swing_deg)
    ex = shoulder[0] + L_UPPER_ARM * math.sin(a1)
    ey = shoulder[1] + L_UPPER_ARM * math.cos(a1)
    # elbow_deg < 0 bends forearm forward (+X)
    a2 = math.radians(-(swing_deg + elbow_deg))
    wx = ex + L_FOREARM * 0.78 * math.sin(a2)
    wy = ey + L_FOREARM * 0.78 * math.cos(a2)
    hx = ex + L_FOREARM * math.sin(a2)
    hy = ey + L_FOREARM * math.cos(a2)

    draw_capsule(draw, shoulder, (ex, ey), 30, 24, fill, outline, width=3)
    draw_capsule(draw, (ex, ey), (wx, wy), 24, 18, fill, outline, width=3)
    # Hand mitten silhouette
    draw.ellipse((hx - 15, hy - 16, hx + 16, hy + 18), fill=fill, outline=outline, width=3)
    for jx, jy in (shoulder, (ex, ey)):
        draw.ellipse((jx - 3, jy - 3, jx + 3, jy + 3), fill=JOINT_DOT, outline=outline, width=2)


def draw_pelvis(
    draw: ImageDraw.ImageDraw,
    pelvis: tuple[float, float],
    lean_deg: float,
) -> None:
    """Solid sturdy hip trapezoid: boxy jacket hem flowing into the upper thighs (zero pinch)."""
    px, py = pelvis
    rad = math.radians(lean_deg)
    ux, uy = math.sin(rad), -math.cos(rad)   # spine up unit vector
    rx, ry = math.cos(rad), math.sin(rad)    # screen right unit vector

    def pt(s_right: float, s_up: float) -> tuple[float, float]:
        return (px + rx * s_right + ux * s_up, py + ry * s_right + uy * s_up)

    # Top edge meets the boxy jacket hem (-84..+64); bottom edge spans the full sturdy
    # upper-thigh mass. Sides taper only ~8-10px over a 60px drop: solid hips, no waist pinch.
    pelvis_poly = [
        pt(-82, 4),    # near top (matches jacket hem)
        pt(+64, 4),    # far top (matches jacket hem)
        pt(+56, -56),  # far bottom (full sturdy hip/upper-thigh width)
        pt(-72, -56),  # near bottom (full sturdy hip/upper-thigh width)
    ]
    draw.polygon(pelvis_poly, fill=PELVIS_FILL, outline=BODY_LINE)
    draw.line(pelvis_poly + [pelvis_poly[0]], fill=BODY_LINE, width=3, joint='curve')
    # Subtle center-seam cue. In the gentle ~25-30 deg 3/4 right view the trouser seam
    # drifts toward the FAR (facing) side of the hips. Placed in the upper far flank so it
    # stays clear of the near thigh (covers to ~+8 from midline) AND the near forearm/hand
    # swinging across the right hip on frames 05/06 (wrist cap reaches ~+40, hand ~+55 below).
    draw.line([pt(+42, 2), pt(+48, -12)], fill=BODY_LINE, width=2)


def draw_torso_and_head(
    draw: ImageDraw.ImageDraw,
    pelvis: tuple[float, float],
    lean_deg: float,
    head_tilt_deg: float,
) -> tuple[tuple[float, float], tuple[float, float], float]:
    """Draw torso & 3/4 right-facing head. Returns (near_shoulder, far_shoulder, crown_y)."""
    px, py = pelvis
    rad = math.radians(lean_deg)
    ux, uy = math.sin(rad), -math.cos(rad)   # spine up unit vector
    rx, ry = math.cos(rad), math.sin(rad)    # screen right unit vector

    def pt(s_right: float, s_up: float) -> tuple[float, float]:
        return (px + rx * s_right + ux * s_up, py + ry * s_right + uy * s_up)

    # Boxy sturdy gentle-3/4 bomber jacket torso matched to ref-adham-build.png /
    # sheet-1-core.png Col 0 & Col 2 (~164px chest, ~148px boxy hem; gentle ~25-30deg
    # right turn, NOT a narrow 60deg side profile)
    torso_poly = [
        pt(-92, 178),  # near shoulder top
        pt(-60, 198),  # near collar (fuller)
        pt(+52, 196),  # far collar (fuller)
        pt(+72, 174),  # far shoulder top
        pt(+70, 64),   # far rib
        pt(+64, 4),    # far hip hem (boxy, NOT pinched)
        pt(-84, 4),    # near hip hem
        pt(-90, 68),   # near rib
    ]
    draw.polygon(torso_poly, fill=BODY_FILL, outline=BODY_LINE)
    draw.line(torso_poly + [torso_poly[0]], fill=BODY_LINE, width=3, joint='curve')

    # Wide open-jacket white henley V-panel + sunglasses cue (locks sturdy gentle-3/4 chest in every pose)
    shirt_poly = [pt(+2, 188), pt(+46, 186), pt(+46, 8), pt(+4, 8)]
    draw.polygon(shirt_poly, fill=(244, 241, 234), outline=BODY_LINE)
    draw.line(shirt_poly + [shirt_poly[0]], fill=BODY_LINE, width=2)
    # Clipped aviator sunglasses silhouette on chest
    sg1 = pt(+20, 136)
    sg2 = pt(+36, 136)
    draw.ellipse((sg1[0] - 8, sg1[1] - 11, sg1[0] + 8, sg1[1] + 11), fill=(72, 70, 66), outline=(42, 40, 38), width=2)
    draw.ellipse((sg2[0] - 8, sg2[1] - 11, sg2[0] + 8, sg2[1] + 11), fill=(72, 70, 66), outline=(42, 40, 38), width=2)
    draw.line([sg1, sg2], fill=(42, 40, 38), width=2)

    # Jacket collar band + BOTH lapels framing the wide-open henley (visible in all 8 columns)
    draw.line([pt(-60, 196), pt(+52, 194)], fill=BODY_LINE, width=2)  # collar band behind neck
    draw.line([pt(-60, 196), pt(-22, 150), pt(-10, 90), pt(-6, 14)], fill=BODY_LINE, width=3, joint='curve')   # near lapel
    draw.line([pt(+52, 194), pt(+46, 150), pt(+48, 90), pt(+46, 14)], fill=BODY_LINE, width=3, joint='curve')  # far lapel
    # Belt/hem line
    draw.line([pt(-82, 18), pt(+62, 18)], fill=BODY_LINE, width=2)

    # Neck & shoulder mass (fuller so the far shoulder stays clearly visible on 05/06)
    neck_base = pt(+12, 194)
    neck_top = pt(+16, 194 + NECK_LEN)
    draw_capsule(draw, neck_base, neck_top, 21, 19, BODY_FILL, BODY_LINE, width=3)

    # Head center (3/4 right profile, fuller jaw/head width matching idle.webp)
    hr = math.radians(lean_deg + head_tilt_deg)
    hux, huy = math.sin(hr), -math.cos(hr)
    hrx, hry = math.cos(hr), math.sin(hr)
    hcx = neck_top[0] + hux * 54 + hrx * 4
    hcy = neck_top[1] + huy * 54 + hry * 4

    def hpt(sx: float, sy: float) -> tuple[float, float]:
        return (hcx + hrx * (sx * 1.08) - hux * sy, hcy + hry * (sx * 1.08) - huy * sy)

    # Hair volume dome on top/back (gives exact curly-hair bounding height)
    hair_pts = [
        hpt(-44, 6),
        hpt(-48, -22),
        hpt(-36, -54),
        hpt(-8, -66),
        hpt(24, -62),
        hpt(42, -44),
        hpt(46, -24),
        hpt(30, -28),
        hpt(4, -30),
        hpt(-22, -22),
        hpt(-34, 4),
    ]
    draw.polygon(hair_pts, fill=HAIR_COL, outline=BODY_LINE)
    draw.line(hair_pts + [hair_pts[0]], fill=BODY_LINE, width=3, joint='curve')

    # Face oval + distinct 3/4 nose & chin pointing RIGHT
    face_pts = [
        hpt(-34, -22),
        hpt(6, -30),
        hpt(38, -22),
        hpt(44, -2),
        hpt(52, 10),   # nose tip pointing right
        hpt(44, 18),
        hpt(42, 34),
        hpt(26, 48),   # chin
        hpt(2, 52),
        hpt(-22, 38),
        hpt(-34, 12),
    ]
    draw.polygon(face_pts, fill=BODY_FILL, outline=BODY_LINE)
    draw.line(face_pts + [face_pts[0]], fill=BODY_LINE, width=3, joint='curve')
    # Eye line & ear cue
    draw.line([hpt(10, -4), hpt(26, -4)], fill=BODY_LINE, width=3)
    draw.line([hpt(34, -4), hpt(44, -4)], fill=BODY_LINE, width=3)
    draw.line([hpt(22, 26), hpt(38, 24)], fill=BODY_LINE, width=2)  # smile hint
    draw.ellipse((hpt(-34, 6)[0] - 8, hpt(-34, 6)[1] - 12, hpt(-34, 6)[0] + 8, hpt(-34, 6)[1] + 12),
                 fill=HEAD_SHADE, outline=BODY_LINE, width=2)

    crown_y = min(y for _, y in hair_pts)
    near_shoulder = pt(-76, 168)
    far_shoulder = pt(+62, 166)
    return near_shoulder, far_shoulder, crown_y


def load_font(size: int) -> ImageFont.ImageFont:
    for path in ('C:/Windows/Fonts/arialbd.ttf', 'C:/Windows/Fonts/arial.ttf'):
        if Path(path).exists():
            return ImageFont.truetype(path, size)
    return ImageFont.load_default()


def render_sheet(frames: list[dict], out_path: Path, title: str) -> None:
    im = Image.new('RGB', (W, H), PAPER)
    draw = ImageDraw.Draw(im)
    font = load_font(15)
    small = load_font(12)

    # Subtle horizontal reference line at median standing crown & dashed ground line
    for x in range(28, W - 28, 18):
        draw.line([(x, GROUND_Y), (min(x + 10, W - 28), GROUND_Y)], fill=GROUND_COL, width=2)

    # Legend in top-left corner (clear of all figures)
    draw.text((22, 6), title, fill=LABEL_COL, font=small)
    draw.rectangle((W - 332, 8, W - 320, 18), fill=NEAR_FILL, outline=NEAR_LINE)
    draw.text((W - 314, 5), 'NEAR (FRONT)', fill=NEAR_LINE, font=small)
    draw.rectangle((W - 196, 8, W - 184, 18), fill=FAR_FILL, outline=FAR_LINE)
    draw.text((W - 178, 5), 'FAR (BEHIND)', fill=FAR_LINE, font=small)

    crowns = []
    for cx, f in zip(COL_XS, frames):
        # Shift pelvis slightly left of column/head center to match sturdy 3/4 build
        pelvis = (cx - 12, HIP_BASE_Y + f['bob'])
        near_hip = (pelvis[0] - 34, pelvis[1])
        far_hip = (pelvis[0] + 30, pelvis[1] + 2)

        # Compute far shoulder matching torso_poly/draw_torso_and_head
        rad = math.radians(f['lean'])
        ux, uy = math.sin(rad), -math.cos(rad)
        rx, ry = math.cos(rad), math.sin(rad)
        far_shoulder_pre = (pelvis[0] + rx * 62 + ux * 166, pelvis[1] + ry * 62 + uy * 166)

        # 1. Far arm (behind torso)
        draw_arm(draw, far_shoulder_pre, f['far_arm'], f['far_el'], FAR_FILL, FAR_LINE)
        # 2. Far leg (behind pelvis mass)
        far_info = draw_leg(draw, far_hip, cx + 18, f['far_q'], FAR_FILL, FAR_LINE, f"{f['num']} far")
        # 3. Sturdy pelvis trapezoid (in front of far thigh, behind near thigh: solid hips, zero pinch)
        draw_pelvis(draw, pelvis, f['lean'])
        # 4. Near leg (in front of pelvis)
        near_info = draw_leg(draw, near_hip, cx - 12, f['near_q'], NEAR_FILL, NEAR_LINE, f"{f['num']} near")
        # 5. Torso + Head
        near_shoulder, _, crown_y = draw_torso_and_head(draw, pelvis, f['lean'], f['head_tilt'])
        # 6. Near arm (clearly in front of torso)
        draw_arm(draw, near_shoulder, f['near_arm'], f['near_el'], NEAR_FILL, NEAR_LINE)

        crowns.append(crown_y)
        # Subtle crown tick mark so bob is unmistakable
        draw.line([(cx - 64, crown_y), (cx - 48, crown_y)], fill=TICK_COL, width=2)
        # Bottom label (well below GROUND_Y=716)
        txt = f"{f['num']} {f['label']}"
        bbox = draw.textbbox((0, 0), txt, font=font)
        tw = bbox[2] - bbox[0]
        draw.text((cx - tw / 2, GROUND_Y + 14), txt, fill=LABEL_COL, font=font)

        print(
            f"Frame {f['num']} ({f['label']:18s}): crownY={crown_y:5.1f}  "
            f"bob={f['bob']:+3d}  nearReach={near_info['ratio']:.2f}  farReach={far_info['ratio']:.2f}"
        )

    im.save(out_path)
    print(f'Saved {out_path} ({im.size[0]}x{im.size[1]}), crown range {min(crowns):.1f}..{max(crowns):.1f}')


def main() -> None:
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    render_sheet(FRAMES[:4], OUT_DIR / 'walk-guide-a.png', 'WALK GUIDE A  (FRAMES 1-4  |  3/4 RIGHT  |  NEAR LEG LEADS)')
    render_sheet(FRAMES[4:], OUT_DIR / 'walk-guide-b.png', 'WALK GUIDE B  (FRAMES 5-8  |  3/4 RIGHT  |  FAR LEG LEADS)')


if __name__ == '__main__':
    main()
