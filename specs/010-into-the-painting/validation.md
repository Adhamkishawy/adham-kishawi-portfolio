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

**Not measured:** loading speed (LCP) and response time (INP) on a production build. On the development
server the largest picture appeared after 1.1 s (phone size) to 1.7 s (desktop), which is only a hint.

**Not done:** the four pencil drawings (T016), the snowy branch (part of T018).
