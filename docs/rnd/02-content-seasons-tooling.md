# 02 — R&D: Portfolio Content, Case Studies, Seasons, $0 Tooling, Agent Files (researched 2026-12-09)

> **Overrides from [00-decisions.md](00-decisions.md):** seasons are **chosen manually in the Payload dashboard** (default + 4 seasons), not detected by date/location — §C.1 detection logic is kept only for optional *occasions* (Ramadan/Eid) later. Hosting = **Cloudflare** (Workers + D1 + R2). Contact form posts to **Payload + Resend**. "Ask me" = **two-tier** (keyword first, semantic model opt-in).

Legend: **[V]** primary/official source · **[S]** secondary/vendor · **[U]** unverified/inference · **[REC]** recommendation.

## A. Portfolio sections — what matters, and to whom

### A.1 Evidence (thin — weight accordingly)
- **Profy.dev survey (2021, 60+ hiring managers):** most hiring managers look at the website, but lacking one barely hurts; a bad one can backfire; broken links/stale content hurt; resume + work history first, then portfolio/GitHub [V] https://dev.to/profydev/this-survey-among-60-hiring-managers-reveals-don-t-waste-your-time-on-a-react-portfolio-website-17ge
- **Review time:** 3 min / 55 s / "seconds" — no primary study → **design for a 30–60 s skim** [S].
- **Design red flags** (UX hiring managers): low visual quality 55%, confusing navigation 48%, obvious AI overuse 43%, dense content 42% [S].
- **AI era:** hiring managers want a "paper trail" of what was AI-generated vs hand-coded [S] https://thenewstack.io/how-ai-changes-developer-portfolios/
- **GitHub:** 2–4 pinned repos with good READMEs + live demos; contribution graph is a weak signal [S].
- **Skill % bars = anti-pattern** [S].
- **Freelance clients:** specific testimonials, visible process, "starting at" pricing, one primary CTA [S].
- **Contact channels:** no rigorous study; speed of reply matters most (5-min reply → 21× qualification, HBR/InsideSales). **[REC]** offer several channels, track clicks. WhatsApp `wa.me/<number>?text=<prefilled>` is the norm for Egypt/Gulf [U]; email + CV + LinkedIn for companies; Cal.com free Individuals plan for a 20-min call [S].

### A.2 Feature verdicts
| Feature | Recruiters | Clients | Verdict |
|---|---|---|---|
| Hero positioning line + 2 CTAs | High | High | **MVP** |
| 3–5 case studies | Highest | Highest | **MVP** — quality over quantity |
| About (story, photo, values, languages) | Med | High | **MVP** |
| Experience timeline | High | Low | **MVP** (compact) |
| Skills as grouped lists linked to projects | Med | Low | **MVP**, no % bars, no 40-logo walls |
| Testimonials (name, role, company, result) | Med | High | **MVP if ≥2 real ones. Never fabricate** |
| Services + process + "starting at" | Low | High | **MVP** |
| Availability badge (one CMS value) | Med | High | **MVP** |
| CV download EN + AR (ATS-friendly) | High | Low | **MVP** |
| Contact (form + WhatsApp + email + Cal.com) | High | High | **MVP** |
| GitHub / OSS block | High | Low | **MVP** small |
| Blog | Med-High | Med (SEO) | Later |
| /now, /uses | Low | Low | Later |
| Guestbook | Very low | Very low | Optional |
| Privacy-friendly analytics | — | — | **MVP** |
| Mascot guide / FAQ | Differentiator | Differentiator | **MVP** (scripted + Tier-1 search) |
| A11y, mobile, speed, no broken links | Hygiene | Hygiene | **MVP gate** |

### A.3 Sitemap (`/en/...`, `/ar/...`)
| Route | Sections | Phase |
|---|---|---|
| `/` | Hero (positioning + availability + 2 CTAs + mascot) → intent chips → 3 featured case studies (metric each) → services strip → testimonials → stack summary → contact band | MVP |
| `/work` | Filterable grid (client / product / OSS; stack), outcome line per card | MVP |
| `/work/[slug]` | Case-study template (§B) | MVP (3 entries) |
| `/about` | Story, real photo + mascot, values, languages, timeline, education | MVP |
| `/services` | Offers + "starting at", process, FAQ, CTA | MVP |
| `/resume` | Web CV + PDF EN/AR | MVP |
| `/contact` | Form + WhatsApp + email + Cal.com + response-time promise | MVP |
| `/blog`, `/now`, `/uses`, `/guestbook`, `/playground` | — | Later |
| `404`, `/privacy` | Mascot 404; privacy (form + analytics) | MVP |

