import { expect, test, type Locator, type Page } from '@playwright/test'

// T075 (SC-008): widths 320, 768, 1280 and 1920 in EN/AR — no horizontal
// scroll, no overlap between header items, the H1 and the footer, including
// with long (80-character) name/role texts.
//
// Long-text fixtures: the real strings come from D1 through the server-side
// Payload local API, so `page.route` cannot intercept them (they are not an
// HTTP response the browser sees). Instead the long text is injected into the
// H1 and the role element with `page.evaluate` after load, and the wrapping
// checks re-run — what's under test is the layout CSS (wrap-anywhere,
// flex-wrap, logical properties), which reacts to the DOM the same way.
//
// T070: every Feature 002 content route joins the width matrix with the
// structural checks (no horizontal scroll + header/H1/footer stacking). The
// seeded case study only exists in the admin-e2e fixtures on 3101, so it is
// addressed by its absolute origin and skipped under E2E_BASE_URL.
//
// T040 (Feature 003): on Home the width matrix also proves the header's new
// AmbientEffectsToggle never overlaps its neighbours when visible, and that
// the Studio hero stage ([data-perch="hero-stage"], mobile scene below `lg`,
// desktop scene from `lg` up) stays inside the viewport width and clear of the
// header and footer.

const WIDTHS = [320, 768, 1280, 1920] as const
const LOCALES = ['en', 'ar'] as const

/** Tolerance for floating-point bounding boxes (0.5 px). */
const EPS = 0.5

type Box = { x: number; y: number; width: number; height: number }

async function box(locator: Locator): Promise<Box> {
  const rect = await locator.boundingBox()
  if (!rect) throw new Error(`no bounding box for ${locator.toString()}`)
  return rect
}

function intersects(a: Box, b: Box): boolean {
  return (
    a.x < b.x + b.width - EPS &&
    b.x < a.x + a.width - EPS &&
    a.y < b.y + b.height - EPS &&
    b.y < a.y + a.height - EPS
  )
}

function below(a: Box, b: Box): boolean {
  // a ends before b starts vertically (with tolerance).
  return a.y + a.height <= b.y + EPS
}

async function expectNoHorizontalScroll(page: Page): Promise<void> {
  await expect
    .poll(() =>
      page.evaluate(() => {
        const el = document.documentElement
        return el.scrollWidth - el.clientWidth
      }),
    )
    .toBeLessThanOrEqual(0)
}

// Fixture media is referenced by URL; fulfilling it with a tiny valid SVG
// keeps the case-study layout deterministic (real image bytes never load).
const TINY_SVG =
  '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 16 16"><rect width="16" height="16" fill="#666666"/></svg>'

const CASE_STUDY_ORIGIN = 'http://localhost:3101'

const CONTENT_TARGETS: readonly { path: string; origin?: string }[] = [
  ...(['/work', '/about', '/services', '/resume', '/faq', '/privacy', '/contact'] as const).map(
    (path) => ({ path }),
  ),
  ...(process.env.E2E_BASE_URL
    ? []
    : [{ path: '/work/case-beta', origin: CASE_STUDY_ORIGIN }]),
]

