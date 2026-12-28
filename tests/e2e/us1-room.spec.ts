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
 * 2026-12-16 (docs/rnd/05-studio-day-direction.md §5): the free-floating
 * gutter furniture (window/gallery/bookcase/door) was REMOVED — it clashed
 * with the painted hero. The stage is architecture only (wall, ceiling,
 * wainscot, floor); these specs assert the furniture stays absent.
 *
 * Route coverage: the seven fixed public routes plus the case-study template
 * (first `/work/[slug]` link when the collection has one) — Home's `#contact`
 * band is covered by the scroll-continuity check on `/`.
 *
 * Runs across `en-desktop`, `ar-desktop`, `mobile-360` and `reduced-motion`.
 */

const ROUTES = ['', '/work', '/about', '/services', '/resume', '/contact'] as const
const LOCALES = ['en', 'ar'] as const

const MANIFEST_LAYER_IDS = ROOM_LAYERS.map((layer) => layer.id)
const REMOVED_FURNITURE = ['window', 'gallery', 'bookcase', 'door'] as const

const isArabicProject = () => test.info().project.name === 'ar-desktop'
const localeOf = () => (isArabicProject() ? 'ar' : 'en')

async function expectRoomStagePresent(page: import('@playwright/test').Page) {
  const stage = page.locator('[data-room-stage]')
  await expect(stage).toBeAttached()

  // Decorative-only, forever (contract §2/§5): hidden from AT, never interactive.
  await expect(stage).toHaveAttribute('aria-hidden', 'true')
  await expect(stage).toHaveCSS('pointer-events', 'none')

  // The layer SET matches the compile-time manifest. (Paint order is an
  // implementation detail of StudioRoomStage, so this compares sets, not
  // sequences.)
  const layerIds = await stage
    .locator('[data-room-layer]')
    .evaluateAll((els) => els.map((el) => el.getAttribute('data-room-layer')))
  expect([...layerIds].sort()).toEqual([...MANIFEST_LAYER_IDS].sort())

  // The removed gutter furniture never comes back (05 §5, 2026-12-16).
  for (const removed of REMOVED_FURNITURE) {
    await expect(stage.locator(`[data-room-layer="${removed}"]`)).toHaveCount(0)
  }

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
        .evaluate((el) => getComputedStyle(el).backgroundImage)
      expect(background).toContain('/studio/floor/')
    }

    // The ceiling trim stays a full-bleed band at the very top of the room.
    const ceiling = page.locator('[data-room-layer="ceiling"]')
    await expect(ceiling).toBeVisible()
    const ceilingBox = await ceiling.boundingBox()
    expect(ceilingBox!.x).toBe(0)
    expect(ceilingBox!.width).toBe(viewport.width)

    // No gutter furniture is painted anywhere (removed 2026-12-16).
    for (const removed of REMOVED_FURNITURE) {
      await expect(page.locator(`[data-room-layer="${removed}"]`)).toHaveCount(0)
    }
  })

  test('room stays continuous behind the footer — floor meets the document bottom', async ({
    page,
  }) => {
    await page.goto(`/${localeOf()}`)

    const stage = page.locator('[data-room-stage]')
    const floorGap = () =>
      page.locator('[data-room-layer="floor"]').evaluate((el) => {
        const rect = el.getBoundingClientRect()
        return Math.abs(rect.bottom + window.scrollY - document.documentElement.scrollHeight)
      })
    // Also while the lower stations are still being laid out (lay-out-late.ts).
    expect(await floorGap()).toBeLessThanOrEqual(3)
    await expect(page.locator('html[data-late]')).toHaveCount(0)
    const heightBefore = await stage.evaluate((el) => el.getBoundingClientRect().height)

    // Scroll to the very bottom (past every section, into the footer area).
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight))
    await expect(page.locator('footer:visible')).toBeVisible()

    // In-flow: the stage geometry is effectively stable with scroll (the
    // scrolled header state may shift the document by a pixel or two), and
    // the floor band still ends at the document bottom.
    const heightAfter = await stage.evaluate((el) => el.getBoundingClientRect().height)
    expect(Math.abs(heightAfter - heightBefore)).toBeLessThanOrEqual(3)
    expect(await floorGap()).toBeLessThanOrEqual(3)
  })

  test('the first paint of Home waits for the name on the wall', async ({ page }) => {
    await page.goto(`/${localeOf()}`)
    const wait = page.locator('head link[rel="expect"][blocking="render"]')
    await expect(wait).toHaveCount(1)
    await expect(page.locator((await wait.getAttribute('href'))!)).toHaveCount(1)
  })

  test('a link to a place on Home lands on it before the sections below are laid out', async ({
    page,
  }) => {
    // The page never gets a quiet moment, like a slow phone in its first seconds.
    await page.addInitScript(() => {
      window.requestIdleCallback = () => 1
    })
    await page.goto(`/${localeOf()}`)
    await expect(page.locator('html[data-late]')).toHaveCount(1)
    await page.locator('.hero-actions a[href="#contact"]').click()
    // On the section, or as near to it as the end of the page allows.
    const missedBy = () =>
      page.locator('#contact').evaluate((el) => {
        const toTheEnd = document.documentElement.scrollHeight - window.innerHeight - window.scrollY
        return Math.round(Math.min(Math.abs(el.getBoundingClientRect().top), Math.abs(toTheEnd)))
      })
    await expect.poll(missedBy).toBeLessThan(130)
  })

  test('season slots are exposed per the room contract', async ({ page }) => {
    await page.goto(`/${localeOf()}`)

    // Since the furniture removal only the floor carries a slot.
    await expect(page.locator('[data-room-layer="floor"]')).toHaveAttribute(
      'data-room-season-slot',
      'room-props',
    )
    await expect(page.locator('[data-room-stage] [data-room-season-slot]')).toHaveCount(1)
  })
})

