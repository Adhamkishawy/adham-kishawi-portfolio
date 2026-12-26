"""The phone size of each painting of the day, from the full one.

  public/studio/day/wide-<look>.webp  ->  wide-<look>-sm.webp, 1344 x 756

Safe to run again. Run from the repo root: python scripts/prepare-day-plates.py"""
from glob import glob
from os.path import getsize

from PIL import Image

for path in sorted(glob('public/studio/day/wide-*.webp')):
    if path.endswith('-sm.webp'):
        continue
    small = path.replace('.webp', '-sm.webp')
    Image.open(path).convert('RGB').resize((1344, 756), Image.LANCZOS).save(small, quality=76, method=6)
    print(small, getsize(small) // 1024, 'KB')
