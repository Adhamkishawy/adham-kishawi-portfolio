# Validation: 007b — Alive in Motion (with 008 sound, 009 Ask me, 010 polish)

Date: 2026-12-25. Branch `007b-alive-motion`, head `ac124d2`.

## CI evidence (GitHub Actions, `.github/workflows/ci.yml`)

| Run | Commit | Result |
|-----|--------|--------|
| [51673100588](https://github.com/Adhamkishawy/adham-kishawi-portfolio/actions/runs/51673100588) | `7511bb0` | all 7 jobs green |
| [51676383799](https://github.com/Adhamkishawy/adham-kishawi-portfolio/actions/runs/51676383799) | `ac124d2` | all 7 jobs green |

Jobs in each run:

- Typecheck, lint, parity, unit, integration
- E2E public shards 1–3 (en-desktop, ar-desktop, mobile-360, reduced-motion)
- E2E dashboard (admin-en, admin-ar, one worker)
- Companion film (diagnostic, not a gate)

The production build is not part of CI: it needs the Cloudflare token and remote bindings. It runs in `cloudflare.yml`, which Adham starts himself.

## Unit tests

- 1,132+ unit tests (v8 coverage via `pnpm test:coverage`).
- Added in the final pass:
  - the companion fixes (`tests/unit/companion-fixes.test.ts`);
  - the seed scripts (`seed-baseline`, `seed-run`, `seed-entry`);
  - contact link de-duplication.

## Companion review (all ranked causes)

The diagnostic film (CI artifact `companion-film`, 4 scenes) was compared before and after the fixes. Each cause, its fix and its commit:

| Cause | Fix | Commit |
|-------|-----|--------|
| Judder (fixed-step accumulator) | Physics sub-steps per frame, one paint per frame | `acc74c6` |
| Mixed art sets | Painted actions play only when every frame is decoded; shared caches | `acc74c6` |
| Hovering over or sinking into cards on scroll | Perches tracked in document space; layout shifts re-measured | `acc74c6` |
| Perch id collisions | Perch ids unique per page | `acc74c6` |
| Scrollbar overlap | Bounds use the layout viewport | `acc74c6` |
| Covering titles | Leg-zone headroom; more obstacle types | `acc74c6` |
| Still-pose flash at load | Motion gate seeded before the first render | `acc74c6` |
| Cut-off last frames | Activities end on the loop clock | `acc74c6` |
| Card-landing snap; airborne hover | Measured foot rows | `acc74c6` |
| Big-figure edge flicker; late figures | Step away only when the figure is well inside the screen; watch late figures | `33b9184` |
| Freeze and teleport on page change | Own view-transition layer; stays where he stood | `e759a90` |

## Known limits

- Voice lines: the player is ready, but no lines are listed yet. Adham chose AI cloning of his voice on 2026-12-25; the clips follow on a separate step.
- Lighthouse budgets are measured after a deploy with `lighthouse.yml`, which needs the deployed origin.
