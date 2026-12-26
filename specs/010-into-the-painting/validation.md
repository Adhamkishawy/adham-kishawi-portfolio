# Validation: 010 — Into the painting

Local measurements on 2026-12-26 with the scripts in `scripts/local-checks/`, development server.

| Requirement | Evidence |
|---|---|
| FR-001, FR-002 (HTML copy, never mirrored) | `tests/e2e/us14-room-objects.spec.ts` (no JavaScript), `tests/unit/studio-art.test.tsx` |
| FR-004 (phone art under 350 KB) | `widths.cjs`: 328 KB in 18 files |
| FR-005 (big and small Adham never together) | `tests/unit/companion-dock.test.ts`, the walk through Home |
| FR-006 (both languages) | `pnpm check:parity` |
| FR-007 (books from the dashboard) | `tests/unit/component-bookcase.test.tsx` |
| US3 (headings in ink) | `tests/unit/ink.test.tsx`, `tests/e2e/us3-motion.spec.ts` |
| SC-001, layout shift | 0.0000 on Home while scrolling to the end, 1737 px and 390 px |
| SC-002 (axe) | `tests/e2e/us14-room-objects.spec.ts`, day and night, English; both languages in the site-wide axe suite |
| SC-003 (no sideways overflow) | `widths.cjs`: none on 7 pages, 11 widths from 320 to 1920 px, both languages |

## Loading speed

Lighthouse on the production build served by the local Worker on GitHub (run 51964668598, commit
`f96a9bf`), phone, slow network, processor slowed four times, middle of three runs. Budgets: largest
picture 2500 ms, blocking time 200 ms, layout shift 0.1. All six pages pass.

| Page | Score before | Score now | Largest picture | Blocking time | Layout shift |
|---|---|---|---|---|---|
| Home, English | 88 | 97 | 1611 ms | 155 ms | 0 |
| Home, Arabic | 74 | 99 | 1611 ms | 69 ms | 0 |
| Work | 82 | 100 | 1698 ms | 44 ms | 0 |
| About | 99 | 100 | 1233 ms | 45 ms | 0 |
| Services | 90 | 98 | 2288 ms | 35 ms | 0 |
| Contact | 88 | 98 | 2207 ms | 37 ms | 0 |

Response time to a real visitor's taps (INP) can only be measured on the live site.

**Not done:** the four pencil drawings (T016), the snowy branch (part of T018).
