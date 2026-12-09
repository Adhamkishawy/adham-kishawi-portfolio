# Adham Kishawi Portfolio Constitution

## Core Principles

### I. Content First, Mascot as Enhancement (NON-NEGOTIABLE)

- Every page MUST be fully usable, readable and indexable with the mascot disabled, failed to
  load, or hidden by the visitor. All content is server-rendered HTML.
- The mascot layer MUST be decorative to assistive tech (`aria-hidden`), loaded after LCP / idle,
  and MUST never block, cover or delay a primary CTA, focus target or content.
- The tour and intent chips MUST also work as plain navigation without the mascot.
- Visitors MUST be able to hide/rest the mascot, and the choice MUST persist.

Rationale: recruiters skim for 30–60 s and clients need trust; the mascot is the differentiator,
never the gatekeeper.

### II. Bilingual Parity

- The site ships in English (default) and Egyptian Arabic (RTL). No user-facing string, alt text,
  metadata, mascot line or email template may exist in only one locale.
- Layout MUST use CSS logical properties; `dir`/`lang` MUST be correct per locale.
- Illustrations MUST NOT be mirrored for RTL; only layout and narrative direction mirror.

Rationale: both audiences are first-class; drift between locales is a defect.

### III. Dashboard-Driven Content

- Nothing visitor-facing is hardcoded: projects, case studies, FAQ, tour lines, mascot reactions,
  availability, contact/social links, active season and site settings MUST be editable in Payload.
- Adding new content (a project, a skill group, an FAQ) MUST NOT require new artwork or a code
  change; section props are generic and reusable.

Rationale: Adham maintains the site alone; every hardcoded value becomes stale.

### IV. Zero-Cost Stack

- Services and libraries MUST be free/open-source or used within a free tier. The domain is the
  only accepted paid item.
- Any proposal that adds cost MUST state the cost and be approved by Adham before adoption.
- Free-tier limits that a feature depends on MUST be documented in its plan, with a graceful
  fallback when a limit is hit.

Rationale: the budget does not allow recurring spend.

### V. Accessible by Default

- Target WCAG 2.2 AA. Keyboard access, visible focus and correct semantics are required for every
  interactive element.
- `prefers-reduced-motion` MUST switch the mascot to a static pose and disable particles and
  non-essential motion. Motion longer than 5 s MUST have a pause/hide control.
- Audio MUST be opt-in (muted by default) with a persistent toggle; every voice line MUST also
  appear as text.
- The mascot MUST step aside from focused elements; bubbles MUST be dismissible with Esc.

Rationale: an award-style site that locks people out fails both audiences.

### VI. Performance Budgets

- At p75 on mobile: LCP ≤ 2.5 s, INP ≤ 200 ms, CLS ≤ 0.1. LCP element SHOULD be text.
- The mascot, particles, audio and semantic-search model MUST NOT be on the critical path
  (dynamic import after load/idle or on interaction; tier-2 model only with visitor consent).
- One shared rAF loop; per-frame mascot work < 4 ms; loops pause when hidden or off-screen.
- Low-end/save-data devices MUST get a static fallback.

Rationale: 10 fps whimsy loses visitors; Egyptian mobile data is expensive.

### VII. Honest & Authentic

- No fabricated testimonials, clients, metrics or experience. Case studies state Adham's actual
  role, including what AI tools did.
- The mascot voice is only Adham's real recordings. Generated or LLM text MUST NEVER be spoken in
  his voice.
- Personal photos in `references/` are private and MUST NOT be uploaded to third-party services
  without Adham's explicit consent; the mascot concept art is the style reference.
- When the FAQ has no confident answer, the mascot MUST say so and route to contact, never guess.

Rationale: the site represents a real person to employers and clients.

### VIII. Prove Risk Early, Keep It Simple

- Risky technology (Payload on Cloudflare, the code rig, DOM perches, art consistency, Arabic
  search) MUST be proven by a time-boxed spike before features depend on it.
- Prefer the simplest thing that meets the spec: no physics engine, no extra animation library or
  service without a documented need (YAGNI).
- Ship in phases (v1 → v2 → v3 per `docs/rnd/00-decisions.md`); v2/v3 scope MUST NOT leak into v1.

Rationale: a solo, zero-budget project survives by de-risking first and staying small.

## Technology & Platform Constraints

- Stack (decided in `docs/rnd/00-decisions.md`): Next.js App Router + TypeScript, Payload CMS in
  the same app, Cloudflare Workers (OpenNext) + D1 + KV, next-intl (`/en`, `/ar`), Tailwind,
  GSAP + ScrollTrigger, XState for the mascot brain, an in-house cut-out skeletal rig on a small
  canvas (no Rive/Spine runtime), Web Audio (Opus + AAC fallback), Resend + Turnstile,
  Cloudflare Web Analytics, MiniSearch-based FAQ with an opt-in in-browser embedding tier.
- Changing any stack item requires updating `docs/rnd/00-decisions.md` in the same change, with
  the reason.
- Secrets live only in environment variables / Cloudflare secrets; never in the repo.
- Mascot perches are opt-in DOM elements (`data-perch`); speech bubbles are DOM, not canvas.
- The art pipeline (generation, cleanup, rig parts) runs outside spec-kit as manual milestones;
  specs consume its exported assets.

## Development Workflow & Quality Gates

- Workflow per feature: `/speckit-specify` → `/speckit-clarify` → `/speckit-plan` →
  `/speckit-tasks` → `/speckit-analyze` → `/speckit-implement` → `/speckit-converge`.
  Plans MUST cite `docs/rnd/` decisions instead of re-deciding them.
- One branch per feature; Conventional Commits; nothing is pushed or deployed without Adham's
  approval.
- Gates before a feature is done:
  1. Typecheck, lint and unit tests pass. Pure logic (physics/perch registry, statecharts, FAQ
     normalisation and scoring, season/theme resolution, i18n parity check) MUST have unit tests.
  2. Playwright checks in both locales (EN LTR, AR RTL), mobile viewport, and reduced-motion mode.
  3. Automated a11y scan (axe) with no serious/critical violations.
  4. Lighthouse/CWV within the Principle VI budgets on the affected pages.
  5. A locale-parity check: no missing keys/fields in either locale.
- Run spec-kit scripts with Git Bash or PowerShell 7 (not Windows PowerShell 5.1).

## Governance

- This constitution governs principles; `docs/rnd/00-decisions.md` governs product and stack
  decisions; `AGENTS.md` governs day-to-day operational instructions. On conflict, this file wins,
  then 00-decisions, then AGENTS.md.
- Amendments go through `/speckit-constitution`, require Adham's approval, and MUST bump the
  version: MAJOR for removing/redefining a principle, MINOR for adding or materially expanding
  one, PATCH for wording.
- Every plan's Constitution Check MUST list each principle as pass / justified exception;
  exceptions require a recorded reason and Adham's approval.

**Version**: 1.0.1 | **Ratified**: 2026-12-09 | **Last Amended**: 2026-12-09

_1.0.1 (PATCH): stack list says KV instead of R2 (R2 needs a payment method on file; see `docs/rnd/00-decisions.md`)._
