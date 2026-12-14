# 04 — Skills Map: which skill serves which part of the project

A **skill** is a ready-made set of instructions that Claude loads for a specific kind of task. You call it with `/skill-name`, or Claude calls it itself when the task matches.
This map lists every skill available on this machine that serves the portfolio, and **when** we use it. Feature numbers follow the order in [00-decisions.md](00-decisions.md) §7.

## 1. The project's workflow (spec-kit)
| Skill | What it does for us | When |
|---|---|---|
| `/speckit-specify` | Writes WHAT we're building and WHY (spec.md) | Start of every feature |
| `/speckit-clarify` | Asks up to 5 questions to remove ambiguity from the spec | After specify |
| `/speckit-plan` | Writes HOW (plan.md, data model, contracts) | After clarify |
| `/speckit-checklist` | Quality checklist for the requirements | Optional, after plan |
| `/speckit-tasks` | Breaks the plan into numbered tasks | After plan |
| `/speckit-analyze` | Checks spec/plan/tasks against each other and the constitution | Before implement |
| `/speckit-implement` | Writes the code, task by task | — |
| `/speckit-converge` | Compares code against the spec and adds missing work as tasks | After implement |
| `speckit-git-*` | Branch per feature, commits | Automatic |

## 2. Design and art direction
| Skill | What it does for us | When |
|---|---|---|
| `/ui-ux-pro-max` | Searchable UX database: 141 guidelines, palettes, font pairs, GSAP presets, RTL ratings, Next.js stack rules | Every UI feature (001, 003, 004, 008) — focused `--domain` searches |
| `frontend-design` | Production-grade aesthetic direction and AI-cliché avoidance (flagged our first palette) | Before designing any page |
| `impeccable` / `unslop` / `awwwards-skill-main` | Jury-grade art direction, hierarchy polish, and anti-slop cleanup | 003 hero, visual polish passes |
| `top-design` | Awwwards-level design direction | Studio hero (003) |
| `build-awwwards-quality-sites` | Distinctive, motion-led sites: hero, GSAP choreography, one smooth-scroll engine, performance guards | 003 hero, 005–006 |
| `create-svg-illustrations` | Bespoke vector illustration composition, layered scene craft, and palette harmony | 003 cel-shaded studio hero, window scenes & section props |
| `canvas-design` | Visual poster/scene composition principles | 003 art direction reference |
| `refactoring-ui` | Practical fixes for hierarchy, spacing, colour, depth | Reviewing any page |
| `web-typography` | Type scale, line length, Arabic/Latin pairing | 001 tokens, all content pages |
| `landing-page-design` | Section structure, CTAs, conversion copy | Home + Services (003, 004) |
| `no-ai-design-slop` | A check that runs while we build, to stop generic "AI-looking" defaults | Throughout |
| `audit-ai-design-slop` | Full review of a finished page for AI clichés | After each UI feature |
| `web-design-guidelines` | Checks against web interface guidelines | After each UI feature |
| `figma-designer` | Designing in Figma | Only if we connect Figma (needs authorising) |

## 3. Motion and the character
| Skill | What it does for us | When |
|---|---|---|
| `/animate` | Builds one animation correctly: should it animate, purpose, tool, curve, duration, interruption | Each mascot behaviour (006) |
| `choreograph` | Coordinates several elements moving together (hero entrance, tour steps) | 003 hero, 006 tour |
| `microinteractions` | Small details: buttons, toggles (the lamp string), form feedback | 001 toggle, 004 form |
| `emil-design-eng` | Interaction polish (press states, popovers, tooltips) | Bubbles and menus (006) |
| `apple-design` | Spring motion and gesture feel (dragging the character) | 005–006 |
| `svg-animation` | Crisp SVG stroke, morph, gradient, and CSS/GSAP vector animation | 003 window/lamp accents & 005–006 |
| `svg-character-animation` | Cut-out character rig animation with GSAP and CSS transforms | 005–006 rig |
| `vercel-react-view-transitions` | Page-transition patterns in Next.js (`<ViewTransition>`), so transitions and shared surfaces stay smooth between routes | 003–006 |
| `vercel-react-best-practices` | React and Next.js Server Component / bundle performance optimization | Every Next.js feature |
| `gsap-core` / `gsap-timeline` / `gsap-scrolltrigger` / `gsap-plugins` / `gsap-utils` / `gsap-react` | Official GSAP guidance | 003, 005, 006 |
| `/gsap-performance` | Animate transform/opacity only, `quickTo` for the eyes following the cursor, pause off-screen animations | Any GSAP work |
| `animation-performance` | Keeps motion within the frame budget; finds the cause of dropped frames | 005 rig, particles |
| `improve-animations` | Audits all the motion in the codebase and plans improvements | After v1 |

