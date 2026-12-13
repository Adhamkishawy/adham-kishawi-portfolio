import { expect, test } from '@playwright/test'

// Relative import (not the `@/` alias): no e2e spec relies on tsconfig path
// resolution inside Playwright's transform, and this keeps the manifest the
// single source of truth without duplicating the layer list here.
import { ROOM_LAYERS } from '../../src/lib/studio-room'

/**
 * T006 (US1, FR-001…FR-005, FR-015), updated for architecture B (T012,
 * 2026-12-13 — research.md §2): the whole page is the inside of the studio,
 * IN-FLOW. The stage is `position: absolute; inset: 0` inside the relative
 * page wrapper, spanning the rendered document height — the wall scrolls WITH
 * the content and the floor meets the footer. It must sit behind every public
 * page in both locales, keep identical art orientation in RTL, hide at print,
 * and render fully static without JS.
 *
 * Furniture (window/gallery/bookcase/door) is `hidden min-[1440px]:block`:
 * attached on every viewport (the manifest-set assertion checks attachment,
 * never visibility), but only PAINTED where the gutters are wide enough —
 * so visibility assertions for furniture run on the 1600px RTL describe only.
 *
 * Route coverage: the seven fixed public routes plus the case-study template
 * (first `/work/[slug]` link when the collection has one) — Home's `#contact`
 * band is covered by the scroll-continuity check on `/`.
 *
 * Runs across `en-desktop`, `ar-desktop`, `mobile-360` and `reduced-motion`.
 */

const ROUTES = ['', '/work', '/about', '/services', '/resume', '/faq', '/privacy'] as const
const LOCALES = ['en', 'ar'] as const

const MANIFEST_LAYER_IDS = ROOM_LAYERS.map((layer) => layer.id)

const isMobileProject = () => test.info().project.name === 'mobile-360'
const isArabicProject = () => test.info().project.name === 'ar-desktop'
const localeOf = () => (isArabicProject() ? 'ar' : 'en')

// Feature 005 T022: keep the first-visit intro veil out of these checks —
// they assert steady-state geometry, not the welcome overlay.
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    try {
      sessionStorage.setItem('studio-intro-seen', '1')
    } catch {
      /* storage blocked — the veil simply stays visible; geometry tests are
         unaffected (the veil is pointer-events-none and out of flow) */
    }
  })
})

async function expectRoomStagePresent(page: import('@playwright/test').Page) {
  const stage = page.locator('[data-room-stage]')
  await expect(stage).toBeAttached()

  // Decorative-only, forever (contract §2/§5): hidden from AT, never interactive.
  await expect(stage).toHaveAttribute('aria-hidden', 'true')
  await expect(stage).toHaveCSS('pointer-events', 'none')

  // The layer SET matches the compile-time manifest. (Paint order is an
  // implementation detail of StudioRoomStage — bands render before furniture
  // — so this compares sets, not sequences.)
  const layerIds = await stage
    .locator('[data-room-layer]')
    .evaluateAll((els) => els.map((el) => el.getAttribute('data-room-layer')))
  expect([...layerIds].sort()).toEqual([...MANIFEST_LAYER_IDS].sort())

  // Every layer is inert (contract §2).
  const layerPointerEvents = await stage
    .locator('[data-room-layer]')
    .evaluateAll((els) => els.map((el) => getComputedStyle(el).pointerEvents))
  expect(layerPointerEvents.every((value) => value === 'none')).toBe(true)

  // No focusable content ever lives inside the stage.
  const focusables = await stage.locator('a, button, input, select, textarea, [tabindex]').count()
  expect(focusables).toBe(0)
}

