"""Generate public/og-studio.jpg (1200x630) from the painted studio art.

Source: public/studio/day/wide-golden.webp — the 16:9 painted studio room
(desk/window on the left, bookshelf in the center, door on the right).

Pipeline (Pillow only, same dependency as scripts/process_sprites.py):
  1. Convert to RGB (any alpha is composited onto warm paper white).
  2. Scale to COVER 1200x630 with LANCZOS, horizontally centered, with a
     slightly upward-biased vertical crop so the window top, desk, bookshelf
     and door all stay framed.
  3. Add a very subtle warm umber vignette along the bottom edge — NO text
     overlay, so the same image stays clean for both EN and AR shares.
  4. Save a progressive JPEG (quality=86, optimize=True), hard-capped below
     220 KB (soft target 160 KB).

Run from the repo root: python scripts/generate-og-image.py
"""

from __future__ import annotations

from pathlib import Path

from PIL import Image

REPO_ROOT = Path(__file__).resolve().parents[1]
SOURCE = REPO_ROOT / "public" / "studio" / "day" / "wide-golden.webp"
OUTPUT = REPO_ROOT / "public" / "og-studio.jpg"

OG_W, OG_H = 1200, 630
SOFT_TARGET_BYTES = 160_000
HARD_MAX_BYTES = 220_000

# Fraction of the vertical cover slack kept ABOVE the crop window. 0.5 would be
# dead-center; a smaller share biases the crop upward (keeps the window top).
VERTICAL_TOP_SHARE = 0.36

# Bottom-edge editorial vignette: warm umber, ~14% max alpha (within the
# 12-16% band), spanning the bottom ~22% of the frame, smoothstep-faded to 0%.
VIGNETTE_RGB = (0x1E, 0x18, 0x12)
VIGNETTE_MAX_ALPHA = 0.14
VIGNETTE_BAND = 0.22


def load_rgb(path: Path) -> Image.Image:
    src = Image.open(path)
    has_alpha = src.mode in ("RGBA", "LA") or (
        src.mode == "P" and "transparency" in src.info
    )
    if has_alpha:
        rgba = src.convert("RGBA")
        flat = Image.new("RGB", rgba.size, (244, 239, 230))  # warm paper white
        flat.paste(rgba, mask=rgba.getchannel("A"))
        return flat
    return src.convert("RGB")


def cover_crop(img: Image.Image) -> Image.Image:
    scale = max(OG_W / img.width, OG_H / img.height)
    resized = img.resize(
        (round(img.width * scale), round(img.height * scale)),
        Image.Resampling.LANCZOS,
    )
    left = (resized.width - OG_W) // 2
    top = round((resized.height - OG_H) * VERTICAL_TOP_SHARE)
    return resized.crop((left, top, left + OG_W, top + OG_H))


def add_bottom_vignette(img: Image.Image) -> Image.Image:
    band_top = round(OG_H * (1.0 - VIGNETTE_BAND))
    ramp = Image.new("L", (1, OG_H), 0)
    span = (OG_H - 1) - band_top
    for y in range(band_top, OG_H):
        t = (y - band_top) / span
        smooth = t * t * (3.0 - 2.0 * t)  # smoothstep: fades smoothly to 0%
        ramp.putpixel((0, y), round(255 * VIGNETTE_MAX_ALPHA * smooth))
    mask = ramp.resize((OG_W, OG_H))
    vignette = Image.new("RGB", (OG_W, OG_H), VIGNETTE_RGB)
    img.paste(vignette, (0, 0), mask)
    return img


def main() -> int:
    if not SOURCE.is_file():
        raise SystemExit(f"source art not found: {SOURCE}")

    out = add_bottom_vignette(cover_crop(load_rgb(SOURCE)))
    if out.size != (OG_W, OG_H):
        raise SystemExit(f"unexpected output size {out.size}, wanted {OG_W}x{OG_H}")

    out.save(OUTPUT, "JPEG", quality=86, optimize=True, progressive=True)

    size = OUTPUT.stat().st_size
    rel = OUTPUT.relative_to(REPO_ROOT).as_posix()
    print(f"{rel}: {OG_W}x{OG_H}, {size} bytes")
    if size >= HARD_MAX_BYTES:
        raise SystemExit(f"{rel} is {size} bytes — over the {HARD_MAX_BYTES}-byte hard cap")
    if size > SOFT_TARGET_BYTES:
        print(f"note: above the {SOFT_TARGET_BYTES}-byte soft target, still within the cap")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
