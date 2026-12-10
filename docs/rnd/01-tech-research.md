# 01 — Technical R&D: Interactive Self-Mascot Portfolio (researched 2026-12-09)

> **Overrides from [00-decisions.md](00-decisions.md):** Rive was this report's pick, but the owner chose a **code-driven cut-out rig built in-house** ($0 rule; Rive free export adds a splash, Cadet is $9/mo). Rive + its MCP remain the documented fallback. Hosting is **Cloudflare**, not Vercel. The LLM chat is **not planned** (free FAQ search instead). Everything else below still applies.

Legend: **[V]** verified against primary source / npm registry on 2026-12-09 · **[P]** partially verified / secondary · **[UNVERIFIED]** could not confirm.

## 0. Recommended stack (as researched)
| Layer | Pick | Why |
|---|---|---|
| Framework | **Next.js 16.5.x** (16.5.1 [V]); watch the **2026-12-15 security release** [V] | `<ViewTransition>` (React 19.3) works in App Router with no config [V] |
| Character runtime | Rive, `@rive-app/react-webgl2` 4.42.0 (`@rive-app/webgl2` 2.58.0) [V] — **superseded by code rig** | Bones, meshes, IK, state machine, data binding, official MCP; MIT runtimes [V] |
| Rive plan | Cadet $9/mo to export without splash [V] | Free exports show a Rive splash [V] |
| Fallback runtime | Spine 4.3 + `@esotericsoftware/spine-pixi-v8` 4.3.13 on PixiJS 8.23.0 [V] | Best for raster cut-outs; $379 Pro [V] |
| Mascot brain | **XState 5.33.5** (MIT; v6 beta) [V] | Parallel statecharts: locomotion / mood / tour / audio |
| Platform physics | **Custom kinematic AABB controller** (~300 LOC), no engine | matter-js stale since 2024-06 [V]; Rapier WASM ~1 MB+ [P] |
| Rendering | **Small moving canvas** (~300×400 CSS px) positioned with `transform` | Fill cost ∝ canvas size; transform is composite-only |
| Scroll / motion | **GSAP 3.15.1** (Standard No-Charge license, all plugins free) + ScrollTrigger; **Lenis 1.3.30** only if needed [V] | One rAF via `gsap.ticker` |
| UI micro-motion | CSS + optional **Motion 15.0.2** (MIT) [V] | Never animate the same element with GSAP and Motion |
| Page transitions | React `<ViewTransition>` + `<Link transitionTypes>` [V] | Mascot gets its own `view-transition-name` with `animation:none` |
| Audio | **Howler 2.2.4** [V] or ~2 KB raw Web Audio wrapper; **Opus/WebM + AAC fallback**; muted by default | Tone.js is overkill |
| Lip-sync | Rhubarb Lip Sync 1.14 offline → JSON cues [P] | Rive has no built-in lip-sync [P] |
| Voice | **Own recorded lines**; never clone for LLM output | Authenticity + ethics |
| Tour content | Typed dialog graph (TS/JSON) using next-intl keys, run by XState; inkjs 2.4.0 only if >50 nodes [V] | Bilingual parity |
| i18n | **next-intl 4.17.1** (published 2026-12-08) [V] | App Router standard |
| Fonts | Baloo 2 + Baloo Bhaijaan 2, or Playpen Sans + Playpen Sans Arabic; Lalezar for AR display [P] | Rounded, chibi-friendly |
| Spec workflow | **spec-kit v1.4.9** (2026-12-08) [V] | §8 |

**Verdict on the cut-out rig hypothesis: supported.** The earlier failure was AI image models not producing consistent multi-frame cycles. A rig needs only **one consistent set of parts**, which image AI handles well.

