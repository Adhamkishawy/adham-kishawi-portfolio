"""The wooden picture frame (specs/012 T022): a nine-slice image for `.framed` in globals.css.
Four mitred lengths of the painted shelf plank, lit from above, so the grain runs along each side
at any size. Safe to run again. Run from the repo root: python scripts/prepare-frame.py"""
import numpy as np
from PIL import Image, ImageFilter as F

SIZE, BAND = 480, 60
INK = np.array([42, 26, 16], np.float32)

plank = Image.open('public/studio/scene/shelf-plank.webp').convert('RGB')
wood = plank.crop((150, 13, 1170, 46)).resize((SIZE * 2, BAND), Image.LANCZOS).filter(F.GaussianBlur(.6))
# Light per side (top, right, bottom, left): the lamp and the window are above.
LIGHT = {0: 1.0, 1: .86, 2: .74, 3: .9}

yy, xx = np.mgrid[0:SIZE, 0:SIZE]
depth = np.stack([yy, SIZE - 1 - xx, SIZE - 1 - yy, xx])  # distance from each outer edge
side = depth.argmin(0)
into = depth.min(0).astype(np.float32)

out = np.zeros((SIZE, SIZE, 4), np.float32)
for k in range(4):
    # A different stretch of the plank for each side; the grain follows the side.
    a = np.asarray(wood.crop((k * 160, 0, k * 160 + SIZE, BAND)), np.float32)
    strip = np.zeros((SIZE, SIZE, 3), np.float32)
    strip[:BAND] = a
    strip = np.rot90(strip, -k)
    here = (side == k) & (into < BAND)
    # A rounded profile: bright shoulder a third of the way in, falling to the picture.
    t = into / BAND
    profile = .9 + .2 * np.exp(-((t - .3) / .16) ** 2) - .26 * np.clip((t - .62) / .38, 0, 1)
    out[here, :3] = (strip * (LIGHT[k] * profile)[..., None])[here]
    out[here, 3] = 255

# Ink: the outline, the groove, the line round the picture, the mitres.
second = np.sort(depth, 0)[1] - into
for line, strength in ((into < 4, .95), (np.abs(into - 40) < 1.3, .42), ((into >= BAND - 4) & (into < BAND), .95),
                       ((second < 2) & (into < BAND), .5)):
    out[line, :3] = out[line, :3] * (1 - strength) + INK * strength

Image.fromarray(out.clip(0, 255).astype(np.uint8), 'RGBA').save(
    'public/studio/scene/frame.webp', quality=86, method=6)
