"""Things of the painted room seen close (specs/013-near-objects): pictures that carry the page's
own words. Cut from art/013-near-objects into public/studio/near/. Safe to run again.
Run from the repo root: python scripts/prepare-near.py [bookcase ...]"""
import os
import re
import sys
import numpy as np
from PIL import Image, ImageFilter

ART, OUT = 'art/013-near-objects/', 'public/studio/near/'
os.makedirs(OUT, exist_ok=True)
# `key` of prepare-scene.py (magenta -> alpha), without running that script.
src = open('scripts/prepare-scene.py', encoding='utf8').read()
exec(re.search(r'^def key\(.*?(?=^\S)', src, re.S | re.M).group(0))


def out(im, name, q=84):
    im.save(f'{OUT}{name}.webp', quality=q, method=6)
    print(name, im.size, os.path.getsize(f'{OUT}{name}.webp') // 1024, 'KB')


def bookcase():
    """The top board, and one shelf that repeats: under a board, its back, and the board below it."""
    im = key(Image.open(f'{ART}bookcase-top.jpg'))
    out(im.crop((34, 40, 1214, 146)), 'case-top')
    shelf = np.asarray(im.crop((58, 462, 1190, 806))).copy()
    shelf[..., 3] = 255
    # The posts' outer ink line is the picture's edge: no key colour may be left in it.
    shelf[:, :3, :3] = shelf[:, 3:6, :3].mean(1, keepdims=True) * .6
    shelf[:, -3:, :3] = shelf[:, -6:-3, :3].mean(1, keepdims=True) * .6
    out(Image.fromarray(shelf).convert('RGB'), 'case-shelf')


def monitor():
    """The computer's head, glass left open (.pc-shell)."""
    im = key(Image.open(f'{ART}monitor-near.jpg'))
    out(im.crop((91, 50, 1157, 781)), 'monitor')


def board():
    """The cork board: its wooden frame as a nine-slice (BAND px a side), and cork that repeats downwards."""
    im = key(Image.open(f'{ART}corkboard.jpg')).crop((85, 42, 1163, 792))
    BAND = 56
    frame = np.asarray(im).copy()
    frame[BAND:-BAND, BAND:-BAND, 3] = 0
    out(Image.fromarray(frame), 'cork-frame')
    cork = im.convert('RGB').crop((62, 66, 1026, 700)).resize((840, 552), Image.LANCZOS)
    both = Image.new('RGB', (840, 1104))
    both.paste(cork, (0, 0))
    both.paste(cork.transpose(Image.FLIP_TOP_BOTTOM), (0, 552))
    out(both, 'cork', 72)


# Each sheet's own box on the drawing, a little wide.
SHEETS = {'note-curl': (160, 70, 620, 410), 'note-torn': (630, 70, 1090, 416), 'note-yellow': (160, 424, 620, 762), 'note-blue': (630, 424, 1090, 762)}


def papers():
    im = key(Image.open(f'{ART}papers.jpg'))
    for name, box in SHEETS.items():
        sheet = im.crop(box)
        out(sheet.crop(sheet.getchannel('A').point(lambda v: 255 if v > 60 else 0).getbbox()), name, 82)


def letter():
    im = key(Image.open(f'{ART}letter.jpg'))
    sheet = im.crop(im.getchannel('A').point(lambda v: 255 if v > 60 else 0).getbbox())
    out(sheet, 'letter', 80)


def frame():
    """A picture frame with its mat, for a nine-slice: 95 px of wood, 172 px to inside the mat's bevel."""
    out(key(Image.open(f'{ART}frame-near.jpg')).crop((76, 47, 1172, 787)), 'frame', 84)


JOBS = {'frame': frame, 'letter': letter, 'bookcase': bookcase, 'monitor': monitor, 'board': board, 'papers': papers}
if __name__ == '__main__':
    for name in sys.argv[1:] or JOBS:
        JOBS[name]()
