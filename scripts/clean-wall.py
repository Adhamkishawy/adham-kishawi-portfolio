"""Takes the last trace of the old cork board (one thin upright line) out of the painted wall,
so nothing stands beside the board when the camera comes close. Safe to run again.
Run from the repo root: python scripts/clean-wall.py"""
import numpy as np
from PIL import Image

PATH = 'public/studio/scene/wall'
X0, X1, Y0, Y1 = 1919, 1937, 752, 1050  # the line and a little wall around it

wall = Image.open(f'{PATH}.webp').convert('RGB')
a = np.asarray(wall, np.float32).copy()
left = a[Y0:Y1, X0 - 12:X0].mean(1, keepdims=True)
right = a[Y0:Y1, X1:X1 + 12].mean(1, keepdims=True)
t = np.linspace(0, 1, X1 - X0, dtype=np.float32)[None, :, None]
grain = a[Y0:Y1, X0 - (X1 - X0) - 12:X0 - 12]
grain = grain - grain.mean(1, keepdims=True)
a[Y0:Y1, X0:X1] = left * (1 - t) + right * t + grain * 0.6
out = Image.fromarray(a.clip(0, 255).astype(np.uint8))
out.save(f'{PATH}.webp', quality=88, method=6)
small = Image.open(f'{PATH}-sm.webp').size
out.resize(small, Image.LANCZOS).save(f'{PATH}-sm.webp', quality=80, method=6)
print(out.size, small)

# What the wall goes on as, above its painting: a tall phone looks higher than it reaches.
top = np.asarray(out, np.float32)[4:24].mean(0, keepdims=True)
Image.fromarray(np.repeat(top, 8, 0).clip(0, 255).astype(np.uint8)).resize((1200, 8), Image.LANCZOS).save(
    f'{PATH}-top.webp', quality=90, method=6
)
