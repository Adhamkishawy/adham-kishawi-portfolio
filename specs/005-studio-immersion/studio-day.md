# 005 completion: "A Day in the Studio" — build plan and art contract

> **Superseded in part (2026-12-25).** The art contract below still holds. The layout does not: panels, pinned
> timelines and the phone vignettes of §2 were replaced by the split framing. See Amendment B in
> [spec.md](./spec.md).

Direction: [docs/rnd/05-studio-day-direction.md](../../docs/rnd/05-studio-day-direction.md) (tone §4b wins over everything
here). This file is the **contract between the code and the art**: the code is built first against the
spike art (`art/005-spike/`), and the final art only has to match the file names, sizes and focal points
below to drop in without code changes.

## 1. Order of work

| # | Step | Needs new art? | Status |
|---|---|---|---|
| 1 | Calm cinematic Home motion (hero entrance, ambient life, section reveals) | No | done 2026-12-16; the first-visit `StudioIntro` veil (T022–T024) is retired, the CSS hero entrance replaces it |
| 2 | Station engine on the spike art (camera, light plates, lamp flood, mobile, reduced motion) | No (spike art as placeholder) | done 2026-12-17 (`8b6d44e`) |
| 3 | Restore FAQ / privacy e2e coverage, full e2e + axe pass | No | coverage restored (`7574ef4`, `02b8ace`); full pass = tasks T045 |
| 4 | Final art drop-in (§4) + mature hero figure + portfolio cover screenshot | **Yes** | done 2026-12-17: five plates at 3200×1800 (`38070fe`, `32f54fa`), figure (`38070fe`), full-bleed hero (`32f54fa`); portfolio cover screenshot still open |
| 5 | Visual QA EN/AR × day/night × 1440/1024/768/390 × reduced motion, then deploy with Adham's approval | No | QA = tasks T046; deploy = T047 (owner-gated) |

## 2. Station engine (step 2)

- **DOM contract.** Each Home section carries `data-station="<id>"` with ids
  `desk` (hero), `monitor` (featured work), `shelf` (skills), `board` (services + process),
  `frames` (experience), `door` (contact). Content stays server-rendered from Payload; the engine only
  adds visuals around it. Sections without content are skipped and the camera goes straight to the next
  station.
- **Desktop ≥ 1024 px.** A sticky stage holds the wide painting as layered images. Between two stations
  a pinned, scrubbed GSAP timeline moves the camera (translate + scale on one wrapper, computed with a
  cover-and-focus function like `iscCover` in `src/components/ui/inkwell-scroll-comic.tsx`) from the
  previous focal point to the next. The content panel of each station sits on its own surface so text
  contrast never depends on the art.
- **Time of day.** Light plates (`morning`, `noon`, `golden`, `dusk`, `night`) of the same composition
  are cross-faded on the same scroll progress. Under the visitor's Lamp-on theme the sequence is
  `dusk → night` only (night shift).
- **Lamp flood.** At the `door` station the desk lamp switches on: a warm radial light grows from the
  lamp's focal point until the night plate is fully visible (the Inkwell "disc flood" mechanic, as
  light, not a red disc).
- **Smooth scroll.** Lenis, one instance, wired to ScrollTrigger (`lenis.on('scroll', ScrollTrigger.update)`,
  GSAP ticker drives `lenis.raf`), destroyed on gate change. Off under reduced motion, save-data and
  coarse pointers if it hurts native feel.
- **Mobile < 1024 px.** No pinning longer than one screen. Each station shows a cropped vignette of the
  same painting (CSS `object-position` from its focal point) at its own time of day; plates cross-fade
  per section, no camera.
- **Reduced motion / JS off.** Every station renders statically with its vignette at its own time of
  day; no scrub, no Lenis.
- **Budgets.** LCP stays the hero H1 text. Plates load lazily after the first (morning) plate; AVIF/WebP;
  only transform/opacity animate; one rAF (GSAP ticker); everything pauses off-screen/hidden.

## 3. Focal points (fractions of the wide painting, measured on the spike)

| Station / point | fx | fy | zoom (desktop) |
|---|---|---|---|
| desk (hero, wide view) | 0.20 | 0.58 | 1.00 |
| monitor (screen centre) | 0.20 | 0.57 | 2.60 |
| lamp head (flood origin) | 0.29 | 0.53 | — |
| shelf | 0.43 | 0.58 | 1.90 |
| board | 0.57 | 0.47 | 2.10 |
| frames | 0.68 | 0.45 | 2.10 |
| door (+ mailbox at 0.72, 0.63) | 0.84 | 0.58 | 1.70 |

If the final painting moves an object, only this table changes.

## 4. Art contract (step 4)

All pieces in the style and tone of §4b of the direction file, same composition across plates
(objects must not move between times of day; only light changes — the spike proved this works).

| File (served from `public/studio/day/`) | Size | Notes |
|---|---|---|
| `wide-morning.webp` | ≥ 3200 × 1800 (16:9) | cool soft light, lamp off |
| `wide-noon.webp` | same | neutral bright light, short shadows |
| `wide-golden.webp` | same | warm amber, long shadows (spike B) |
| `wide-dusk.webp` | same | blue hour, window dim, lamp off |
| `wide-night.webp` | same | dark room lit by the desk lamp, lamp on |
| `monitor-screen.json` | — | the monitor's screen rectangle in wide-image fractions, for overlaying the live project card |
| `figure-adham.png` | ≥ 1400 px tall, transparent | mature painted figure (hero), cut out |

- The generator currently tops out at **1344 × 756**. To reach the sizes above without cost, upscale
  locally with Real-ESRGAN (`realesrgan-ncnn-vulkan`, open source, runs on the RTX 3050) — needs
  Adham's OK before downloading the binary — or ask the generator for tiles and stitch.
- Provenance for every file goes in `public/studio/CREDITS.md`.

## 5. Drop-in checklist (when the art arrives)

1. Export to the names/sizes above, run the cutout script for the figure (`scripts/extract-hero-mascot.py` pattern).
2. Re-measure §3 on the final wide painting; update the table and the constants file only.
3. Replace the chibi in the hero with `figure-adham.png`; retake the portfolio project's cover screenshot
   and add it to `content/seed/starter-content.json` visuals (seed fills an empty visuals array only).
4. Visual QA (step 5), then ask Adham for deploy approval (`seed:starter:remote` also needs approval).
