# Validation: 012 — Content on the room's objects

| Requirement | Evidence |
|---|---|
| FR-001, FR-002 (at rest a plain page, on its place) | `tests/e2e/us14-room-objects.spec.ts` at 1440, 1280 and 390 px |
| FR-003 (reduced motion, no JavaScript) | Same suite, and looked at by eye |
| Everything fits the window | `fit.cjs`, height needed / available: see below |
| SC-001 (axe at every object) | `tests/e2e/us14-room-objects.spec.ts`, day and night |
| SC-002 (no sideways overflow) | `widths.cjs`: none from 320 to 1920 px, both languages |

| Window | Computer | Services board | Experience |
|---|---|---|---|
| 1737 × 876 | 743 / 772 | 673 / 772 | 411 / 772 |
| 1440 × 900 | 770 / 796 | 735 / 796 | 427 / 796 |
| 1280 × 720 | 581 / 616 | 593 / 616 | 386 / 616 |
| 390 × 844 | 627 / 740 | scrolls (one note per row) | 609 / 740 |

The letter falling into the mailbox was watched after real messages sent on this machine (Arabic on a
desktop window, English on a phone), 2026-12-26.
