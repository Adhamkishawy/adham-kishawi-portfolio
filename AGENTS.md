# AGENTS.md — Adham Kishawi Portfolio

Personal portfolio for **Adham Kishawi, web developer (Egypt)**. An illustrated, cut-out-rigged 2D mascot of Adham lives on top of a normal, fast HTML site. It guides visitors (hiring companies **and** freelance clients) through a branching tour. Everything on the site is editable from a dashboard.

**Status:** Features 001–006 and `chore/preview-dummy-data` are consolidated on `master` (separate worktrees removed; evidence in `specs/001-site-foundation/validation.md`, `specs/002-content-model/validation.md`, `specs/003-studio-hero-seasons/validation.md`, `specs/004-contact-form/validation.md`, `specs/005-studio-immersion/validation.md`, and `specs/006-painted-companion/validation.md`). Feature 004 (`T001`–`T035`) live preview smoke verified at `https://adham-kishawi.adhamkishawi.workers.dev/en/contact`. Open manual items from Feature 001 (`T080`/`T082`): Adham's phone 2FA enrolment + offline backup codes, Resend API key + owner password rotation, and 1-week `$0.00` Cloudflare billing check. Feature 005 Amendment A "A Day in the Studio" remote D1 migrations and `pnpm seed:starter:remote` (19 books, starter content, ZERO demo rows) closed (`T047`, `cloudflare.yml` run `50091343025`). Feature 006 "Painted companion" (`specs/006-painted-companion`: hand-painted station poses `STATION_POSES` + `poseWeights` + all-screen `responsiveCameraPose` in `src/lib/studio-day.ts`, deferred eager `<img>` hydration, ambient rest, 6s breathing) is verified green (`typecheck`, `lint`, `check:parity`, `465` unit tests, `us9-companion` 8/8 locally + live, `us6-studio-day` 16/16, `T022`/`T023`) and deployed to preview (`cloudflare.yml` run `50187450983`). Feature 007 "Living painted companion & branching tour" (`specs/007-companion-dock`: 26 painted WebP poses, XState dock, desktop physics, Payload `companion-tour` global, steps away while the big studio figure is on screen, free corner show/hide button) is merged and deployed to preview (`cloudflare.yml` run `50415226514`; `us10` green live). Features `007b` "Alive in motion" (painted action frames, physics sub-steps, perches that follow scroll, view-transition-safe companion), `008` companion sound (synthesized cues, opt-in, plus generated voice clips for the greeting and four reactions: Chatterbox Multilingual + CMU ARCTIC "rms", credits in `public/audio/voice/CREDITS.txt`; any clear voice, no clone of Adham's, decided 2026-12-25) and `009` "Ask me" tier 1 are merged on `master` with CI green (`specs/007b-alive-motion/validation.md`); not deployed yet. **2026-12-25 (Adham): finish and verify everything locally first; deploy, domain and Resend wait until he asks.** Constitution: `.specify/memory/constitution.md`.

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
Next.js 16.5 (App Router, TS) · Payload CMS 3.95 (in the same app) · Cloudflare Workers Free (OpenNext) + D1 + KV (no R2: needs a card) · next-intl (`/en`, `/ar`) · Tailwind · GSAP + ScrollTrigger · XState (mascot brain) · custom cut-out skeletal rig on a small canvas (no Rive/Spine) · Web Audio/Howler · Resend + Turnstile · Cloudflare Web Analytics · MiniSearch FAQ, with an opt-in in-browser embedding model as tier 2.

## Repo map (current)
- `concepts/`: character concepts. **`concept-c-mascot-pop.png` is the locked mascot base.**
- `references/`: Adham's photos, used as an **outfit reference only**. Private: never publish them or use them in generated output beyond the likeness work.
- `sprites/`, `scripts/process_sprites.py`, `playground/`: the Phase-2 prototype (canvas engine, 9 static poses).
- `docs/rnd/`: R&D and decisions.