test.describe('US1: the room stage behind every public page', () => {
  for (const locale of LOCALES) {
    test(`stage + manifest layers present on every route (${locale})`, async ({ page }) => {
      test.setTimeout(240_000)

      for (const route of ROUTES) {
        await page.goto(`/${locale}${route}`, { timeout: 90_000 })
        await expectRoomStagePresent(page)
      }

      // Case-study template: visit the first published case study when one
      // exists (the seeded e2e database has fixtures; an empty collection
      // legitimately has none — FR-021).
      await page.goto(`/${locale}/work`, { timeout: 90_000 })
      const caseStudy = page.locator('main a[href*="/work/"]').first()
      if ((await caseStudy.count()) > 0) {
        await caseStudy.click()
        await page.waitForURL(/\/work\/.+/, { timeout: 45_000 })
        await expectRoomStagePresent(page)
      }
    })
  }

  test('stage is in-flow, spanning the whole document, behind all content', async ({ page }) => {
    await page.goto(`/${localeOf()}`)

    const stage = page.locator('[data-room-stage]')
    await expect(stage).toBeVisible()

    // Architecture B (research.md §2): absolute inside the relative page
    // wrapper, negative z-index — behind content, exactly document-sized.
    const { zIndex, position, heights } = await stage.evaluate((el) => ({
      zIndex: Number.parseInt(getComputedStyle(el).zIndex, 10),
      position: getComputedStyle(el).position,
      heights: {
        stage: el.getBoundingClientRect().height,
        document: document.documentElement.scrollHeight,
      },
    }))
    expect(position).toBe('absolute')
    expect(zIndex).toBeLessThan(0)
    // The stage covers the full rendered document height (± 2px rounding).
    expect(Math.abs(heights.stage - heights.document)).toBeLessThanOrEqual(2)
  })

  test('wall bands paint the full width — no plain-background gaps', async ({ page }) => {
    await page.goto(`/${localeOf()}`)

    const viewport = page.viewportSize()!
    for (const layerId of ['wainscot', 'floor'] as const) {
      const layer = page.locator(`[data-room-layer="${layerId}"]`)
      await expect(layer).toBeVisible()
      const box = await layer.boundingBox()
      // Full-bleed horizontal bands (physical right/left, x = 0).
      expect(box!.x).toBe(0)
      expect(box!.width).toBe(viewport.width)
    }

    // In-flow anchoring (research.md §2): the FLOOR meets the page bottom,
    // and the wainscot sits directly on top of it.
    const floorBox = await page.locator('[data-room-layer="floor"]').boundingBox()
    const floorBottomDelta = await page.evaluate((rectBottom) => {
      return Math.abs(rectBottom + window.scrollY - document.documentElement.scrollHeight)
    }, floorBox!.y + floorBox!.height)
    expect(floorBottomDelta).toBeLessThanOrEqual(2)

    const wainscotBox = await page.locator('[data-room-layer="wainscot"]').boundingBox()
    expect(Math.abs(wainscotBox!.y + wainscotBox!.height - floorBox!.y)).toBeLessThanOrEqual(2)

    // The bands are actually painted, not transparent placeholders.
    for (const layerId of ['wainscot', 'floor'] as const) {
      const background = await page
        .locator(`[data-room-layer="${layerId}"]`)
        .evaluate((el) => getComputedStyle(el).backgroundColor)
      expect(background).not.toBe('rgba(0, 0, 0, 0)')
    }

    // Furniture is attached everywhere and painted where the gutters allow
    // (≥ 1440px — the RTL describe below runs at 1600px for visibility).
    for (const layerId of ['window', 'gallery', 'bookcase', 'door'] as const) {
      await expect(page.locator(`[data-room-layer="${layerId}"]`)).toBeAttached()
    }
  })

  test('room stays continuous behind the footer — floor meets the document bottom', async ({
    page,
  }) => {
    await page.goto(`/${localeOf()}`)

    const stage = page.locator('[data-room-stage]')
    const heightBefore = await stage.evaluate((el) => el.getBoundingClientRect().height)

    // Scroll to the very bottom (past every section, into the footer area).
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight))
    await expect(page.locator('footer:visible')).toBeVisible()

    // In-flow: the stage geometry is effectively stable with scroll (the
    // scrolled header state may shift the document by a pixel or two), and
    // the floor band still ends at the document bottom.
    const heightAfter = await stage.evaluate((el) => el.getBoundingClientRect().height)
    expect(Math.abs(heightAfter - heightBefore)).toBeLessThanOrEqual(3)
    const floorBottomDelta = await page
      .locator('[data-room-layer="floor"]')
      .evaluate((el) => {
        const rect = el.getBoundingClientRect()
        return Math.abs(rect.bottom + window.scrollY - document.documentElement.scrollHeight)
      })
    expect(floorBottomDelta).toBeLessThanOrEqual(3)
  })

  test('season slots are exposed per the room contract', async ({ page }) => {
    await page.goto(`/${localeOf()}`)

    await expect(page.locator('[data-room-layer="window"]')).toHaveAttribute(
      'data-room-season-slot',
      'window',
    )
    await expect(page.locator('[data-room-layer="bookcase"]')).toHaveAttribute(
      'data-room-season-slot',
      'room-props',
    )
    await expect(page.locator('[data-room-layer="floor"]')).toHaveAttribute(
      'data-room-season-slot',
      'room-props',
    )
  })
})

