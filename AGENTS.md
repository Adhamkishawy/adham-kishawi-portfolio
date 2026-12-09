# AGENTS.md — Adham Kishawi Portfolio

Personal portfolio for **Adham Kishawi, web developer (Egypt)**. An illustrated, cut-out-rigged 2D mascot of Adham lives on top of a normal, fast HTML site. It guides visitors (hiring companies **and** freelance clients) through a branching tour. Everything on the site is editable from a dashboard.

**Status:** R&D finished and spec-kit initialised (2026-12-09). Constitution: `.specify/memory/constitution.md` (v1.0.0). App not scaffolded yet; features go through `/speckit-specify` → clarify → plan → tasks → analyze → implement.

## Read first
- `.specify/memory/constitution.md`: **non-negotiable principles. These win on any conflict.**
- `docs/rnd/00-decisions.md`: **locked product and stack decisions. Second in precedence.**
- `docs/rnd/01-tech-research.md`: stack, rig, DOM platforms, audio, tour, i18n, a11y/perf, spec-kit, tools.
- `docs/rnd/02-content-seasons-tooling.md`: sitemap, case-study template, seasons, $0 services, FAQ search.
- `docs/rnd/04-skills-map.md`: which Claude skill to use for which part of the project.
- `docs/design/theme-preview.html`: approved Daylight / Lamp-on palette (open in a browser).
- `docs/rnd/03-visual-concept.md`: "The Studio, Unfolded" concept, art pipeline, palette/type, the 40 mascot interactions.
- `PROJECT-HANDOFF.md` and `GLM-REPORT.md` describe the **Phase-2 prototype** (`playground/`, `sprites/`, `scripts/`). It is a historical reference. Its Concept C-v2 atlas is superseded.

## Non-negotiables
1. **$0 stack.** Use free/open-source tools or free tiers. The only paid item is the domain. Never add a paid service without asking.
2. **The site is complete without the mascot.** The mascot is progressive enhancement: `aria-hidden`, loaded after LCP/idle, a hide control, and `prefers-reduced-motion` gives a static portrait.
3. **Bilingual parity.** English (default) and Egyptian Arabic (RTL). No user-facing string exists without both locales. Use CSS logical properties. **Never mirror illustrations.**
4. **Nothing hardcoded.** Content, FAQ, tour lines, mascot reactions, availability, active season and settings all come from Payload.
5. **New content never needs new art.** Section props are generic and reusable.
6. **Audio is opt-in.** No autoplay. Voice lines are Adham's own recordings and are always shown as text too. Never put generated or LLM text in his voice.
7. **Budgets.** LCP ≤ 2.5 s, INP ≤ 200 ms, CLS ≤ 0.1 (p75). Mascot per-frame JS < 4 ms. One rAF loop, paused when hidden.
8. **No fabricated testimonials, metrics or clients.**

## Stack (planned)
Next.js 16.5 (App Router, TS) · Payload CMS (in the same app) · Cloudflare Workers (OpenNext) + D1 + R2 · next-intl (`/en`, `/ar`) · Tailwind · GSAP + ScrollTrigger · XState (mascot brain) · custom cut-out skeletal rig on a small canvas (no Rive/Spine) · Web Audio/Howler · Resend + Turnstile · Cal.com · Cloudflare Web Analytics · MiniSearch FAQ, with an opt-in in-browser embedding model as tier 2.

## Repo map (current)
- `concepts/`: character concepts. **`concept-c-mascot-pop.png` is the locked mascot base.**
- `references/`: Adham's photos, used as an **outfit reference only**. Private: never publish them or use them in generated output beyond the likeness work.
- `sprites/`, `scripts/process_sprites.py`, `playground/`: the Phase-2 prototype (canvas engine, 9 static poses).
- `docs/rnd/`: R&D and decisions.

## Commands
- Prototype: `python -m http.server 8765`, then open `http://localhost:8765/playground/`.
- Sprite pipeline: `python scripts/process_sprites.py` (Pillow + NumPy).
- spec-kit: run in **PowerShell 7 (`pwsh`) or Git Bash**, not Windows PowerShell 5.1.
- App commands will be added here once the app is scaffolded.

## Conventions
- Commits: Conventional Commits (`feat(scope): …`, `chore: …`). Work on a branch. Don't push without being asked.
- When scaffolding with `create-next-app`, **merge** into this file and `CLAUDE.md`. Don't overwrite them. Keep the Next.js and spec-kit managed blocks intact.
- Keep this file under about 150 lines. Put area-specific rules in `.claude/rules/`. Put principles in `.specify/memory/constitution.md`.