## Commands
- Prototype: `python -m http.server 8765`, then open `http://localhost:8765/playground/`.
- Sprite pipeline: `python scripts/process_sprites.py` (Pillow + NumPy).
- spec-kit: run in **PowerShell 7 (`pwsh`) or Git Bash**, not Windows PowerShell 5.1.
- App toolchain: Node **24.24.0** (`.nvmrc`, via fnm) and **pnpm 11.29.0** (corepack, from `packageManager`). Allowed install scripts are listed in `pnpm-workspace.yaml`.
- Local secrets: copy `.dev.vars.example` to `.dev.vars` (git-ignored). Deploy secrets: `wrangler secret put <NAME>`.
- Dev: `pnpm dev --port 3100` (**port 3000 belongs to another app on this machine; never use it**) → `/en`, `/ar`, `/admin`. **Local-admin mode** (spike T012 failed on Workers Free): the dashboard only runs locally and needs `DASHBOARD_ENABLED=true` in the git-ignored `.env`; the deployed Worker returns 404 for `/admin` and `/api/*` (except `/api/revalidate`), see `src/proxy.ts`. Local D1/KV come from Miniflare in `.wrangler/state`. Run the admin against the production D1 with `pnpm dashboard` (port 3100; needs Cloudflare API-token env plus `PUBLIC_SITE_URL` + `REVALIDATE_SECRET`; saves revalidate the live site). 2FA is custom TOTP (`src/auth/*`, `/admin/two-factor`); the local `.env` needs `TOTP_ENCRYPTION_KEY` and `AUTH_EVENT_SALT` (backup copies in `.env.deploy`).
- e2e: public suites run on a dev server at 3100; admin suites (`tests/e2e/admin`) run on a second server at 3101 with a fake owner in `.wrangler/e2e-state`. Against the preview: `E2E_BASE_URL=<url> pnpm exec playwright test --project=en-desktop`. Lighthouse: `CHROME_PATH=<playwright chromium> pnpm exec lhci autorun --collect.url=<url>/en`.
- The Worker entry is `worker.ts` (OpenNext custom worker): it restores the HTTP 404 for unknown pages.
- Checks: `pnpm typecheck` · `pnpm lint` (ESLint + logical-CSS check) · `pnpm check:parity` · `pnpm test:unit` · `pnpm test:int` · `pnpm test:e2e`.
- Data: `pnpm payload migrate` · `pnpm seed` (owner + SiteSettings; never overwrites).
- **Build and deploy run in GitHub Actions**, not on this machine (OpenNext doesn't support native Windows; Docker Desktop crashed on installs here). Workflow `.github/workflows/cloudflare.yml`, manual only: `gh workflow run cloudflare.yml -f action=build|deploy` (deploy only with Adham's approval). Use `pnpm run deploy`, never `pnpm deploy` (a built-in pnpm command).
- Cloudflare KV free tier allows **1,000 writes/day** (resets 00:00 UTC): deploy cache-population (~40–70 writes) plus preview E2E/LHCI ISR writes consume it. On error `code 10048`, retry the deploy after the reset — the live Worker is unaffected (the failure happens before upload).
- Plain wrangler commands (D1/KV create, `secret put`, `tail`) run on Windows with `CLOUDFLARE_API_TOKEN`/`CLOUDFLARE_ACCOUNT_ID` from `.env.deploy` (git-ignored). Never `wrangler logout`: the Windows OAuth login belongs to another account and stays untouched.
- GitHub: account `Adhamkishawy` (adhamkishawi@gmail.com). `Adham-Kishawi` is an old account; never use it.
- Validation guide for feature 001: `specs/001-site-foundation/quickstart.md`.

## Conventions
- Commits: Conventional Commits (`feat(scope): …`, `chore: …`). Work on a branch. Don't push without being asked.
- `GLM-REPORT.md` is tracked: commit its batch rows with the work they describe (this supersedes the older "keep uncommitted" note found in some feature `tasks.md` files).
- When scaffolding with `create-next-app`, **merge** into this file and `CLAUDE.md`. Don't overwrite them. Keep the Next.js and spec-kit managed blocks intact.
- Keep this file under about 150 lines. Put area-specific rules in `.claude/rules/`. Put principles in `.specify/memory/constitution.md`.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
