# 05 — Art Direction: "A Day in the Studio" (decided 2026-12-16)

> Decided by Adham on 2026-12-16 after the 001–005 review. **Scope (Adham, 2026-12-16): this is the
> completion target of Feature 005, not a new feature. Nothing after 005 (mascot runtime, tour,
> audio, Ask-me) starts until the studio reaches this bar.** It **extends** "The Studio, Unfolded"
> (00-decisions §2); it does not replace it. Where this file and 03-visual-concept.md disagree,
> this file wins for layout, motion and art. 00-decisions.md still wins overall.
> Goal: a site that can stand next to Awwwards Site-of-the-Day entries. That is a quality bar,
> never a claim we put on the site.

## 1. Visual thesis
**Scroll is the clock.** The visitor arrives in Adham's studio in the morning. Each scroll station
is a spot in the same room, and the light moves with them: morning → noon → golden hour → dusk.
By the contact section the lamp switches on by itself, and the footer is the studio at night with
Adham waving goodbye at the door. One room, one day, one continuous story.

Why this wins: it turns three systems we already own (Daylight/Lamp-on, seasons, the mascot)
into the narrative itself, instead of decorations bolted onto a standard section stack.

## 2. Stations (section sequence)
Every station is a **generic** spot in the room (Principle III: new content never needs new art).

| # | Time | Room spot | Content (from Payload) | Signature moment |
|---|---|---|---|---|
| 1 | Morning | Desk + window (wide) | Name, role, value line, CTAs, intent chips | Sunrise intro: window light sweeps in, H1 sets word by word, Adham looks up and waves |
| 2 | Late morning | Monitor (close-up) | Featured case studies (any number) | The monitor screen *is* the carousel: scrolling swaps projects on screen; "Explore" zooms into the screen into the case study |
| 3 | Noon | Bookshelf | Skills/stack groups | Each group is a shelf; book spines carry the skill names (HTML text on generic spines) |
| 4 | Afternoon | Cork board | Services + process | Cards pinned to the board; process steps as a pinned string path |
| 5 | Golden hour | Wall of frames | Experience timeline (work history; no education section, Adham 2026-12-16) | Frames catch the warm light one by one, newest first |
| 6 | Dusk → night | Door + mailbox | Contact CTA, channels | The lamp clicks on by itself; the room shifts to Lamp-on lighting |
| — | Night | Footer | Socials, coffee line | Adham at the door, waves, turns off the monitor |

## 3. Time of day vs. the visitor's theme
- The **scene lighting** follows scroll (art layers + a light overlay).
- The **UI theme** (text/surface colours) stays the visitor's Daylight/Lamp-on choice and must
  keep AA contrast at every scroll point; content panels carry their own surface.
- In Lamp-on mode the day becomes a **night shift**: evening → late night → small hours, with the
  lamp always on. Same stations, different light set.
- Reduced motion: no scrub. Each station renders at its own fixed time of day.

## 4. Desktop vs. mobile
- Desktop (≥ 1024 px): stations are framed views of one wide room painting; the camera
  pans/zooms between them with a pinned scrubbed timeline per transition.
- Mobile: no horizontal camera. Stations stack vertically as cropped vignettes of the same art;
  the time-of-day light still changes per station. No pinning longer than one screen.
- JS off: the stations render as normal sections with their static vignette at final state.

## 4b. Tone: elegant, never childish (Adham, 2026-12-16)
- Art: refined editorial illustration. Clean confident line, muted palette, gouache restraint,
  believable proportions and light. No toy-like props, no faces on objects, no emoji energy.
- Motion: calm and cinematic. Light that moves, slow depth parallax, steam, a monitor that
  glows, precise type reveals, long soft easing. **Banned:** googly or cursor-following eyes,
  bobbing, bouncy pops, wobbly sway, springy overshoot, confetti.
- References (Brusha, Inkwell, Orbit) are used for their mechanics only, never their tone.
- The chibi hero character is retired (Adham, 2026-12-16). The hero shows a mature painted figure
  of Adham (natural proportions, same style as `art/005-portrait`), still or with minimal motion.
  The later animated mascot (006+) must follow the same mature style.

## 5. Type, colour, layout
- Type is promoted to a hero element: H1 at display scale (clamp up to ~9–10 rem), Arabic and English
  set as equals. **Amended 2027-01-01 (Adham via `/grill-me`):** Display for major moments (`h1`/`h2`,
  wall/station titles, `AK` monogram, open book title/cover, companion name) is **Quintessential**
  (EN, 400) + **Aref Ruqaa** (AR, Arabic subsets only) to match the ink-and-paper studio; body,
  sub-headings (`h3`–`h6`), cards, UI, kickers, emails, and small/vertical props stay **IBM Plex**
  (replaces Baloo Bhaijaan 2). Headlines set per word for the reveal, with an unsplit accessible name.
- Palette: the warm-paper/cobalt tokens stay (00-decisions §4); the time-of-day light is art, not
  token changes.
- **Removed:** the free-floating gutter furniture (door, bookcase, window, clock on the page edges)
  — it mixed a flat line-art style with the painted hero. The room itself replaces it.

## 6. Motion stack
- GSAP + ScrollTrigger (already installed) own every scroll-linked property.
- Smooth scroll: **Lenis** (small, ScrollTrigger-friendly). Locomotive Scroll rejected (heavier,
  owns the scroll container). Lenis is skipped entirely under reduced motion and on coarse
  pointers if it hurts native feel.
- **No Three.js in v1.** The scene is 2D layered art; light is CSS blend/opacity layers. A shader
  is reconsidered only if a specific effect needs it.
- CSS for hover/focus/tap; React `<ViewTransition>` for page changes (already in place).

## 7. Art pipeline (manual milestone, outside spec-kit)
- Style bible: the current painted studio (`art/style-reference/hero-studio-day.jpg`, moved out of `public/` in 005 T051) +
  Concept C (`concepts/concept-c-mascot-pop.png`). Never the private `references/` photos.
- Generator: Antigravity (`agy`, Gemini image model, free tier). Pieces are generated on flat
  backgrounds, cut out with a flood-fill cutout script (the retired `scripts/extract-hero-mascot.py` pattern; 005 used `art/005-hero-figure/NOTES.md`), and
  normalised (palette, outline colour, key light top-left).
- Spike first (Principle VIII): one wide room painting + the same room at golden hour + one station
  close-up (monitor). Pass = same room, same line weight, same palette, no visible seams.
- Expected set (~15–20 pieces): wide room (day base), light/overlay plates for 4 times of day,
  monitor close-up with an empty screen, shelf, cork board, postcard wall, door + mailbox, night
  footer, mobile vignette crops, plus the mascot poses the stations need.
- Provenance: every generated file is listed in `public/studio/CREDITS.md` with the tool and date.

## 8. Content and submission (updated 2026-12-16)
- Adham is **not** submitting to Awwwards; the bar is the quality level only. No domain or
  submission fee is needed for this feature.
- Adham asked for realistic filler content that he will edit later from the dashboard. Filler
  replaces the "DEMO —" seed text for projects, services, process, FAQ and experience, and stays in
  the seed file (editable, never hardcoded). **No testimonials section at all** (Adham,
  2026-12-16): the Home page does not render one; the dashboard collection stays unused.
- No education section: work experience only (Adham, 2026-12-16). Craft Crew may be named.
- About photo: the photographic portrait generated from Adham's own photos at his request
  (`public/images/adham-portrait.webp`, provenance `art/005-portrait/NOTES.md`).
