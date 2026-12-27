"""The long plank under his books on About: the front board of the painted shelf.

Run from the project root: python scripts/prepare-plank.py
Reads public/studio/near/case-shelf.webp, writes public/studio/near/plank.webp:
one row of the shelf, empty above and the plank along its foot, so CSS can
repeat it for every row the books need.
"""
from PIL import Image

SHELF = 'public/studio/near/case-shelf.webp'
OUT = 'public/studio/near/plank.webp'
BOARD = (45, 308, 1085, 343)  # the board's front edge, with its drawn outline
ROW = 12.4  # a row is this many planks tall: --plank in .book-row

board = Image.open(SHELF).convert('RGBA').crop(BOARD)
row = Image.new('RGBA', (board.width, round(board.height * ROW)), (0, 0, 0, 0))
row.paste(board, (0, row.height - board.height))
row.save(OUT, quality=86, method=6)
print(OUT, row.size)
