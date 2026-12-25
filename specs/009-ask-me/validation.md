# Validation: 009 — Ask me (tier 1)

| Requirement | Evidence |
|---|---|
| FR-001, FR-003, FR-004 | `tests/e2e/us11-ask-me.spec.ts`: prefilled search, search without JavaScript, hand-off to contact |
| FR-002 | `tests/unit/faq-search.test.ts`: natural questions in three spellings, and unrelated ones that must find nothing |
| FR-005 | `pnpm check:parity` |
| FR-006 | No dependency or endpoint was added |
| SC-003 | Axe scans of the FAQ page (`a11y.spec.ts`) and of the open dialog (`us10-companion-dock.spec.ts`) |

CI run links are in [../005-studio-immersion/validation.md](../005-studio-immersion/validation.md).
