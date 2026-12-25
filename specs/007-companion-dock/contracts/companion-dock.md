# Contract: companion dock

What other code and the tests may rely on.

| Hook | Where | Meaning |
|---|---|---|
| `[data-companion-dock]` | dock root | Present once he has loaded and is not hidden |
| `data-companion-mode` | dock root | `living` or `corner` (the still figure) |
| `data-companion-away` | dock root | `true` while the big figure shows or he has stepped aside; the dock is then `inert` |
| `data-companion-pose` | dock root | Current pose id |
| `[data-companion-trigger]` | button | Opens the tour; carries `aria-expanded` |
| `[data-companion-dialog]` | dialog | The tour; also holds the sound button and the Ask box |
| `[data-companion-toggle]` | corner button | Calls him when aside, otherwise shows or hides him |
| `data-companion-aside` | `<html>` | `true` while words are under him |
| `data-studio-figure` | `<html>` | `on` or `off`, written by the studio stage: is the big figure visible |
| `[data-perch]` | page elements | Places he may sit on |

The show/hide choice is kept in `localStorage`. Without storage it lasts for the visit.