test.describe('US1: RTL never mirrors the room art (FR-004)', () => {
  // Furniture only paints ≥ 1440px — run the visibility comparisons wide.
  test.use({ viewport: { width: 1600, height: 1000 } })

  test('physical layer coordinates are identical in EN and AR', async ({ page }) => {
    const boxesByLocale: Record<string, (Record<string, number> | null)[]> = {}

    for (const locale of LOCALES) {
      await page.goto(`/${locale}`)
      await expect(page.locator('[data-room-stage]')).toBeAttached()
      await expect(page.locator('html')).toHaveAttribute(
        'dir',
        locale === 'ar' ? 'rtl' : 'ltr',
      )

      boxesByLocale[locale] = []
      for (const layerId of ['window', 'gallery', 'bookcase', 'door'] as const) {
        const layer = page.locator(`[data-room-layer="${layerId}"]`)
        boxesByLocale[locale].push(await layer.boundingBox())
      }
    }

    // FR-004 guards MIRRORING: the horizontal geometry (x + width) of every
    // piece is identical in AR and EN — physical anchors never flip sides.
    // Vertical positions legitimately differ between locales: percentage
    // (gallery) and page-bottom (bookcase/door) anchors follow the document
    // height, and Arabic text wraps the content taller or shorter.
    const horizontal = (boxes: (Record<string, number> | null)[]) =>
      boxes.map((box) => (box ? { x: box.x, width: box.width } : null))
    expect(horizontal(boxesByLocale.ar)).toEqual(horizontal(boxesByLocale.en))

    // And no layer is ever scale-flipped (works attached, painted or not).
    for (const layerId of ['window', 'gallery', 'bookcase', 'door'] as const) {
      await page.goto('/ar')
      const scaleX = await page
        .locator(`[data-room-layer="${layerId}"]`)
        .locator('svg')
        .evaluate((el) => {
          const transform = getComputedStyle(el).transform
          return transform === 'none' ? 1 : new DOMMatrix(transform).a
        })
      expect(scaleX).toBe(1)
    }
  })
})

test.describe('US1: suppression paths (contract §4)', () => {
  test('print emulation hides the room completely', async ({ page }) => {
    await page.goto(`/${localeOf()}`)

    await page.emulateMedia({ media: 'print' })
    await expect(page.locator('[data-room-stage]')).toBeHidden()
    await expect(page.locator('[data-ambient-canvas]')).toBeHidden()
  })

  test('reduced motion keeps the stage fully static', async ({ page }) => {
    await page.goto(`/${localeOf()}`)

    const stage = page.locator('[data-room-stage]')
    await expect(stage).toBeVisible()

    const motion = await stage
      .locator('[data-room-layer]')
      .evaluateAll((els) =>
        els.map((el) => ({
          animation: getComputedStyle(el).animationName,
          transition: getComputedStyle(el).transitionDuration,
        })),
      )
    for (const entry of motion) {
      expect(entry.animation).toBe('none')
      expect(entry.transition).toBe('0s')
    }
  })
})

test.describe('US1: the room with JavaScript disabled', () => {
  test.use({ javaScriptEnabled: false })

  test('renders the full static room with mood/season styling intact', async ({ page }) => {
    for (const locale of LOCALES) {
      await page.goto(`/${locale}`)

      await expectRoomStagePresent(page)

      // Mood/season are pure CSS: the bands stay painted with JS off.
      const background = await page
        .locator('[data-room-layer="wainscot"]')
        .evaluate((el) => getComputedStyle(el).backgroundColor)
      expect(background).not.toBe('rgba(0, 0, 0, 0)')
      // The window art stays attached (furniture only PAINTS ≥ 1440px —
      // attachment, not visibility, is the no-JS guarantee).
      await expect(page.locator('[data-room-layer="window"] svg')).toBeAttached()
    }
  })
})