## B. Case-study template
1. **TL;DR card** above the fold: client/type · year · duration · my role · team size · stack chips · links · **1–3 outcome metrics** (e.g. "LCP 4.1s→1.3s").
2. Context & problem (2–4 sentences).
3. **My role** — incl. what AI tools did (the paper trail).
4. Approach / key decisions (2–4: decision → alternatives → why) + one diagram.
5. Hard part (snippet or before/after).
6. Outcome (metrics with source + timeframe, or qualitative proof).
7. Learnings / what I'd do differently.
8. Visuals: 3–6 annotated screenshots or muted video + mobile; RTL/LTR side-by-side.
9. Next/prev + CTA.
Length ~600–1,200 words; same template for all; EN + AR per slug (Payload localised fields). NDA work: anonymise, redact, show process.

## C. Seasonal theming + mascot outfits

### C.1 Season / occasion detection (kept for optional occasions)
- Visitor timezone: `Intl.DateTimeFormat().resolvedOptions().timeZone` [V]. Hemisphere needs a lookup [S].
- Ramadan/Eid: `Intl.DateTimeFormat('en-u-ca-islamic-umalqura', …)`, but engines differ and Egypt follows Dar al-Ifta sighting → **hand-maintained JSON of date ranges** as the source of truth [REC].
- 2027 provisional: Ramadan ~9 Feb – ~10 Mar; Eid al-Fitr ~10–11 Mar; Eid al-Adha ~16 May; Coptic Christmas 7 Jan; Sham el-Nessim ~3 May [S].
- Sensitivity: celebratory/decorative only ("رمضان كريم", "عيد مبارك"); don't start early or overstay (NN/g) [V].
- Priority: **user override > occasion > season**. *In our build the season comes from the dashboard.*

### C.2 Visual layers
1. Palette shift via CSS custom properties under `[data-season="winter"]` (keep AA contrast in every theme).
2. Ambient particles (`aria-hidden`, `pointer-events:none`): snow / leaves / petals / sun motes / lantern bokeh.
3. Mascot outfit swap (v2): winter scarf/beanie, summer henley-only, etc.
4. Seasonal greeting lines in bubbles (AR/EN).

### C.3 Particles performance
- **[REC] hand-written single `<canvas>`**: 40–120 particles mobile / ≤200 desktop, DPR capped at 2, pause on `visibilitychange`, pre-rendered sprites, ~2–4 kB. Load with `dynamic(..., {ssr:false})` after idle, only when a season is active.
- CSS-only works up to ~50 elements; tsParticles (`@tsparticles/slim` ~140 kB min) is overkill.
- Respect `prefers-reduced-motion` (listen for changes) + visible effects toggle.

### C.4 Art structure for swappable outfits (Spine "skins" pattern, applies to our code rig)
- **Slots** fix draw order (`back-hair, torso-base, torso-outfit, scarf, arm-L-sleeve, head, hair-front, hat, prop-hand-R`); **attachments** are images in slots; placeholders named after the **part** (`torso-outfit`), never the skin → all animations work with every outfit.
- Skins: base body (no clothing) + outfit + accessory + prop; combine at runtime. Names like `outfit/winter/scarf`.
- Each outfit drawn **per body part on the same pivots**, overlap at joints; separate occluding layers (scarf front/back).
- One atlas per season, lazy-load inactive seasons; palette lives in outfit layers only.

## D. $0 tooling

### D.1 Hosting
| Host | Free limits | Commercial use | Notes |
|---|---|---|---|
| Vercel Hobby | 100 GB transfer, 1M invocations, 4 CPU-h… [V] | **"Non-commercial personal use only"** [V] — freelance portfolio = grey zone | Rejected |
| **Cloudflare Workers/Pages** | Unlimited static bandwidth, Workers free 100K req/day, 500 builds/mo [V/S] | Commonly allowed [S] | **Chosen.** Full Next.js via OpenNext Cloudflare adapter |
| Netlify Free | 300 credits/mo (~20 prod deploys) [V] | [U] | — |