## 4. Quality, accessibility, review
| Skill | What it does for us | When |
|---|---|---|
| `accessibility` | WCAG 2.2 audit: keyboard, screen readers, contrast | Every feature (constitution gate) |
| `/code-review` | Reviews the code for bugs | Before merging each feature |
| `/simplify` | Simplifies the code | After implement |
| `/security-review` | Security review (dashboard login, contact form) | 001, 004 |
| `run` | Runs the app and checks a change really works | During implement |
| `craft-crew-toolkit:final-acceptance-review` | Full acceptance test before launch | Before v1 goes live |

## 5. Helpers
| Skill | Use |
|---|---|
| `claude-api` | Not needed (no LLM in v1). Here for reference only |
| `*-delegate` (glm, codex, cursor…) | Hand a task to another coding agent while Claude reviews. Optional |
| `dataviz` | Only if we add numbers or charts (e.g. a performance-metrics card) |

## 6. Missing / optional MCP tooling
| Tool / MCP | Why | Install (needs your approval) |
|---|---|---|
| Playwright MCP | Screenshots in both languages, RTL, mobile, reduced motion | `claude mcp add playwright npx @playwright/mcp@latest` |
| next-devtools-mcp | Reads Next.js errors and state while it runs | `claude mcp add next-devtools npx next-devtools-mcp@latest` |
| Context7 | Up-to-date library docs | Already installed; needs authorising via `/mcp` |

## 7. Feature 004 — contact form: the skills we actually used
| Skill / tool | Where it shaped Feature 004 |
|---|---|
| `/ui-ux-pro-max` | Form structure, field grouping and RTL behaviour of the labels and error rows |
| `microinteractions` | Submit feedback (`Sending.`), the copy-email confirmation, live character counters, per-field error announcements |
| `landing-page-design` | Contact-page hierarchy (promise above the form) and the channels band copy |
| `accessibility` + `@axe-core/playwright` | Form-state scans in EN/AR and Daylight/Lamp-on (T031); programmatic label/error association; focus ring and contrast assertions |
| `vercel-react-view-transitions` | `<RouteViewTransition>` around `/contact` so the page transition matches the rest of the studio |
| `/security-review` | Layered abuse defenses: Turnstile before the limiter, salted visitor hash (never raw IP/UA), honeypot silent-discard, shared Zod, 6/hour D1 limit |
| `speckit-converge` | Closed the gap between the 004 spec and the merged `005` architecture (page route, `contact-desk` prop zone, transitions) |
| `/code-review` | Reviewed the save-first pipeline, the two independent email sends, and the admin inbox hooks before merge |

## What the first three skills said (2026-12-09)
- **ui-ux-pro-max:**
  - The `--design-system` output (Brutalism + blue) **does not fit** our locked concept, so we didn't take it. We kept its general rules: contrast ≥ 4.5:1, focus ring of at least 2px at 3:1, 1–2 animated elements per view, respect reduced motion, and dark mode means **lighter desaturated tones, not inverted colours**.
  - The database had **no entry** for the theme toggle or for no-flash theming, so those rules come from general practice: apply the theme before the page paints.
- **frontend-design:** our "Espresso & Paper" palette (cream + terracotta) is **the first cliché on its list** of AI-generated designs. A replacement is proposed in `docs/design/theme-preview.html`: **Daylight** (cool window light, teal accent from the sunglasses lenses) and **Lamp-on** (a navy room lit by a warm amber lamp).
- **gsap-performance:**
  - Animate theme change, lamp glow and mascot with transform, opacity and filter on small layers only.
  - Use `quickTo` for the eyes following the cursor.
  - Kill or pause tweens when off-screen.
  - Use `will-change` only on elements that animate.
  - Call `ScrollTrigger.refresh()` only on a real layout change, such as a theme or language change that moves the layout.
