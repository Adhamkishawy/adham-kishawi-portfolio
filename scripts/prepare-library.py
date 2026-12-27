"""The library's painted things: twenty spines and what stands beside them
(specs/013-companion-life). Cut from art/014-companion-life into
public/studio/near/. Safe to run again. From the repo root:
python scripts/prepare-library.py"""
import os
import re
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

ART, OUT = 'art/014-companion-life/', 'public/studio/near/'
# The cloths of the page (src/lib/bookshelf.ts): each painting is brought to its
# cloth's colour, so a title keeps the contrast it was chosen for.
CLOTH = {m[0]: tuple(int(m[1][i:i + 2], 16) for i in (0, 2, 4)) for m in re.findall(
    r"(\w+): \{ label: \{[^}]*\}, cloth: '#(\w{6})'", open('src/lib/bookshelf.ts', encoding='utf8').read())}


def flood(mask, seed):
    """Everything of `mask` that is joined to `seed` (y, x)."""
    im = Image.fromarray((mask * 255).astype(np.uint8)).copy()
    ImageDraw.floodfill(im, (int(seed[1]), int(seed[0])), 128)
    return np.asarray(im) == 128


def cut(path, pocket=0):
    """The things on a sheet, left to right, each with its own alpha."""
    rgb = np.asarray(Image.open(path).convert('RGB')).astype(np.float32)
    paper = np.median(np.concatenate([rgb[:12].reshape(-1, 3), rgb[-12:].reshape(-1, 3)]), 0)
    dist = np.sqrt(((rgb - paper) ** 2).sum(-1))
    light = dist < 24
    light[0] = light[-1] = True
    light[:, 0] = light[:, -1] = True
    back = flood(light, (0, 0))
    if pocket:  # paper closed in by the thing itself: flat, and no smaller than `pocket`
        left = light & ~back & (dist < 20)
        while left.any():
            spot = flood(left, np.argwhere(left)[0])
            if spot.sum() > pocket and dist[spot].mean() < 11:
                back |= spot
            left &= ~spot
    solid = Image.fromarray((~back * 255).astype(np.uint8)).filter(ImageFilter.MinFilter(3)).filter(ImageFilter.MaxFilter(3))
    a = np.asarray(solid.filter(ImageFilter.GaussianBlur(0.8))).astype(np.float32) / 255
    a = np.clip((a - 0.35) / 0.5, 0, 1)
    # No light rim: what the paper lent to the edge is taken back.
    clean = np.where(a[..., None] > 0.02, (rgb - paper * (1 - a[..., None])) / np.maximum(a[..., None], 0.02), rgb)
    whole = Image.fromarray(np.dstack([np.clip(clean, 0, 255), a * 255]).astype(np.uint8))
    left, out = np.asarray(solid) > 0, []
    while left.any():
        thing = flood(left, np.argwhere(left)[0])
        left = left & ~thing
        if thing.sum() < 3000:
            continue
        near = np.asarray(Image.fromarray((thing * 255).astype(np.uint8)).filter(ImageFilter.MaxFilter(5))) > 0
        alone = np.asarray(whole).copy()
        alone[~near, 3] = 0
        piece = Image.fromarray(alone)
        box = piece.getchannel('A').point(lambda v: 255 if v > 40 else 0).getbbox()
        out.append((box[0], piece.crop(box)))
    return [piece for _, piece in sorted(out, key=lambda pair: pair[0])]


def to_cloth(piece, name):
    px = np.asarray(piece).astype(np.float32)
    body = px[..., :3][px[..., 3] > 200]
    lum = body.mean(1)
    middle = body[(lum > np.percentile(lum, 25)) & (lum < np.percentile(lum, 90))].mean(0)
    px[..., :3] = np.clip(px[..., :3] * (np.array(CLOTH[name], np.float32) / middle), 0, 255)
    return Image.fromarray(px.astype(np.uint8))


def save(im, name, q=82):
    im.save(f'{OUT}{name}.webp', quality=q, method=6)
    print(name, im.size, os.path.getsize(f'{OUT}{name}.webp') // 1024, 'KB')


ORDER_A = ['navy', 'sand', 'rust', 'olive', 'linen', 'plum', 'teal', 'tobacco', 'slate', 'oxblood']
ORDER_B = ORDER_A
if __name__ == '__main__':
    for sheet, order in (('a', ORDER_A), ('b', ORDER_B)):
        books = cut(f'{ART}books-{sheet}.jpg')
        assert len(books) == 10, len(books)
        for piece, name in zip(books, order):
            if name in CLOTH:
                if name == 'linen' and sheet == 'a':  # its ribbon hangs over the shelf's edge: cut at the sole
                    solid = np.asarray(piece.getchannel('A')) > 128
                    piece = piece.crop((0, 0, piece.width, int(np.where(solid.sum(1) > piece.width * .6)[0].max()) + 1))
                save(to_cloth(piece, name), f'spine-{sheet}-{name}')
            if name == 'olive':
                save(to_cloth(piece, 'forest'), f'spine-{sheet}-forest')
    things = cut(f'{ART}shelf-things.jpg', pocket=60)
    assert len(things) == 7, len(things)
    for piece, name in zip(things, ['plant', 'globe', 'camera', 'pile', 'bookend', 'tea', 'clock']):
        if name in ('plant', 'globe', 'camera', 'clock'):
            piece.thumbnail((300, 300), Image.LANCZOS)
            save(piece, f'shelf-{name}')