## 1. Character animation tech comparison
| Tech | Version / status | License / cost | Raster cut-out + bones + mesh | Interactivity | Web payload | Verdict |
|---|---|---|---|---|---|---|
| **Rive** | canvas/webgl2 2.58.0, React 4.42.0 [V] | Runtimes MIT. Editor: Free (splash, 3 files), Cadet $9/seat/mo, Voyager $32 [V] | Yes. PSD import keeps visible layers only; renaming a layer breaks refs [V]. Bones, meshes, IK [V] | State machines, Data Binding, listeners, audio events, Luau scripting [V] | canvas-lite 222 KB br · canvas 567 KB · webgl2 648 KB [V] | Researched pick → now fallback |
| **Spine** | 4.3.13 / 4.2.120 [V] | Essential $69 (no mesh/IK), Pro $379 [V] | Best in class; 4.2+ physics constraints [P] | Code-driven tracks/mixing | [UNVERIFIED] | Paid fallback |
| DragonBones | Abandoned (last push Mar 2025) [P] | MIT | Yes | Code | small | Avoid |
| Lottie / dotLottie | dotlottie-web 0.83.2 [V] | MIT | Poor for raster rigs | dotLottie v2 state machines [P] | ~500 KB WASM [P] | UI icons only |
| PixiJS sprites | pixi.js 8.23.0 [V] | MIT | Frame-by-frame (the path that failed) | Code | ~100 KB+ gz [UNVERIFIED] | Renderer only |
| Live2D Cubism | — | Free under ¥10M sales, **excludes "Expandable Applications"** (AI-chat characters) [P] | Great faces, not full-body locomotion | Params | Heavy | Avoid |
| Three.js 2.5D | 0.187.0 [V] | MIT | DIY rig tooling | Code | ~150 KB+ gz | Only for real depth |

### 1.2 Rive specifics (if the fallback is ever used)
- `webgl2` supports every editor feature; `canvas` lacks layer masks / bitmap cache; `canvas-lite` drops text/layout/audio/scripting [V]. Raster-mesh support on canvas-lite is **[UNVERIFIED]**.
- Next.js: client-only, `next/dynamic(..., {ssr:false})` from a client component [P]. React runtime fetches `rive.wasm` from unpkg by default — self-host via `RuntimeLoader.setWasmUrl` [V]; pnpm needs `@rive-app/canvas` as a direct dep [V]. Turbopack `.wasm` import [UNVERIFIED].
- Data binding is the integration surface (`useViewModelInstanceNumber` etc.); runtime Rive Events are deprecated in favour of it [V].
- Audio events have no runtime volume control [P] — fire sounds from JS.
- With `pointer-events:none` on the overlay, Rive listeners never fire — use a DOM hit-box.
- **Rive MCP (official)**: Claude can drive the desktop Rive Editor: `claude mcp add --transport http rive http://127.0.0.1:9791/mcp` [V]. Rive CLI for agents (`.rml`, `rive --verify`) [P].

### 1.3 Splitting the illustration into rig parts (applies to our code rig)
1. **Don't slice a dynamic pose.** Generate, in the same style, a **neutral 3/4 A-pose** plus separate sheets: mouth shapes (A–H + X), eyes/brows (blink, happy, surprised, thinking), hands (open, fist, point, wave), **sunglasses on / off / in hand / clipped**.
2. **Part list** (own layer each, overlap padding at joints): hair-back, head, hair-front, ears, eyes, brows, mouth set, sunglasses, neck, torso, jacket-back/front flaps, upper arm, forearm, hand ×2, thigh, shin, foot ×2.
3. **Rebuild hidden areas** (neck under jaw, shoulder caps, torso behind arms): Krita (free) paint-over; Qwen-Image-Layered (Apache-2.0) regenerates occluded regions but is semantic, not anatomical [V] (too heavy for a 6 GB GPU); no turnkey body-part splitter exists.
4. **Facing:** flip horizontally → keep the design flip-safe (no asymmetric logos/text).
5. **Export:** final layer names, all visible, WebP/PNG at 2× display size.

