import { expect, test, type Locator } from '@playwright/test'

// Relative import (not the `@/` alias): no e2e spec relies on tsconfig path
// resolution inside Playwright's transform, and this keeps the manifest the
// single source of truth without duplicating the layer list here.
import { ROOM_LAYERS } from '../../src/lib/studio-room'

/**
 * T006 (US1, FR-001…FR-005, FR-015): the whole page is the inside of the
 * studio. The fixed room stage (contracts/room-dom.md) must sit behind every
 * public page in both locales, keep identical art orientation in RTL, hide at
 * print, and render fully static without JS.
 *
 * Route coverage: the seven fixed public routes plus the case-study template
 * (first `/work/[slug]` link when the collection has one) — Home's `#contact`
 * band is covered by the scroll-continuity check on `/`.
 *
 * Runs across `en-desktop`, `ar-desktop`, `mobile-360` and `reduced-motion`.
 * On mobile the door/shelf layers are visually simplified away (CSS only) but
 * stay attached — the manifest-set assertion checks attachment, not visibility.
 */

const ROUTES = ['', '/work', '/about', '/services', '/resume', '/faq', '/privacy'] as const
const LOCALES = ['en', 'ar'] as const

const MANIFEST_LAYER_IDS = ROOM_LAYERS.map((layer) => layer.id)

const isMobileProject = () => test.info().project.name === 'mobile-360'
const isArabicProject = () => test.info().project.name === 'ar-desktop'
const localeOf = () => (isArabicProject() ? 'ar' : 'en')

async function expectRoomStagePresent(page: import('@playwright/test').Page) {
  const stage = page.locator('[data-room-stage]')
  await expect(stage).toBeAttached()

  // Decorative-only, forever (contract §2/§5): hidden from AT, never interactive.
  await expect(stage).toHaveAttribute('aria-hidden', 'true')
  await expect(stage).toHaveCSS('pointer-events', 'none')

  // The layer set matches the compile-time manifest, in stacking order.
  const layerIds = await stage
    .locator('[data-room-layer]')
    .evaluateAll((els) => els.map((el) => el.getAttribute('data-room-layer')))
  expect(layerIds).toEqual(MANIFEST_LAYER_IDS)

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

  test('stage is fixed to the viewport, behind all content', async ({ page }) => {
    await page.goto(`/${localeOf()}`)

    const stage = page.locator('[data-room-stage]')
    await expect(stage).toBeVisible()

    const viewport = page.viewportSize()!
    const box = await stage.boundingBox()
    expect(box).toEqual({ x: 0, y: 0, width: viewport.width, height: viewport.height })

    // Behind content: negative z-index + fixed positioning (contract §1).
    const { zIndex, position } = await stage.evaluate((el) => ({
      zIndex: Number.parseInt(getComputedStyle(el).zIndex, 10),
      position: getComputedStyle(el).position,
    }))
    expect(position).toBe('fixed')
    expect(zIndex).toBeLessThan(0)
  })

  test('wall bands paint the full width — no plain-background gaps', async ({ page }) => {
    await page.goto(`/${localeOf()}`)

    const viewport = page.viewportSize()!
    for (const layerId of ['wainscot', 'floor'] as const) {
      const layer = page.locator(`[data-room-layer="${layerId}"]`)
      await expect(layer).toBeVisible()
      const box = await layer.boundingBox()
      // Full-bleed horizontal bands anchored to the viewport bottom.
      expect(box!.x).toBe(0)
      expect(box!.width).toBe(viewport.width)
      expect(box!.y + box!.height).toBe(viewport.height)
    }

    // The bands are actually painted, not transparent placeholders.
    for (const layerId of ['wainscot', 'floor'] as const) {
      const background = await page
        .locator(`[data-room-layer="${layerId}"]`)
        .evaluate((el) => getComputedStyle(el).backgroundColor)
      expect(background).not.toBe('rgba(0, 0, 0, 0)')
    }

    // The window (and on desktop the door/shelf) furnish the room.
    const window = page.locator('[data-room-layer="window"]')
    await expect(window).toBeVisible()
    if (!isMobileProject()) {
      await expect(page.locator('[data-room-layer="door"]')).toBeVisible()
      await expect(page.locator('[data-room-layer="shelf"]')).toBeVisible()
    }
  })

  test('room stays continuous behind the footer — fixed stage survives scrolling', async ({
    page,
  }) => {
    await page.goto(`/${localeOf()}`)

    const stage = page.locator('[data-room-stage]')
    const before = await stage.boundingBox()

    // Scroll to the very bottom (past every section, into the footer area).
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight))
    await expect(page.locator('footer:visible')).toBeVisible()

    const after = await stage.boundingBox()
    expect(after).toEqual(before)
  })

  test('season slots are exposed per the room contract', async ({ page }) => {
    await page.goto(`/${localeOf()}`)

    await expect(page.locator('[data-room-layer="window"]')).toHaveAttribute(
      'data-room-season-slot',
      'window',
    )
    await expect(page.locator('[data-room-layer="shelf"]')).toHaveAttribute(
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
      for (const layerId of ['window', 'door', 'shelf'] as const) {
        const layer = page.locator(`[data-room-layer="${layerId}"]`)
        boxesByLocale[locale].push(await layer.boundingBox())
      }
    }

    // Physical (left/right) coordinates mean the AR boxes match EN exactly.
    expect(boxesByLocale.ar).toEqual(boxesByLocale.en)

    // And no layer is ever scale-flipped.
    for (const layerId of ['window', 'door', 'shelf'] as const) {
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
      await expect(page.locator('[data-room-layer="window"] svg')).toBeVisible()
    }
  })
})
