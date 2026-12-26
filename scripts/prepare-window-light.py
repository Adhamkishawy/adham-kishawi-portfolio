"""Late sun through the studio window, fallen across the wall where the cork board and the
frames hang (specs/012, SUN_PATCH of src/lib/studio-scene.ts): two sashes of panes, leaning
with the sun, soft at their edges. The wall is already as pale as sunlight, so what is
painted is the shade around the light.
Run from the repo root: python scripts/prepare-window-light.py"""
import numpy as np
from PIL import Image, ImageDraw, ImageFilter as F

W, H, S = 1200, 684, 2  # the plate is 1000 x 570 world units
LEAN = 0.36             # how far the light slides sideways as it comes down

mask = Image.new('L', (W * S, H * S), 0)
d = ImageDraw.Draw(mask)
slide = lambda x, y: ((x + (y - H / 2) * -LEAN) * S, y * S)
for left in (70, 420, 770):            # a sash
    for col in (0, 1):
        for row in (0, 1, 2):
            x, y = left + 60 + col * 142, 34 + row * 208
            d.polygon([slide(x, y), slide(x + 126, y), slide(x + 126, y + 190), slide(x, y + 190)], fill=255)
mask = mask.filter(F.GaussianBlur(3.2 * S)).resize((W, H), Image.LANCZOS)
a = np.asarray(mask, np.float32) / 255
rng = np.random.default_rng(12)       # watercolour never dries evenly
wash = Image.fromarray((rng.random((12, 20)) * 255).astype(np.uint8)).resize((W, H), Image.BICUBIC).filter(F.GaussianBlur(24))
a = (1 - a) * (0.75 + 0.25 * np.asarray(wash, np.float32) / 255)
fade = np.clip(np.minimum(np.arange(W), np.arange(W)[::-1]) / 130, 0, 1)
a *= fade[None] * np.clip(np.minimum(np.arange(H), np.arange(H)[::-1]) / 60, 0, 1)[:, None]
rgb = np.full((H, W, 3), (112, 70, 48), np.uint8)
img = Image.fromarray(np.dstack([rgb, (a * 78).astype(np.uint8)]), 'RGBA')
img = img.resize((700, 399), Image.LANCZOS)  # soft light holds no detail
img.save('public/studio/scene/sun-patch.webp', quality=50, alpha_quality=55, method=6)
img.resize((420, 239), Image.LANCZOS).save('public/studio/scene/sun-patch-sm.webp', quality=50, alpha_quality=55, method=6)
print(img.size)