## 2. DOM elements as platforms
- **World space = document coordinates.** Cache each platform `{id,x1,x2,y}` from `rect + scroll`. Render at `docY - scrollY` → no per-frame layout reads. Elements flagged `data-mascot-dynamic` (pinned/sticky/GSAP-transformed) are re-read each frame in a read phase.
- **Opt-in platforms** (`data-perch` / `data-mascot-platform`), top edge inset ~8px, **one-way** (land when `prevBottom <= y && vy > 0`). Use `getClientRects()` for wrapped inline text [V].
- **Invalidate cache on:** ResizeObserver (platforms + body), `document.fonts.ready`, `load`, route change, `ScrollTrigger` refresh, **locale switch** (RTL moves everything).
- **IntersectionObserver** `rootMargin:'50%'` → active platform set near the viewport.
- **Fixed 60 Hz timestep** in `gsap.ticker`; pause on `visibilitychange` / idle / off-screen.
- **Navigation:** graph of platforms with walk/jump edges (ballistic `vy0 = -√(2gh)`), BFS to "walk to section X", jump buffer + coyote time.
- **Scroll behaviour (hybrid):** ride the platform while visible → jump to the nearest visible one or drop to a **home perch** (bottom inline-end) when it leaves; above a scroll-velocity threshold play a grab/fall animation, never teleport.
- **Rendering:** one small canvas moved with `translate3d`; **speech bubbles in DOM**.
- **Pointer passthrough:** overlay root `position:fixed; inset:0; pointer-events:none; contain:strict`; only the hit-box and bubble buttons get `pointer-events:auto`.
- No physics engine needed.
- Prior art: PortfolioX (https://github.com/StarkGang/PortfolioX), evanematt/Portfolio, Destroy Any Website, Web Platformer Prototype (https://wmacfarl.itch.io/eggjam17), Shimeji extension, oneko.js, page-mascot (https://github.com/nilbuild/page-mascot). **No maintained "walk on the real DOM" library exists — custom code.**

## 3. Motion & scroll stack
- **GSAP 3.15.1** (4.0 beta exists). Standard No-Charge license since 2025-04-30: all ex-Club plugins free commercially; only restriction is building a competing no-code animation builder [V]. Official GSAP skills are installed in this environment.
- **Lenis 1.3.30** (MIT) respects reduced motion since 1.3.26. Sync: `lenis.on('scroll', ScrollTrigger.update); gsap.ticker.add(t => lenis.raf(t*1000)); gsap.ticker.lagSmoothing(0)`. **Start without Lenis.**
- **Motion 15.0.2** (`motion/react`): only for bubble/chip presence.
- **View Transitions (Next 16.5 / React 19.3):** `import { ViewTransition } from 'react'`; `<Link transitionTypes={['nav-forward']}>` [V]. Mascot overlay in the root layout with `viewTransitionName:'mascot'` and
  `::view-transition-group(mascot){animation:none;z-index:1000} ::view-transition-old(mascot){display:none} ::view-transition-new(mascot){animation:none} ::view-transition{pointer-events:none}` [V]. Back/forward doesn't animate [V]. Skill: `npx skills add vercel-labs/agent-skills --skill vercel-react-view-transitions`.
- **Ownership rule:** GSAP = scroll choreography + scripted moves · XState = *what* the mascot does · physics controller = *where* · renderer/rig = *how it looks*.

## 4. Audio
- `AudioContext` starts suspended before a gesture → `resume()` on first gesture [V].
- **Muted by default**, visible keyboard-reachable toggle, persisted; duck SFX under voice. Mute matters because SFX clash with screen readers (Josh Comeau) [V]; WCAG 1.4.2.
- Libraries: Howler 2.2.4 (stable, quiet since 2023-09) [V]; use-sound 5.0.0 [V]; Tone.js overkill; or ~60 lines of Web Audio with master/sfx/voice gain buses.
- **SFX sprite** (footsteps, jump, land, whoosh, pop, sunglasses click) via ffmpeg/audiosprite; **voice lines as individual files**, lazy-loaded per branch.
- Formats: **Opus** 24–32 kbps mono voice, 48–64 kbps SFX + **AAC .m4a fallback**.
- Lip-sync: Rhubarb 1.14 (MIT) → JSON cues; Arabic support [UNVERIFIED] → **amplitude mouth-flap** via AnalyserNode (3 mouth shapes) is language-agnostic and fits chibi style.
- TTS clone: ElevenLabs PVC (own voice only, paid) [P] — **rejected** ($0 + ethics). Record real lines (~20–40 per language, 1–4 s each).

## 5. Guided tour
- **XState 5.33.5** parallel regions: `locomotion`, `presence` (docked/roaming/hidden), `tour` (greet → askIntent → {hire | project | browsing} → stops → CTA), `audio`.
- Dialog graph node: `{id, textKey, voice?:{en,ar}, choices:[{labelKey,next,intent?}], cues:{anim,sfx,scrollTo,platform}}`; strings in next-intl → no EN/AR drift. (In our build the texts come from Payload.)
- Ink/inkjs 2.4.0 only for large branching; Yarn Spinner has no mature JS runtime — avoid.
- **Persist choice:** `localStorage['mascot:v1'] = {intent, mode, muted, tourStep, lastSeen}`; mirror `intent` to a first-party cookie if server components reorder sections (e.g. hire → CV first); support `?intent=hire` links. Cookieless analytics events per branch.
- LLM chat pricing kept for reference only (not planned): Haiku 5.5 $0.10/$0.50 per MTok, Sonnet 5.5 $2/$10, Opus 5.5 $4/$20.

## 6. Bilingual / RTL
- **next-intl 4.17.1**: `/en`, `/ar`; Next 16 middleware file is `proxy.ts` [P]; `<html lang dir>` in `app/[locale]/layout.tsx`; ICU plurals handle Arabic forms.
- Tailwind logical utilities (`ms-/me-/ps-/pe-/start-/end-`) + `rtl:` variant; bubbles use `inset-inline-*`.
- **Mascot direction:** physics in physical coords; only narrative direction is logical (`forward = rtl ? -1 : 1`); tour enters from inline-start; home perch at bottom inline-end; re-cache platforms on locale switch; never mirror canvas text.
- Fonts via `next/font/google` with the `arabic` subset: Baloo 2 / Baloo Bhaijaan 2; Playpen Sans (+ Arabic, OFL) for bubbles; Lalezar display; body: Readex Pro / IBM Plex Sans Arabic / Noto Sans Arabic.

## 7. Accessibility & performance
- Mascot = progressive enhancement; overlay `aria-hidden`; tour UI is real DOM (`role="dialog"`/region, real buttons, focus management, polite `aria-live`, Esc, "Skip tour" always visible).
- Modes (persisted): **Full · Quiet (no audio, minimal motion) · Normal/hidden (docked static avatar + text tour)**.
- `prefers-reduced-motion` → docked static pose, crossfades only; `gsap.matchMedia()`.
- WCAG 2.2.2 → pause control (mode toggle). Laxenaire disables his game under reduced motion and offers skip [V].
- CWV p75: LCP ≤ 2.5 s, INP ≤ 200 ms, CLS ≤ 0.1. Load the mascot **after `load` + `requestIdleCallback`** or first interaction; fixed overlay → zero CLS; per-frame JS < 4 ms.
- Low-end (`saveData`, low `deviceMemory`, no WebGL2) → static PNG avatar; FPS-adaptive quality manager.
- Mobile (<768 px or `pointer: coarse`): docked companion, tap to talk, no platforming, never cover CTAs, auto-hide on fast scroll.

## 8. spec-kit
- **v1.4.9** (2026-12-08). **PowerShell 5.1 deprecation notice since 1.4.7** → use `pwsh` 7 or Git Bash [V].
- Install: `uv tool install specify-cli` (Python 3.11+, uv). New: `specify init <dir> --integration claude`; existing: `specify integration install claude` [V].
- Installs skills at `.claude/skills/speckit-<command>/SKILL.md`, invoked as **`/speckit-specify`** (docs write `/speckit.specify`). `--integration-options="--no-model-invocation"` keeps them user-only.
- Order: constitution → specify → clarify (optional) → plan → checklist (optional) → tasks → analyze (optional) → implement → **converge** (new) [V].
- Layout: `spec.md`, `checklists/requirements.md`, `plan.md`, `tasks.md` confirmed; `.specify/memory/constitution.md` + `specs/NNN-feature/...` historical layout **[UNVERIFIED for 1.4.x]** — inspect after init.
- **Feeding this R&D:** keep these docs in `docs/rnd/`; encode principles in `/speckit-constitution` (progressive enhancement, CWV budgets, bilingual parity, a11y modes, no LLM in his voice, $0 stack, licences); one feature per `/speckit-specify` (what/why only); tell `/speckit-plan` to "use the decisions in docs/rnd/00-decisions.md"; run clarify before plan and analyze before implement; commit per phase; then converge. **Art pipeline stays outside spec-kit.**

## 9. Agent skills / MCP / tools
| Tool | Purpose | Link / install | Status |
|---|---|---|---|
| Rive MCP (official) | Drive desktop Rive Editor | `claude mcp add --transport http rive http://127.0.0.1:9791/mcp` · https://rive.app/docs/editor/ai/mcp | [V] (fallback only) |
| Rive CLI for agents | `.rml`, headless verify | https://rive.app/agents | [P] |
| GSAP official skills | GSAP/React/ScrollTrigger | Installed · https://github.com/greensock/gsap-skills | [V] |
| Context7 MCP | Current library docs | `@upstash/context7-mcp` 4.9.8; the local `plugin:context7` **needs authorising via `/mcp`** | [V] |
| Playwright MCP | Visual QA EN/AR, reduced motion, mobile, perf traces | `@playwright/mcp` 0.0.86 | [V] |
| next-devtools-mcp | Next runtime/errors introspection | `next-devtools-mcp` 0.4.2 | [V] |
| vercel-react-view-transitions skill | View Transitions patterns | `npx skills add vercel-labs/agent-skills --skill vercel-react-view-transitions` | [V] |
| spec-kit skills | SDD workflow | §8 | [V] |
| Local skills already available | `animate`, `choreograph`, `animation-performance`, `accessibility`, `web-typography`, `build-awwwards-quality-sites`, `apple-design`, `microinteractions`, `frontend-design`, `no-ai-design-slop` | — | present |
| Image / layers | Gemini (free tier), local SDXL/ComfyUI, Krita, Qwen-Image-Layered | https://huggingface.co/qwen/qwen-image-layered | [V] |
| page-mascot skill | Sprite-sheet characters (needs OpenAI key) | https://github.com/nilbuild/page-mascot | [P] |
| Rhubarb | Offline lip-sync cues | https://github.com/DanielSWolf/rhubarb-lip-sync/releases | [P] |

## 10. Inspiration
1. **Bruno Simon** — https://bruno-simon.com (2025 rebuild, Rapier + Howler, MIT source `brunosimon/folio-2025`) [P]. Steal: sound layering, playfulness.
2. **Martin Laxenaire** — https://www.martin-laxenaire.fr [V]. Steal: skip option, game disabled under reduced motion, FPS QualityManager, pause off-screen. Case study: https://tympanus.net/codrops/2025/10/06/self-doubt-and-the-quest-for-fun-how-i-ended-up-turning-my-portfolio-into-a-game/
3. **Robby Leonardi** — https://www.rleonardi.com/interactive-resume/ (cert expired when fetched). Steal: scroll drives the walk.
4. **Cassie Evans** — https://cassie.codes [P]. Steal: restrained self-illustration idle personality.
5. **Josh W. Comeau** — https://www.joshwcomeau.com [V]. Steal: whimsical SFX + accessible mute.
6. **Duolingo × Rive** — https://blog.duolingo.com/world-character-visemes [V]. Steal: visemes + expressions in one state machine.
7. **PortfolioX**, **evanematt/Portfolio**, **Destroy Any Website** — perching on UI / DOM as level geometry.
8. Learning: https://rive.app/blog/animated-avatars

## Open risks (spike first)
1. Rig fidelity + performance (now: our code rig).
2. ~~Self-hosted rive.wasm under Turbopack~~ (only if Rive fallback).
3. Image AI producing a consistent A-pose + part sheets from Concept C.
4. Lip-sync on Arabic (amplitude flap chosen as default).
5. Platform cache correctness with ScrollTrigger pins + RTL switch.

## Key sources
Rive pricing https://rive.app/pricing · runtime sizes https://rive.app/docs/runtimes/runtime-sizes · PSD https://rive.app/docs/editor/assets/psd · data binding https://rive.app/docs/runtimes/react/data-binding · Spine https://esotericsoftware.com/spine-purchase · Live2D https://www.live2d.com/en/sdk/license/ · GSAP license https://gsap.com/standard-license · Next view transitions https://nextjs.org/docs/app/guides/view-transitions · Next 16.5 https://nextjs.org/blog/next-16-5 · security release https://nextjs.org/blog/upcoming-nextjs-security-release-december-2026 · Chrome autoplay https://developer.chrome.com/blog/web-audio-autoplay · spec-kit https://github.com/github/spec-kit/releases · https://github.github.io/spec-kit/reference/agentic-sdd.html · https://github.github.io/spec-kit/integrations/claude.html · Qwen-Image-Layered https://arxiv.org/abs/2512.15603 · Fonts https://fonts.google.com/specimen/Baloo+2/about · https://fontsource.org/fonts/playpen-sans-arabic/about · npm versions from registry.npmjs.org (2026-12-09).