test.describe('US1: RTL never mirrors the room art (FR-004)', () => {
  // Wide viewport: the widest layout the gutters ever had.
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
      for (const layerId of MANIFEST_LAYER_IDS) {
        const layer = page.locator(`[data-room-layer="${layerId}"]`)
        boxesByLocale[locale].push(await layer.boundingBox())
      }
    }

    // FR-004 guards MIRRORING: the horizontal geometry (x + width) of every
    // band is identical in AR and EN — physical anchors never flip sides.
    // Vertical positions legitimately differ between locales: the bands
    // follow the document height, and Arabic text wraps taller or shorter.
    const horizontal = (boxes: (Record<string, number> | null)[]) =>
      boxes.map((box) => (box ? { x: box.x, width: box.width } : null))
    expect(horizontal(boxesByLocale.ar)).toEqual(horizontal(boxesByLocale.en))

    // And no layer is ever scale-flipped.
    await page.goto('/ar')
    for (const layerId of MANIFEST_LAYER_IDS) {
      const scaleX = await page.locator(`[data-room-layer="${layerId}"]`).evaluate((el) => {
        const transform = getComputedStyle(el).transform
        return transform === 'none' ? 1 : new DOMMatrix(transform).a
      })
      expect(scaleX, layerId).toBe(1)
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
    // Emulate the preference on every project (the wainscot's winter
    // transition is legitimately 1.8s when motion is allowed).
    await page.emulateMedia({ reducedMotion: 'reduce' })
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
        .evaluate((el) => getComputedStyle(el).backgroundImage)
      expect(background).toContain('/studio/floor/wall-')
      // The floorboards stay painted with JS off too.
      const floor = await page
        .locator('[data-room-layer="floor"]')
        .evaluate((el) => getComputedStyle(el).backgroundImage)
      expect(floor).toContain('/studio/floor/floor-')
    }
  })
})
