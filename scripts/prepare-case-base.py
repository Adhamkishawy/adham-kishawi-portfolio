"""The board the Home bookcase stands on: the plank of its painted crown.

Run from the project root: python scripts/prepare-case-base.py
Reads public/studio/near/case-top.webp, writes public/studio/near/case-base.webp.
"""
from PIL import Image

TOP = 'public/studio/near/case-top.webp'
OUT = 'public/studio/near/case-base.webp'
PLANK = 37  # rows of the crown down to the ink line under its plank

crown = Image.open(TOP).convert('RGBA')
crown.crop((0, 0, crown.width, PLANK)).save(OUT, quality=88, method=6)
print(OUT, (crown.width, PLANK))