for (const locale of LOCALES) {
  for (const width of WIDTHS) {
    test(`/${locale} at ${width}px: no scroll, no overlap, long text wraps`, async ({ page }) => {
      test.skip(
        test.info().project.name !== 'en-desktop' && test.info().project.name !== 'ar-desktop',
        'the width matrix runs on the desktop projects; mobile-360 covers 360px and reduced motion does not change layout',
      )

      await page.setViewportSize({ width, height: 900 })
      await page.addInitScript(() => {
        try { sessionStorage.setItem('studio-intro-seen', '1') } catch {}
      })
      await page.goto(`/${locale}`)
      await expect(page.locator('main h1')).toBeVisible()

      await expectNoHorizontalScroll(page)

      // Header controls sit in one row (or wrap below the site name) but never
      // overlap each other. The brand link is the first /<locale> anchor — the
      // nav's Home link points at the same href (T024).
      const siteName = await box(page.locator(`header a[href="/${locale}"]`).first())
      const lamp = await box(page.getByRole('button', { name: locale === 'ar' ? 'اللمبة' : 'Lamp' }))
      const language = await box(page.locator('header a[hreflang]').first())
      expect(intersects(siteName, lamp)).toBe(false)
      expect(intersects(siteName, language)).toBe(false)
      expect(intersects(lamp, language)).toBe(false)

      // T040 (Feature 003): the ambient-motion pause control joins the header
      // cluster when it renders (dashboard level ≠ 'off' and the environment
      // doesn't suppress it — neither applies to the desktop projects with the
      // seeded 'subtle' level). Conditional so a dashboard set to 'off' (or a
      // suppressed environment) doesn't fail the matrix — the guarantee under
      // test is "no overlap WHEN visible".
      const ambientToggle = page.locator('header').getByRole('button', {
        name: locale === 'ar' ? 'حركة الجو' : 'Ambient motion',
      })
      if (await ambientToggle.isVisible()) {
        const ambient = await box(ambientToggle)
        expect(intersects(siteName, ambient)).toBe(false)
        expect(intersects(lamp, ambient)).toBe(false)
        expect(intersects(language, ambient)).toBe(false)
      }

      // Header, H1 and footer stack vertically without overlap.
      const header = await box(page.locator('header'))
      const h1 = await box(page.locator('main h1'))
      const footer = await box(page.locator('footer'))
      expect(below(header, h1)).toBe(true)
      expect(below(h1, footer)).toBe(true)

      // T040 (Feature 003): the Studio hero stage never breaks the viewport
      // horizontally (mobile scene below `lg`, desktop scene from `lg` up —
      // both live inside the one hero-stage perch) and never runs over the
      // header or the footer.
      const heroStage = await box(page.locator('[data-perch="hero-stage"]'))
      const viewportWidth = await page.evaluate(() => document.documentElement.clientWidth)
      expect(heroStage.x).toBeGreaterThanOrEqual(-EPS)
      expect(heroStage.x + heroStage.width).toBeLessThanOrEqual(viewportWidth + EPS)
      expect(intersects(heroStage, header)).toBe(false)
      expect(intersects(heroStage, footer)).toBe(false)

      // T028 (Feature 005): the room's FURNITURE never sits behind TEXT or the
      // header controls. Architecture B anchors the window/gallery/bookcase/door
      // to the page gutters (`calc(50% ± 31rem)`) and paints them only from
      // 1440px up. Sections may legally extend into the gutter (the hero's
      // max-w is 68rem) — the guarantee under test is about text: every visible
      // text element in <main> and the header band must stay clear of every
      // painted furniture piece. Below 1440px the pieces stay hidden and the
      // bands are full-bleed background — nothing to collide by construction.
      const furnitureBoxes = await page
        .locator('[data-room-stage] [data-room-layer="window"], [data-room-stage] [data-room-layer="gallery"], [data-room-stage] [data-room-layer="bookcase"], [data-room-stage] [data-room-layer="door"]')
        .evaluateAll((els) =>
          els
            .filter((el) => getComputedStyle(el).display !== 'none')
            .map((el) => {
              const r = el.getBoundingClientRect()
              return { x: r.x + window.scrollX, y: r.y + window.scrollY, width: r.width, height: r.height }
            }),
        )
      if (furnitureBoxes.length > 0) {
        const textBoxes = await page
          .locator('main h1, main h2, main h3, main p, main li, main a, main button, header a, header button')
          .evaluateAll((els) =>
            els
              .filter((el) => {
                // Visible, real text-bearing elements only (skip aria-hidden
                // decorative wrappers and anything display:none).
                if (el.closest('[aria-hidden="true"]')) return false
                return getComputedStyle(el).display !== 'none' && getComputedStyle(el).visibility !== 'hidden'
              })
              .map((el) => {
                const r = el.getBoundingClientRect()
                return { x: r.x + window.scrollX, y: r.y + window.scrollY, width: r.width, height: r.height }
              }),
          )
        for (const piece of furnitureBoxes) {
          for (const text of textBoxes) {
            expect(intersects(piece, text)).toBe(false)
          }
        }
      }

      // --- Long fixture texts (exactly 80 chars, no break opportunities) ---
      const longText = (locale === 'ar' ? 'أدهمقيشاوي'.repeat(10) : 'LongDisplayName'.repeat(6)).slice(
        0,
        80,
      )
      expect(longText).toHaveLength(80)
      const beforeHeight = h1.height
      await page.evaluate((text) => {
        const h1 = document.querySelector('main h1')
        const role = document.querySelector('main p')
        if (h1) h1.textContent = text
        if (role) role.textContent = text
      }, longText)

      // Wrapping: the H1 grew (wrapped to more lines) instead of overflowing.
      const afterHeight = await box(page.locator('main h1'))
      expect(afterHeight.height).toBeGreaterThan(beforeHeight)
      await expectNoHorizontalScroll(page)

      // And the pushed-down footer still doesn't overlap the content.
      const footerAfter = await box(page.locator('footer'))
      const roleAfter = await box(page.locator('main p').first())
      expect(below(roleAfter, footerAfter)).toBe(true)
    })
  }
}

for (const locale of LOCALES) {
  for (const { path, origin } of CONTENT_TARGETS) {
    for (const width of WIDTHS) {
      test(`/${locale}${path} at ${width}px: no scroll, no overlap`, async ({ page }) => {
        test.skip(
          test.info().project.name !== 'en-desktop' && test.info().project.name !== 'ar-desktop',
          'the width matrix runs on the desktop projects; mobile-360 covers 360px and reduced motion does not change layout',
        )

        await page.setViewportSize({ width, height: 900 })
        if (origin) {
          await page.route('**/images/e2e/**', (route) =>
            route.fulfill({ contentType: 'image/svg+xml', body: TINY_SVG }),
          )
        }
        await page.goto(origin ? `${origin}/${locale}${path}` : `/${locale}${path}`, {
          timeout: 90_000,
        })
        await expect(page.locator('main:visible h1').first()).toBeVisible()

        await expectNoHorizontalScroll(page)

        // Header, H1 and footer stack vertically without overlap.
        // Scope to the site chrome so nested <header> elements inside <article>
        // (such as on CaseStudyView) do not trip Playwright strict mode.
        const header = await box(page.locator('header:visible').first())
        const h1 = await box(page.locator('main:visible h1').first())
        const footer = await box(page.locator('footer:visible').last())
        expect(below(header, h1)).toBe(true)
        expect(below(h1, footer)).toBe(true)

        // 004 T032: on /contact, assert form island, channels and header never overlap.
        if (path === '/contact') {
          const form = await box(page.locator('main form'))
          const channels = await box(page.locator('section[aria-labelledby="contact-channels-heading"]'))
          expect(intersects(header, form)).toBe(false)
          expect(intersects(header, channels)).toBe(false)
          expect(below(form, channels)).toBe(true)
          expect(below(channels, footer)).toBe(true)
        }
      })
    }
  }
}
