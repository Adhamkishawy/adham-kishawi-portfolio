# 00 — Locked Decisions (R&D, 2026-12-09)

This is the single source of truth for decisions made during the R&D grilling session with Adham.
The research reports (01–03) contain the evidence. **Where a report recommends something different from this file, this file wins.**

## 1. Who & why
| Item | Decision |
|---|---|
| Owner | Adham Kishawi — web developer (Egypt) |
| Audience | **Both equally**: hiring companies (recruiters/tech leads, 30–60 s skim) and freelance clients (trust + clear CTA) |
| First interaction | The mascot asks the visitor's intent: **Hiring / I have a project / Just browsing** → the tour branches. The chips also work as plain anchor nav without the mascot |
| Budget | **$0 by default.** Only paid item accepted: a domain bought at cost from Cloudflare (~$10/yr). Always pick free/open-source; flag free-tier limits |

## 2. Product
| Area | Decision |
|---|---|
| Visual concept | **"The Studio, Unfolded" (hybrid)**: illustrated studio-room hero (mascot inside, H1 + CTAs as real HTML) → clean, fast, skimmable sections below, each with ONE generic room prop (monitor bezel for featured project, shelf plank for skills, cork board for process, postcards for testimonials, mailbox + phone for contact, lamp pull-string = theme toggle). Optional labelled **"Explore the studio"** mode later. **Amended 2026-12-16: "A Day in the Studio"** — scroll is the clock; sections are stations in one painted room, light moves morning → night, the lamp switches on at contact; gutter furniture removed. Full direction: [05-studio-day-direction.md](05-studio-day-direction.md). **No city theming** (Adham is not from Alexandria; the photos are only an outfit reference) |
| Rule | **New content never needs new art.** Props are generic and reusable |
| Sections (MVP) | Home, Work (+ case studies), About (+ experience timeline + real photo), Resume/CV (EN + AR PDF), Services + process, Contact, FAQ, 404, Privacy. Later: Blog, /now, /uses, Explore-studio mode, playground |
| Case studies | Fixed template: TL;DR card (role, stack, links, 1–3 metrics) → context/problem → my role (incl. what AI did) → key decisions → hard part → outcome → learnings → visuals. 600–1,200 words |
| Skills | Grouped lists linked to projects. **No percentage bars** |
| Languages | **English (default) + Egyptian Arabic (RTL)**. The mascot speaks Egyptian dialect in the Arabic version. Bilingual parity: no string without both keys |
| Contact channels | WhatsApp deep link with a prefilled message (incl. the visitor's unanswered question) · contact form → saved in the dashboard + email via Resend · email + LinkedIn + GitHub (Cal.com dropped for now — maybe later) |
| Dashboard | **Everything editable, nothing hardcoded**: projects/case studies, FAQ + tour texts, mascot reactions, messages, availability badge, active season, site settings |
| Seasons | Modes: **default + winter/spring/summer/autumn**, chosen manually in the dashboard (not by date or location). **Currently: winter.** Affects the palette accent, ambient particles, window view, desk props and (v2) mascot outfit |
| Theme | **Daylight / Lamp-on** (decided 2026-12-09). Daylight = light room in cool window light; Lamp-on = dark navy room lit by a warm amber lamp (a lighting mood, never inverted). Follows the device on first visit; header pull-string switch, remembered; ~0.5 s light shift, instant under reduced motion; the change is broadcast so the mascot and visuals react. Preview: `docs/design/theme-preview.html` |

## 3. Mascot
> **Amended 2026-12-16/17 (Adham; feature 006 `specs/006-painted-companion`).** The chibi concept and the code-driven cut-out rig below are **retired**: the tone is elegant and mature (no bouncing, no cursor-following eyes, no cartoon moves) and illustrations are painted/generated cut-outs, never model-drawn vector. The mascot is now Adham's **painted figure living inside the studio painting** of feature 005: one painted pose per station (desk: mug · monitor: tablet · shelf: book · board: pinning a card · frames: hands in pockets · door: leaving with a bag), cross-dissolving as the camera travels across **all screen sizes** (touch screens keep native scroll without Lenis while `responsiveCameraPose` adapts zoom/framing with safe headroom; reduced-motion, save-data, and no-JS show each pose still in its vignette); very slow breathing as decoration only. Rest = the existing "Ambient motion" switch (he stays at the desk); decorative, never mirrored in RTL, hidden in print. A walk cycle needs consistent frame art and is a later manual art milestone. **007 (approved 2026-12-17):** a small painted mini-Adham returns as a calm corner companion on inner pages and after the studio on Home — never on screen with the big figure; idles are a coffee sip, a page turn, one greeting wave; clicking opens the tour (later "Ask me"). The rows below are kept as history where they conflict with this note.

| Area | Decision |
|---|---|
| Base design | **`concepts/concept-c-mascot-pop.png`** — closest to Adham's real look. NOTE: the current `sprites/clean/*` atlas was cut from Concept C-v2 and will be **replaced**. Outfit: beige zip jacket with epaulettes, white henley, dark brown trousers, black sneakers, silver navigator sunglasses (worn or clipped to the collar) |
| Animation tech | **Cut-out skeletal rig driven by code, built by Claude** (no Rive/Spine: Rive's free export adds a splash; Spine is paid). Rig parts = PNG layers; bones + procedural/keyframed motion in our own engine (walk, breathe, blink, head/eye tracking, sunglasses on/off, expressions). Rive (+ its official MCP) stays a documented fallback only if a free path appears |
| Art pipeline | Generate a neutral A-pose + separate part sheets (head, hair, eyes/brows, mouths, hands, sunglasses states, torso, limbs) with **Gemini free tier** using the concept as reference → **local SDXL/ComfyUI fallback** (RTX 3050 6 GB) → Krita cleanup → script that locks the palette and re-inks outlines. Extra expression art requested: **thinking**, happy, surprised, etc. |
| Voice | **Adham's own recorded lines** (~20–40 short reactions per language) + free SFX. Muted by default; opt-in toggle. Long dialogue = text bubbles. Mouth: amplitude flap (language-agnostic); Rhubarb test is optional. **Never put generated/LLM text in his voice** |
| Brain | Scripted branching tour (typed dialog graph, strings in i18n) run by a statechart (XState) |
| "Ask me" | Free, two-tier: **Tier 1** instant keyword/fuzzy search over Adham's FAQ (Arabic normalisation + Franco aliases). **Tier 2** opt-in in-browser semantic model (~118 MB, only with visitor consent, never on save-data). **No match → route straight to contact** (WhatsApp/form prefilled with the question). Unanswered questions are logged to the dashboard so Adham can add answers |
| Desktop | Overlay on the real HTML site; perches on **registered** DOM elements (`data-perch`), reacts to scroll, hover, cursor, idle, forms, language and theme switches |
| Mobile | **Small, docked in a corner.** Reacts to scroll/tap; tap opens the dialog as a bottom sheet. No platforming over content |
| Day / night reactions | **Daylight:** sunglasses on, neutral light. **Lamp-on:** takes the sunglasses off and clips them to his collar, holds a mug, warm rim light from the lamp side + slightly darker body tone; yawns once on the first switch per visit; if he is near the lamp he pulls the string himself. Reduced motion: pose swap only. (Delivered in features 005–006) |
| Accessibility | The site is complete without the mascot. Hide/rest control (persisted), `prefers-reduced-motion` → static portrait, no autoplay audio, focus-avoidance, bubbles in DOM + `aria-live` for tour steps only |

## 4. Tech stack
| Layer | Pick |
|---|---|
| Framework | Next.js (App Router, 16.5.x) + TypeScript · Node 24.24 LTS · pnpm 11.29 (pinned) · appearance via a small inline head script (no next-themes: stale, React 19 issue with a `[locale]` root) |
| CMS / dashboard | **Payload CMS 3.95.x** (stable; not the 4.0 beta) inside the same Next.js app (built-in localisation, auth, admin). GraphQL off. 2FA: **custom TOTP** (`otpauth`, AES-GCM-encrypted secret, used-step anti-replay, shared 5-try / 15-min lock) + SHA-256 backup codes. `payload-totp` 3.0.7 was rejected in spike T047: plaintext secret, no replay protection (spec 001 spike-results.md) |
| Hosting | **Cloudflare**: Workers **Free** (OpenNext) + D1 (database) + **KV** (OpenNext incremental cache) + D1 tag cache + SQLite Durable Object queue. Vercel Hobby rejected (non-commercial clause). Free-plan risk is 10 ms CPU / 50 D1 queries per request; **fallback = local-admin mode** (dashboard runs on Adham's machine against production D1, signed revalidate) — still $0. Workers Paid ($5/mo) only with Adham's approval. Build/deploy in **GitHub Actions** (free hosted Ubuntu runners, manual trigger), not native Windows; WSL/Docker were tried on 2026-12-09 and Docker Desktop crashed on installs. Cloudflare account: the one on adhamkishawi@gmail.com (spec 001 research §1, §9) **No R2** (decided 2026-12-09: it needs a payment method on file and Adham has none). Media uploads are off until a free, card-less storage is chosen; static images live in `public/` (Workers Static Assets). **Spike result (2026-12-09): admin FAILS on Workers Free** (25 × 1102, admin CPU ~46 ms median vs 10 ms limit; D1 fine), so **local-admin mode is in effect**: the Worker serves only the public site; the dashboard runs on Adham's machine against production D1 (numbers in `specs/001-site-foundation/spike-results.md`). |
| Domain | Bought from Cloudflare at cost |
| i18n | next-intl (`/en`, `/ar`), Tailwind logical properties |
| Motion | GSAP 3 (free, all plugins) + ScrollTrigger; Motion only for small UI presence; React `<ViewTransition>` (needs **React ≥ 19.3** — bumped 19.2.9 → 19.3.1 on 2026-12-13 for feature 005 page transitions; Next 16.5.1 peers `^19.0.0`, Payload peers only graphql; spike evidence in `specs/005-studio-immersion/research.md` §4); **Lenis adopted 2026-12-16** as the only smooth-scroll engine (off under reduced motion; Locomotive rejected); no Three.js in v1 (05-studio-day-direction §6). **2026-12-17 (Adham):** the header's ambient/snow toggle pauses decoration only — story motion (reveals, transitions, comic/stage cameras, Lenis) obeys only reduced motion and save-data |
| Audio | Raw Web Audio wrapper or Howler; Opus + AAC fallback; audio sprite for SFX |
| Email | Resend free (3,000/mo, 100/day) + Turnstile/honeypot + Zod |
| Booking | None for now (Cal.com free can be added later) |
| Analytics | Cloudflare Web Analytics (cookieless); custom events optional via Umami free |
| Fonts | Display: Baloo Bhaijaan 2 · Body: IBM Plex Sans Arabic + IBM Plex Sans · Code: IBM Plex Mono · Bubbles option: Playpen Sans (+ Arabic) |
| Palette | **Warm Studio Paper / Midnight Lamp-on with cobalt primary** (amended during `feat/awwwards-studio-overhaul` after live overhaul review; guarded by `tests/unit/palette-contrast.test.ts`). Daylight: bg #F7F3EC, surface #FFFDF9, ink #141824, muted #4C5566, accent **studio cobalt #27429E** (white text 8.90:1), khaki #D8C5A2, brown #5A3F2E, lamp #B26B12 (decorative). Lamp-on: bg #0F141F, surface #182030, ink #F3EFE6, muted #C2CAD8, accent **periwinkle #8FA8FF** (dark text 8.08:1), lamp amber #F2B65A (decorative — diegetic light, not the brand), brown #8A6A55 (decorative). History: replaced Espresso & Paper → teal → blueberry (`#3A4A9F`/`#93A7F7`, Feature 005) → warm paper & midnight cobalt (`#F7F3EC`/`#0F141F`, studio overhaul). All text pairs ≥ 4.5:1, primary pairs ≥ 7:1 |
| Spec workflow | **spec-kit** (v1.4.x) with Claude integration; run under PowerShell 7 or Git Bash (not PS 5.1) |

## 5. Phases
- **v1 (launch, starts bringing work):** site shell + i18n, Payload dashboard + all MVP collections, studio hero + section props, contact stack, code rig mascot with MVP interactions (03 §8 items 1–24), scripted tour, Tier-1 "Ask me", season **infrastructure** (dashboard setting, palette, particles, window view; winter live), SEO/a11y/perf gates.
- **v2:** seasonal outfit swaps, DOM platforming between perches, Tier-2 semantic search, Explore-studio mode, later interactions (25–40).
- **v3:** blog, /now, /uses, extras.

## 6. Spikes to run first (before or as the first spec)
1. Payload on Cloudflare Workers + D1 (+ KV cache, no R2) with Next 16.5. Research 2026-12-09: the bundle-size limit is gone (64 MiB on Free); the spike now measures admin **CPU time and D1 query count** on Workers Free (task 1 of spec 001).
2. Code-rig proof: one rigged figure from placeholder parts — walk, blink, sunglasses toggle, head tracking — at 60 fps on a small moving canvas.
3. Art consistency: can Gemini produce an A-pose + part sheets matching Concept C?
4. Platform/perch registry correctness with ScrollTrigger pins and the RTL switch.
5. Tier-1 FAQ search quality on Egyptian Arabic + Franco + English.

## 7. Suggested spec-kit feature order
001 site shell + i18n + design tokens · 002 Payload dashboard + content model · 003 studio hero + section props + seasons infrastructure · 004 contact stack · 005 studio immersion (whole-page room, blueberry primary, motion layer, coffee footer — pivoted 2026-12-12) · **005 is not done until the studio reaches the Awwwards quality bar: "A Day in the Studio" (05-studio-day-direction.md) is the completion target of 005, not a new feature (Adham, 2026-12-16).** · **2026-12-17: Adham unfroze the queue — after 005 closes, continue 006, 007, … in order.** 006 painted companion (re-scoped 2026-12-17 from the reverted rig "mascot runtime": station poses inside the studio painting) · 007 small painted companion dock + behaviours + tour · 008 audio + voice · 009 "Ask me" Tier 1 · 010 a11y/perf modes + SEO. Keep the **art pipeline outside spec-kit** as manual milestones.

## 8. Inputs Adham will provide
Received so far (seeded in `content/seed/site-settings.json`): LinkedIn, Facebook, Instagram (`adham_kishawi`), phone/WhatsApp (+20 103 144 5949). Social links include Facebook + Instagram in addition to the contact channels above.
Also received: public email adhamkishawi@gmail.com, GitHub `Adhamkishawy` (new account on adhamkishawi@gmail.com; `Adham-Kishawi` is an old account, never used). Cal.com: dropped for now.
Still needed: all personal media (photos, project screenshots/videos, CV, logos, testimonials), FAQ answers in his own words, voice recordings, project list for case studies.
