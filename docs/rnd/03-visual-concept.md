# 03 — R&D: Visual Concept & Art Direction (researched 2026-12-09)

> **Overrides from [00-decisions.md](00-decisions.md):** the style bible / mascot base is **Concept C (`concepts/concept-c-mascot-pop.png`)**, not C-v2. The mascot is a **code-driven cut-out rig** (the existing 9-pose atlas will be replaced). Seasons are chosen in the dashboard. **Chosen concept: 3 — "The Studio, Unfolded".**

Legend: [V] verified · [S] search snippet only · [A] anecdote/vendor/self-reported · [UNVERIFIED] reasoning or rule of thumb.

## 0. Recommendation
**Concept 3, the Studio Hybrid ("The Studio, Unfolded"):**
- Home hero = an illustrated cel-shaded **studio room** with the mascot in it; H1, value line and CTAs are real HTML over the room's empty wall/floor.
- Every section below is a clean, fast HTML layout editable in Payload, carrying **one prop from the same room** (monitor frame for projects, shelf plank for skills, window band for season, mailbox + phone for contact). The mascot uses these props as stages.
- Optional, labelled **"Explore the studio"** mode reuses the hero layers as a clickable room. Never required.

Why not the full room-world: skim speed (people hunt for clickable objects), mobile (wide rooms don't fit portrait), content/art coupling (new project → new art, breaking "everything editable"), and AI-art consistency across 60–120 assets. Makers of room/world portfolios admit the UX cost — ITom Dev: "UX is less clean than a standard layout" [V]; Hacker News on Bruno Simon 2025: "very impressive as an art project, but terrible as an actual home page" [V]; 3D-room portfolio commenters couldn't tell what was clickable [V].

## 1. Hard constraints
| Constraint | Consequence |
|---|---|
| 30–60 s recruiter skim [A] | First screen: who, what, proof, CTA |
| Client trust + clear CTA [A] | Case studies, testimonials, process, results |
| Payload "everything editable" | **New content must never need new art** — the deciding criterion |
| Bilingual RTL | Layout mirrors; **art does not** |
| $0 AI-generated art | Asset count + consistency are the real limits [V, ITom] |
| Mascot on real DOM | Hand-registered perches, not generic physics (Shimeji-React dropped DOM climbing) [S] |
| Mobile: docked mascot | Concept must work with the mascot nearly absent |

## 2. Concept comparison (1 = poor, 5 = best) [UNVERIFIED synthesis]
| | Skim | Client trust | Low gimmick | Mobile | SEO/a11y | Art cost | AI feasibility | Mascot stage | Seasons | Memorable | **Total** |
|---|---|---|---|---|---|---|---|---|---|---|---|
| 1. Full room-world | 2 | 2 | 2 | 2 | 2 | 1 | 2 | 5 | 5 | 5 | 28 |
| 2. Clean editorial + mascot | 5 | 5 | 5 | 5 | 5 | 5 | 5 | 3 | 2 | 3 | 43 |
| **3. Hybrid studio hero + props** | **5** | **5** | **4** | **4** | **5** | **3** | **4** | **5** | **4** | **4** | **43 — best balance** |
| 4. Comic panels | 2 | 3 | 3 | 2 | 3 | 1 | 2 | 4 | 3 | 4 | 27 |
| 5a. Desktop-OS | 2 | 2 | 2 | 1 | 2 | 3 | 3 | 3 | 2 | 3 | 23 |
| 5b. Game map | 2 | 2 | 2 | 2 | 2 | 2 | 2 | 5 | 4 | 4 | 27 |
| 5c. "Day in the studio" scrollytelling | 3 | 3 | 3 | 3 | 4 | 2 | 3 | 4 | 4 | 4 | 33 |

Concept 3 degrades cleanly into Concept 2 if the art pipeline slips (props are additive).

Notes per concept:
- **1. Room-world:** award-friendly (ITom: GSAP SOTD, FWA, Awwwards HM [V]) but mystery-meat navigation (NN/g: label icons [V]). If ever built: DOM/SVG with real links + native `<dialog>` (susana-pepo reference implementation [V] https://github.com/susana-pepo/personal-website), never canvas-only.
- **2. Clean editorial:** safest, but the mascot looks bolted-on; ULTRAGRID rebranded because the old site showed "my work only", not him [V].
- **4. Comic:** use only as flavour (3-panel process strip, inked 404).
- **5a. Desktop-OS:** saturated genre, clashes with warm chibi — reject (at most an OS window frame on the monitor).
- **5b. Game map:** reject as structure; reuse as a **tour progress indicator** (3 dots map).
- **5c. Scrollytelling:** harvest the "lamp on" light shift for dark mode and time-of-day greetings.

Precedents for clean site + illustrated self: Cassie Evans https://cassie.codes [S] · Dave Holloway https://daveholloway.uk (Rive mouse-follow hero, "Gold Mode") [V] · Josh Comeau "Case for Whimsy" [S] · Lynn Fisher https://lynnandtonic.com [S]. Dual navigation (explore + fast track) — Selene Rusci reported task time 5:40 → 1:20 [A].

## 3. Information architecture & props
| # | Section (Payload block) | Room prop accent (generic) | Audience |
|---|---|---|---|
| 0 | **Hero room**: H1 "Adham — web developer", value line, CTAs **[View projects] [Start a project]** + **[Download CV]**, intent chips (start tour; work as anchors without the mascot) | Desk, monitor, chair, window, shelf, plant, lamp, mug, wall clipboard (CV), mailbox/phone, door | All |
| 1 | Proof strip (years, shipped projects, CWV numbers, logos) | Sticky notes on the desk edge | Both |
| 2 | Featured projects (3–6, case-study format) | **Monitor bezel** (9-slice) around #1; desk baseline | Both |
| 3 | Skills/stack (grouped) | **Shelf plank** + potted plant | Recruiters |
| 4 | Services + process (3–4 steps) | Cork board / 3-panel comic strip | Clients |
| 5 | Experience timeline | Wall calendar | Recruiters |
| 6 | Testimonials | Pinned postcards | Clients |
| 7 | About + **real photo** next to the mascot (cartoon = guide, photo = person) | Photo frame | Both |
| 8 | FAQ ("Ask me") | Notebook | Clients |
| 9 | Contact: email (copy), WhatsApp, form, Cal.com, CV — recruiters prefer email over forms [A] | **Mailbox + phone** | Both |
| — | Footer | Doormat; **lamp pull-string = theme toggle** | — |

## 4. Art production plan ($0)
**Budget ~35–45 pieces** [UNVERIFIED]:
- Hero layers (6–8): back wall, window frame, **5 window views** (default/winter/spring/summer/autumn), desk + monitor + chair, shelf + plant, foreground props (mug, lamp), dark-mode overlay (multiply + lamp glow) instead of redrawing.
- Mobile hero crop (1–2) via `<picture>`.
- Section props (8–10): monitor bezel (9-slice), shelf plank (tileable), plant (3 growth stages), cork board, postcard, calendar, mailbox, phone, notebook, photo frame.
- Seasonal prop swaps (8–10): winter scarf on chair + steaming mug · spring flowering plant · summer desk fan + iced drink · autumn throw + leaves.
- States (5–6): 404, empty/offline, loading — mostly mascot poses.
- Mascot: rig parts + seasonal outfit **part swaps** + hand-held props that attach to a hand bone (mug, clipboard, map, box, phone, **laptop: closed and open**). Poses to key: walk, **sit on the floor (cross-legged, laptop on lap)**, **thinking** (hand to chin), nap.

**Consistency pipeline:**
1. Lock a **style bible** first: Concept C + 3 approved props; reuse as references every time.
2. Tools: **Gemini free tier** (multi-image reference editing) → **local SDXL/ComfyUI + IP-Adapter** fallback (RTX 3050 6 GB) → **Krita** cleanup. Generate props **isolated on flat backgrounds**.
3. Force uniformity in post (a script): quantise to a fixed **16–24-colour palette**; re-ink outlines to one colour (#3A2A20) and weight; key light top-left; two-tone cel shading; paper grain as a CSS overlay.
4. **Never mirror art for RTL** — compose the hero so the text block can sit on either side.
5. Export AVIF/WebP; LCP should be the H1 text, not the art. (ITom: KTX2 shifted colours → reverted to WebP [V].)

## 5. Seasons (Payload global `activeSeason`; currently **winter**)
| Layer | Default | Winter | Spring | Summer | Autumn |
|---|---|---|---|---|---|
| Window view | Clear sky | Cold blue dusk, light snow | Blossoms | Bright sun, haze | Amber light, leaves |
| Particles (≤ ~60, off under reduced motion) | Dust motes | Snow | Petals | Sun motes | Leaves |
| Accent `--season` light / dark | #B4461F / #E8865A | #3E6A96 / #8FB4DA | #44703A / #9CC68A | #855A00 / #F0BE4E | #A4481F / #E58A55 |
| Props | — | Scarf on chair, steaming mug | Flowering plant | Desk fan, iced glass | Throw blanket |
| Mascot outfit (v2) | Base | Scarf + beanie | Sleeves rolled | Henley only, jacket on chair | Jacket zipped, scarf |
| Bubble/voice set | Neutral | Winter lines | … | … | … |
Particle density and outfit are also CMS toggles.

## 6. Mascot ↔ site guardrails
- Content fully server-rendered from Payload; mascot decorative (`aria-hidden`), bubble text in DOM.
- WCAG 2.2.2 → visible **"Send Adham to rest"** control, persisted. WCAG 1.4.2 → no autoplay audio; voice always shown as text. WCAG 2.4.11 → step aside from focused elements. WCAG 1.4.13 → bubbles dismissible (Esc), hoverable, persistent. Reduced motion → static pose + crossfades. `aria-live="polite"` only for tour steps + form feedback.
- Performance: runtime after LCP/idle; fixed overlay; transforms only; one rAF; pause when hidden/off-screen; audio after opt-in. "If the experience runs at 10 FPS, no one will stick around" — Bruno Simon [V].
- DOM walking: `data-perch="project-card|shelf|footer…"` + ResizeObserver + IntersectionObserver registry.
- SEO: `hreflang` (ar-EG / en), JSON-LD `Person` + `ProfessionalService`, per-locale metadata, hero art as `<img alt>`.
- CMS: **`MascotReactions` collection** — trigger (enum), localised text, voice file, cooldown, season filter, enabled.

## 7. Palette & type
> **Superseded (2026-12-09):** the palette below was replaced by **Daylight / Lamp-on** (see 00-decisions §4 and `docs/design/theme-preview.html`) because cream + terracotta is the most common AI-generated look. Seasonal accents in §5 must be re-checked against the new backgrounds. Type choices still stand.

**"Espresso & Paper"** (contrast computed with the WCAG formula):
| Token | Light | Dark (lamp-lit) | Notes |
|---|---|---|---|
| `--bg` | #F6EFE3 | #17120F | |
| `--surface` | #FFFAF2 | #231C17 | |
| `--ink` | #2B211A | #F2E8D9 | 13.76:1 / 15.33:1 |
| `--muted` | #6A5747 | #BBA992 | 5.99:1 / 8.15:1 |
| `--accent` (CTA terracotta) | #B4461F (white text 5.47:1) | #E8865A (dark text 7.07:1) | |
| `--link` (teal, echoes sunglasses steel) | #1D6660 (5.89:1) | #72C2B8 (8.96:1) | |
| `--beige` (jacket; chips) | #DCC6A3 (ink 9.47:1) | — | |
| `--brown` (trousers) | #7A5236 (5.95:1) | — | Borders, heading accents |
| `--silver` (sunglasses) | #A9B4BC | #A9B4BC | Decorative only |
| Line art | #3A2A20 | same | Art isn't recoloured |
Dark mode = "the lamp is on", not inverted.

**Type:** Display **Baloo Bhaijaan 2** (OFL, variable 400–800 [V]) for H1/H2 · Body/UI **IBM Plex Sans Arabic + IBM Plex Sans** · Code **IBM Plex Mono**. Alternative: Readex Pro + Marhey. Avoid the font named "Alexandria". Arabic: body ~1.0625–1.125× Latin size, line-height 1.7–1.8, no letter-spacing/faux italics, `:lang(ar)` overrides, one numeral system (Western digits).

## 8. Mascot ↔ site interactions (prioritised; each has a cooldown + CMS toggle)
| # | Tag | Trigger → behaviour |
|---|---|---|
| 1 | MVP | **Entrance** (first visit/session): walks in from reading-start side, waves, "أهلاً! / Hi!" — skippable, never blocks content |
| 2 | MVP | **Intent chips → branching tour** (Hiring / Project / Browsing): walks to each stop and points; 3-dot progress "map"; Esc/skip ends |
| 3 | MVP | **Hide/rest control**: waves, walks off; docked "Call Adham" brings him back; persisted |
| 4 | MVP | **Reduced motion**: static corner portrait, crossfades only |
| 5 | MVP | **Mobile dock**: small corner avatar; tap → menu (tour, FAQ, sound, hide); pose per section |
| 6 | MVP | **Cursor/eye tracking** when idle (desktop) |
| 7 | MVP | **Sunglasses ON** while hovering/focusing the featured project (+ SFX if sound on); OFF on leave — signature move |
| 8 | MVP | **Perch & point**: lands on the #1 card's monitor bezel, points at "Case study" |
| 9 | MVP | **Carries the CV**: on hover/focus pulls the clipboard; on click hands it over while the download starts immediately |
| 10 | MVP | **Scroll locomotion**: walks/jogs along the dock baseline in scroll direction; braces/slides on fast flicks |
| 11 | MVP | **Section arrival poses**: thinking at Services, proud at Testimonials… once per visit |
| 12 | MVP | **Language switch**: turns around, walks to the mirrored side, bubble re-renders, optional voice line |
| 13 | MVP | **Theme toggle = lamp pull-string**: he pulls it (if near); lamp-on → sunglasses off and clipped to the collar, mug in hand, warm rim light, yawns once; daylight → sunglasses back on |
| 14 | MVP | **Form typing**: watches the active field, nods every N chars; valid email → thumbs up |
| 15 | MVP | **Form error**: points gently at the first invalid field (focus moves there) |
| 16 | MVP | **Form success**: jump + season-tinted confetti + "I'll reply within X hours"; failure → facepalm + WhatsApp/email fallback |
| 17 | MVP | **Copy email**: thumbs up, "Copied!" |
| 18 | MVP | **Idle ladder**: 30 s coffee · 60 s **sits on the floor with the laptop** and types, pausing in the thinking pose between bursts · 120 s nap (Zzz); any input wakes him |
| 19 | MVP | **Click/tap him**: random reaction, then his mini-menu |
| 20 | MVP | **Focus avoidance** (WCAG 2.4.11) |
| 21 | MVP | **404**: holds a map upside down, shrugs, offers Home / Projects / FAQ |
| 22 | MVP | **Route loading** (> ~300 ms): carries a cardboard box across the dock |
| 23 | MVP | **FAQ search**: thinking pose while typing; holds up an answer card; no results → suggests contact |
| 24 | MVP | **Sound opt-in**: first enable plays a hello voice line; mute on his menu |
| 25 | Later | **Real DOM platforming** between registered perches |
| 26 | Later | **Waters the plant** on the skills shelf; plant grows over return visits |
| 27 | Later | **Opens the hero window** after a season change + seasonal greeting |
| 28 | Later | **Seasonal outfit swaps** (rig part swaps) |
| 29 | Later | Skill badge hover → "years used / last project" |
| 30 | Later | Testimonial postcard click → reads it aloud |
| 31 | Later | Page bottom: sits on the footer, offers "back to top", jumps up as the page scrolls |
| 32 | Later | Tab return → "welcome back" once per session |
| 33 | Later | Rage-click / cursor-shake → "Need help?" opens FAQ |
| 34 | Later | Time-of-day greeting (صباح الخير / good evening) |
| 35 | Later | Drag him (desktop): dangles, lands on nearest perch |
| 36 | Later | Long hover on a live-demo link → peeks into the monitor |
| 37 | Later | Offline: holds an unplugged cable; cheers when back online |
| 38 | Later | **Explore the studio** mode guided walk |
| 39 | Later | Easter egg (Konami / click sunglasses 5×): dance + achievement |
| 40 | Later | Print stylesheet: mascot hidden; small static portrait in printed CV header |
| 41 | Later | **Laptop as a reusable prop**: tucked under his arm while walking the tour; opens it to "look something up" in the FAQ (with #23) and on Services (with #11) |

## 9. Sources
Room/world: ITom Dev https://itomdev.com · case study https://tympanus.net/codrops/2026/06/11/sketching-the-impossible-a-3d-portfolio-built-without-a-single-3d-model/ [V] · ULTRAGRID https://ultragrid.studio · https://tympanus.net/codrops/2026/09/30/ultragrid-portfolio/ [V] · Bruno Simon https://www.awwwards.com/brunos-portfolio-case-study.html · HN https://news.ycombinator.com/item?id=46206531 [V] · 3D room HN https://news.ycombinator.com/item?id=42677728 [V] · susana-pepo https://github.com/susana-pepo/personal-website [V].
Map/game/OS: Selene Rusci https://selenerusci-source.github.io/Selene_Design/portfolio/illustrated-personal-website.html [A] · Robby Leonardi coverage https://thenextweb.com/news/guys-resume-style-super-mario-world-probably-best-youll-see-long-time [S] · daedalOS https://dustinbrett.com [S].
Hybrid: https://cassie.codes · https://daveholloway.uk · https://www.awwwards.com/inspiration/interactive-hero-illustration-with-mouse-follow-gold-mode-dave-holloway-portfolio · https://www.joshwcomeau.com/blog/whimsical-animations · https://lynnandtonic.com
Evidence: NN/g icons https://www.nngroup.com/articles/icon-usability/ · NN/g hiring https://www.nngroup.com/videos/ux-portfolios-hiring/ · Zurb https://radar.zurb.com/article/your-award-winning-site-might-be-locking-people-out · hidden content indexing https://www.seroundtable.com/google-index-rank-content-in-accordions-tabs-fully-26379.html
Mascot tech: oneko.js https://github.com/adryd325/oneko.js · Shimeji-React https://github.com/AltheimIcarus/Shimeji-React
Fonts: https://fontsource.org/fonts/baloo-bhaijaan-2 · https://fontsource.org/fonts/marhey · https://fontsource.org/fonts/readex-pro/about · https://fonts.google.com/specimen/IBM+Plex+Sans+Arabic

**Not found:** any rigorous study on whether illustrated/room portfolios convert better or worse. The recommendation rests on usability principles + maker admissions.