### D.2 Contact-form email
- **Resend**: 3,000/mo, **100/day** [V/S] → Server Action + Resend + Turnstile/honeypot + Zod. Auto-reply + notification, React Email templates AR/EN.
- Web3Forms (250/mo) fallback; Formspree (50/mo) weakest.

### D.3 Analytics
- **Cloudflare Web Analytics** (free, cookieless) — natural fit on Cloudflare.
- Umami Cloud Hobby (~100K events/mo [S]) if custom events are needed: `cta_whatsapp`, `cta_cal`, `cv_download`, `case_open`, `lang_switch`, `mascot_interact`, `tour_intent`.

### D.4 FAQ "Ask me" (Arabic + English, $0)
| Model | Dim | Quantized size | Notes |
|---|---|---|---|
| `Xenova/multilingual-e5-small` | 384 | **118 MB** | Needs `query:`/`passage:` prefixes; scores cluster 0.7–1.0 [V] |
| `Xenova/paraphrase-multilingual-MiniLM-L12-v2` | 384 | ~118 MB [re-check] | Arabic STS17 0.79 [S] |
| `potion-multilingual-128M` (Model2Vec) | 128 | ~64 MB | Faster, weaker, Arabic unconfirmed [S] |

- ~118 MB is the floor for XLM-R-vocab models → too heavy to load eagerly on Egyptian mobile data.
- **Chosen design:**
  1. **Tier 1 (instant, ~0 kB model):** MiniSearch/Fuse over questions + aliases. Arabic normalisation: strip tashkeel/tatweel; أ/إ/آ→ا, ى→ي, ة→ه; hand-written **Franco-Arabic aliases**.
  2. **Tier 2 (opt-in):** load e5-small int8 in a Web Worker only when Tier 1 is low-confidence **and** the visitor agrees ("download a 118 MB brain?"); skip on `saveData`/2G; cached via Cache API.
  3. Precompute FAQ embeddings at build (3–6 paraphrases per answer in Egyptian/MSA/EN) → ~150 KB for 100 variants.
  4. Thresholds (calibrate on 50–100 labelled AR/EN items): e5 ≥0.86 answer · 0.82–0.86 "did you mean…" · <0.82 → **contact, prefilled with the question**; require a top-1/top-2 gap ≥0.02.
  5. Log unanswered questions to the dashboard.

## E. CLAUDE.md & AGENTS.md conventions
- **AGENTS.md**: open cross-tool "README for agents" (Linux Foundation / Agentic AI Foundation), nearest file wins [V] https://agents.md/
- **CLAUDE.md**: Claude Code instruction file; `@path` imports (≤4 hops); `.claude/rules/*.md` path-scoped [V] https://code.claude.com/docs/en/memory
- Claude Code reads AGENTS.md natively **only if no CLAUDE.md exists**; recommended pattern: **CLAUDE.md with `@AGENTS.md` on line 1** + Claude-only notes. **On Windows use the import, not a symlink.** A `CLAUDE.local.md` silently disables AGENTS.md unless "Project instructions" = `claude-md-and-agents-md`.
- Keep each file **< 200 lines** (root ideally much shorter); procedures → skills; area rules → `.claude/rules/`; no contradictions; audit with `/doctor prompt-audit`.
- **Next.js 16.2+** bundles version-matched docs in `node_modules/next/dist/docs/`; `create-next-app --agents-md` (default on) writes AGENTS.md + CLAUDE.md; `next dev` (16.5+) maintains a managed block between `<!-- BEGIN:nextjs-agent-rules -->` / `<!-- END:nextjs-agent-rules -->` — **merge, don't overwrite, our existing files when scaffolding** [V] https://nextjs.org/docs/app/guides/ai-agents
- **spec-kit**: constitution at `.specify/memory/constitution.md`; context written into marker-managed sections (`<!-- SPECKIT START -->`/`END`) [S, exact template unconfirmed].
- Layout: AGENTS.md = operational facts (single source) · CLAUDE.md = `@AGENTS.md` + Claude tooling notes · `.claude/rules/` = path-scoped rules · constitution = non-negotiable principles. Don't duplicate rules.

## Open items to verify
1. Cloudflare free-tier commercial terms + Payload-on-Workers current template.
2. MiniLM ONNX sizes. 3. Umami free cap. 4. Resend free domain count. 5. spec-kit agent-context markers. 6. FAQ thresholds on real data. 7. Egypt 2027 Islamic holiday dates.
