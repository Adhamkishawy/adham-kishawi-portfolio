# Validation: 011 — The ring of projects

| Requirement | Evidence |
|---|---|
| FR-001 (dashboard decides) | `tests/unit/work-orbit.test.ts` |
| FR-004 (both languages, never mirrored) | `pnpm check:parity`, `tests/unit/component-work-orbit.test.tsx` |
| Turns by itself, stands still under the mouse, stops with "Ambient motion" and reduced motion | `tests/e2e/us13-work-orbit.spec.ts`, `tests/unit/component-work-orbit.test.tsx`, `ring.cjs` |
| Smoothness | `ring.cjs` at 1737 × 876: median 7 ms, 95th percentile 14 ms a frame |
| SC-001, layout shift | 0.0001 (desktop), 0.0000 (phone) |
| SC-002 (axe) | `tests/e2e/us13-work-orbit.spec.ts`: day and night, both languages, desktop and phone |
| Phone, 360 and 390 px | Looked at by eye: title clear of the header, buttons clear of the companion's button |

**Not measured:** loading speed (LCP) on a production build.
