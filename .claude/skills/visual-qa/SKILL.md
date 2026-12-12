---
name: visual-qa
description: Mandatory visual self-review loop for any visual/UI change in this repo — capture screenshots of all public pages (EN/AR × desktop/mobile × Daylight/Lamp-on), critique them honestly against the studio concept, fix, and re-capture BEFORE committing. Use after ANY change that affects layout, art, colors, motion, or typography.
---

# Visual QA loop (portfolio)

Adham cannot review every iteration himself, and "the code is correct" is not "the site looks right". This skill makes the machine look at its own work the way a designer would, before anything is committed or deployed.

## When to run

- After ANY change touching: studio room art, section props, hero, palette/tokens, typography, layout, motion/animation, or any component with visual impact.
- Before every commit that includes such changes. No exceptions — if you skip the loop, do not commit.
- On the full matrix at feature milestones; on the affected subset for small tweaks (at minimum: EN + AR, one desktop and one mobile width, both moods if the change is mood-sensitive).

## The loop

1. **Serve**: dev server on the standard port for your session context (`3100` normally; `3200` inside the 005 worktree while 3100/3101 are occupied). NEVER port 3000.
2. **Capture** with Playwright (MCP or script) — for each affected route (at minimum `/` home; add the touched inner pages):
   - Locales: `en` and `ar`
   - Viewports: 375×812 (mobile) and 1280×800 (desktop), plus 1920 for wide-art checks when the change touches the room
   - Moods: Daylight AND Lamp-on (toggle via the header lamp switch, or `localStorage` appearance key + reload)
   - Full-page screenshots (scroll composition is part of the design), plus one viewport-only shot for above-the-fold judgment
3. **Critique** each screenshot honestly — view the image yourself (Read tool / image model) and answer:
   - Does the page read as ONE continuous studio room (wall → wainscot → floor), or do props float in empty space?
   - Is every furniture piece ANCHORED (standing on the floor / hanging on the wall) with a contact shadow? Nothing hovering?
   - Does any art collide with or sit behind text, pills, buttons, cards, or focus outlines? (Overlaps with content = defect.)
   - Is the lamp/logic right for the mood (dim in Daylight, lit in Lamp-on)? Are season accents coherent?
   - Bald zones: any wide stretch of page with neither content nor room dressing?
   - RTL: Arabic mirrors layout only — art must be identical orientation.
   - Typography/contrast: is text still crisply readable over the art everywhere it crosses?
   - Rate the overall look out of 10 as a hiring manager would. Below 7 = keep working; do not rationalize.
4. **Fix** the defects found (this is the point — not report-and-continue).
5. **Re-capture** the fixed views and re-critique. Iterate until the rating holds ≥ 7 with zero collisions/floaters.
6. Only then commit. Mention the loop result in the commit body (e.g. "visual-qa: 2 rounds, final 8/10, no collisions").

## Output artifacts

Save captures under `.playwright-mcp/` (git-ignored) or a temp dir — never commit screenshots unless Adham asks for evidence in `specs/<feature>/`.

## Honesty rules

- The critique must be written as defects-first. "Looks fine" is not an acceptable critique of your own fresh work.
- Never describe an intended effect as if it were achieved — judge only what is visibly in the screenshot.
- If a defect needs a product decision (not a fix), stop and note it for Adham instead of silently choosing.
