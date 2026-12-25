import { expect, test, type Browser, type BrowserContextOptions, type Page } from '@playwright/test'

import { seedStoredAppearance } from './helpers/appearance'
import { formatViolations, scanSeriousViolations } from './helpers/axe'

// "A Day in the Studio" (specs/005-studio-immersion/studio-day.md §2): the
// Home station engine. Desktop + full motion gets the stage behind the
// content (decorative, aria-hidden, Lenis on fine pointers); reduced motion
// and phones get static vignette bands and no stage at all; the painting is
// never mirrored in Arabic; anchors and keyboard scrolling keep working; no
// horizontal overflow anywhere; text stays readable in day and night.
//
// Every test builds its own context (viewport / motion / locale are the
// subject here), so the suite runs once — in the en-desktop project.
test.beforeEach(() => {
  test.skip(test.info().project.name !== 'en-desktop', 'self-contained contexts; runs once')
})

const DESKTOP = { width: 1440, height: 900 }
const STAGE_TIMEOUT = 25_000

async function open(
  browser: Browser,
  path: string,
  options: BrowserContextOptions & { appearance?: 'day' | 'night' } = {},
): Promise<Page> {
  const { appearance, ...contextOptions } = options
  const context = await browser.newContext({ viewport: DESKTOP, ...contextOptions })
  if (appearance) await context.addInitScript(seedStoredAppearance, appearance)
  const page = await context.newPage()
  await page.goto(path, { waitUntil: 'load' })
  return page
}

async function waitForLiveStage(page: Page) {
  await expect(page.locator('html')).toHaveAttribute('data-studio-stage', 'live', {
    timeout: STAGE_TIMEOUT,
  })
}

/** Scroll offset at which a station's vista sits centred in the viewport (camera arrived). */
async function arrivalScroll(page: Page, station: string): Promise<number> {
  return page.evaluate((id) => {
    const vista = document.querySelector<HTMLElement>(`[data-station-vista="${id}"]`)
    if (!vista) throw new Error(`no vista for ${id}`)
    const rect = vista.getBoundingClientRect()
    return Math.round(rect.top + window.scrollY + rect.height / 2 - window.innerHeight / 2)
  }, station)
}

async function scrollToAndSettle(page: Page, y: number) {
  await page.evaluate((top) => window.scrollTo(0, top), y)
  // Lenis / the camera glide settle well within this.
  await page.waitForTimeout(1200)
}

const stations = (page: Page) =>
  page
    .locator('[data-studio-day] [data-station]')
    .evaluateAll((els) => els.map((el) => (el as HTMLElement).dataset.station as string))

test.describe('studio day stage (desktop, full motion)', () => {
  for (const locale of ['en', 'ar'] as const) {
    test(`stage is decorative, live, and invisible at the top (${locale})`, async ({ browser }) => {
      const page = await open(browser, `/${locale}`)
      const host = page.locator('[data-studio-stage-host]')
      await expect(host).toHaveCount(1)
      await expect(host).toHaveAttribute('aria-hidden', 'true')
      await waitForLiveStage(page)

      const view = host.locator('.studio-stage-view')
      await expect(view).toHaveCount(1)
      await expect(view).toHaveAttribute('dir', 'ltr')
      await expect(host.locator('img')).not.toHaveCount(0)
      for (const alt of await host
        .locator('img')
        .evaluateAll((imgs) => imgs.map((img) => img.getAttribute('alt')))) {
        expect(alt).toBe('')
      }
      // LCP guard: at the top of the page the painting is fully transparent.
      expect(await view.evaluate((el) => getComputedStyle(el).opacity)).toBe('0')
      // Lenis (fine pointer, full motion) is the one smooth-scroll engine.
      await expect(page.locator('html')).toHaveClass(/(^|\s)lenis(\s|$)/)

      // Every station section is marked and opened by its vista.
      const ids = await stations(page)
      expect(ids.length).toBeGreaterThan(0)
      expect(ids.at(-1)).toBe('door')
      for (const id of ids) {
        await expect(page.locator(`[data-station-vista="${id}"]`)).toHaveAttribute(
          'aria-hidden',
          'true',
        )
      }

      // Scrolling to the door brings the painting in and switches the lamp on.
      await scrollToAndSettle(page, await arrivalScroll(page, 'door'))
      expect(Number(await view.evaluate((el) => getComputedStyle(el).opacity))).toBe(1)
      const lamp = Number(
        await host.locator('.studio-stage-lamp').evaluate((el) => getComputedStyle(el).opacity),
      )
      expect(lamp).toBeGreaterThan(0.5)
      await page.context().close()
    })
  }

  test('in Arabic the camera moves to the other side and the painting is never mirrored', async ({
    browser,
  }) => {
    const cameraAt = async (locale: 'en' | 'ar') => {
      const page = await open(browser, `/${locale}`)
      await waitForLiveStage(page)
      const first = (await stations(page))[0]
      await scrollToAndSettle(page, await arrivalScroll(page, first))
      const camera = page.locator('.studio-stage-camera')
      const transform = await camera.evaluate((el) => getComputedStyle(el).transform)
      const figure = await page.locator(`.studio-stage [data-pose="${first}"]`).boundingBox()
      await page.context().close()
      const [a, , , d] = /matrix\(([^)]+)\)/.exec(transform)![1]!.split(',').map(Number)
      return { a: a!, d: d!, centre: (figure!.x + figure!.width / 2) / DESKTOP.width }
    }
    const en = await cameraAt('en')
    const ar = await cameraAt('ar')
    // matrix(a, b, c, d, e, f): a > 0 means no horizontal flip.
    expect(ar.a).toBeGreaterThan(0)
    expect(ar.a).toBeCloseTo(en.a, 4)
    expect(ar.d).toBeCloseTo(en.d, 4)
    // Adham stands beside the copy: right of it in English, left in Arabic.
    expect(en.centre).toBeGreaterThan(0.55)
    expect(ar.centre).toBeLessThan(0.45)
  })

  test('anchor links and keyboard scrolling still work with Lenis', async ({ browser }) => {
    const page = await open(browser, '/en')
    await waitForLiveStage(page)
    await expect(page.locator('html')).toHaveClass(/(^|\s)lenis(\s|$)/)

    await page.locator('main a[href="#contact"]').first().click()
    await expect
      .poll(() =>
        page.locator('#contact').evaluate((el) => {
          const rect = el.getBoundingClientRect()
          return rect.top >= -1 && rect.top < window.innerHeight
        }),
      )
      .toBe(true)

    await page.evaluate(() => window.scrollTo(0, 0))
    await page.waitForTimeout(400)
    await page.locator('body').click({ position: { x: 5, y: 300 } })
    await page.keyboard.press('PageDown')
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(300)
    // Let the animated PageDown scroll come to rest first: an End pressed
    // mid-animation was occasionally dropped on CI (scroll stayed put).
    await expect
      .poll(() =>
        page.evaluate(
          () =>
            new Promise<boolean>((resolve) => {
              const before = window.scrollY
              setTimeout(() => resolve(window.scrollY === before), 150)
            }),
        ),
      )
      .toBe(true)
    await page.keyboard.press('End')
    await expect
      .poll(() =>
        page.evaluate(
          () => document.documentElement.scrollHeight - window.innerHeight - window.scrollY,
        ),
      )
      .toBeLessThan(4)
    await page.context().close()
  })

  for (const appearance of ['day', 'night'] as const) {
    test(`text over the painting stays readable — axe at every station (${appearance})`, async ({
      browser,
    }) => {
      test.setTimeout(180_000) // one full axe scan per station
      const page = await open(browser, '/en', { appearance })
      await waitForLiveStage(page)
      for (const id of await stations(page)) {
        await scrollToAndSettle(page, await arrivalScroll(page, id))
        const violations = await scanSeriousViolations(page)
        expect(formatViolations(violations), `station ${id}`).toEqual([])
      }
      await page.context().close()
    })
  }
})

test.describe('studio day static fallbacks', () => {
  test('reduced motion: no stage, no Lenis, static vignette bands', async ({ browser }) => {
    const page = await open(browser, '/en', {
      viewport: { width: 1280, height: 800 },
      reducedMotion: 'reduce',
    })
    await page.waitForTimeout(3000) // past load + idle: nothing may boot
    await expect(page.locator('.studio-stage-view')).toHaveCount(0)
    await expect(page.locator('html')).not.toHaveClass(/(^|\s)lenis(\s|$)/)
    await expect(page.locator('html')).not.toHaveAttribute('data-studio-stage', /.*/)
    await expectStaticBands(page)
    await page.context().close()
  })

  for (const locale of ['en', 'ar'] as const) {
    test(`mobile: stage is live on touch screens (${locale})`, async ({ browser }) => {
      const page = await open(browser, `/${locale}`, {
        viewport: { width: 390, height: 844 },
        isMobile: true,
        hasTouch: true,
      })
      const host = page.locator('[data-studio-stage-host]')
      await expect(host).toHaveCount(1)
      await expect(host).toHaveAttribute('aria-hidden', 'true')
      await waitForLiveStage(page)
      const view = host.locator('.studio-stage-view')
      await expect(view).toHaveCount(1)
      await expect(view).toHaveAttribute('dir', 'ltr')
      // Touch keeps native scrolling (no Lenis), while GSAP still drives the stage camera.
      await expect(page.locator('html')).not.toHaveClass(/(^|\s)lenis(\s|$)/)

      await scrollToAndSettle(page, await arrivalScroll(page, 'door'))
      expect(Number(await view.evaluate((el) => getComputedStyle(el).opacity))).toBe(1)
      const lamp = Number(
        await host.locator('.studio-stage-lamp').evaluate((el) => getComputedStyle(el).opacity),
      )
      expect(lamp).toBeGreaterThan(0.5)
      await page.context().close()
    })
  }

  test('mobile reduced-motion vignettes crop identically in English and Arabic (art not mirrored)', async ({
    browser,
  }) => {
    const crop = async (locale: 'en' | 'ar') => {
      const page = await open(browser, `/${locale}`, {
        viewport: { width: 390, height: 844 },
        isMobile: true,
        hasTouch: true,
        reducedMotion: 'reduce',
      })
      const offsets = await page.locator('[data-station-vista]').evaluateAll((vistas) =>
        vistas.map((vista) => {
          const frame = vista.querySelector('.station-vista-frame')!.getBoundingClientRect()
          const visible = Array.from(vista.querySelectorAll<HTMLElement>('.station-vignette')).find(
            (el) => getComputedStyle(el).display !== 'none',
          )!
          const rect = visible.getBoundingClientRect()
          return {
            id: (vista as HTMLElement).dataset.stationVista,
            dx: Math.round(rect.left - frame.left),
            dy: Math.round(rect.top - frame.top),
            w: Math.round(rect.width),
          }
        }),
      )
      await page.context().close()
      return offsets
    }
    expect(await crop('ar')).toEqual(await crop('en'))
  })
})

async function expectStaticBands(page: Page) {
  const ids = await stations(page)
  expect(ids.length).toBeGreaterThan(0)
  for (const id of ids) {
    const vista = page.locator(`[data-station-vista="${id}"]`)
    await expect(vista).toHaveAttribute('aria-hidden', 'true')
    await expect(vista).toHaveAttribute('dir', 'ltr')
    await vista.scrollIntoViewIfNeeded()
    const box = await vista.boundingBox()
    // A calm still band (21rem at most), never a screen-filling picture.
    expect(box?.height ?? 0).toBeGreaterThan(80)
    expect(box?.height ?? 999).toBeLessThanOrEqual(340)
    const frame = vista.locator('.station-vista-frame')
    expect(await frame.evaluate((el) => getComputedStyle(el).opacity)).toBe('1')
    const img = vista.locator('.station-vignette img').filter({ visible: true }).first()
    await expect(img).toHaveAttribute('alt', '')
    await expect
      .poll(() => img.evaluate((el: HTMLImageElement) => el.complete && el.naturalWidth > 0))
      .toBe(true)
    // Never mirrored: no negative horizontal scale anywhere on the art.
    const transform = await img.evaluate((el) => getComputedStyle(el.parentElement!).transform)
    expect(transform === 'none' || !/matrix\(-/.test(transform)).toBe(true)
  }
}

test.describe('studio day layout', () => {
  const WIDTHS = [320, 768, 1280, 1920] as const
  for (const locale of ['en', 'ar'] as const) {
    for (const width of WIDTHS) {
      test(`no horizontal overflow at ${width}px (${locale})`, async ({ browser }) => {
        const page = await open(browser, `/${locale}`, { viewport: { width, height: 900 } })
        await waitForLiveStage(page)
        const overflow = () =>
          page.evaluate(
            () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
          )
        expect(await overflow()).toBeLessThanOrEqual(0)
        // Walk the whole page so every station (and the stage) is exercised.
        const height = await page.evaluate(() => document.documentElement.scrollHeight)
        for (let y = 0; y < height; y += 900) {
          await page.evaluate((top) => window.scrollTo(0, top), y)
          await page.waitForTimeout(80)
        }
        await page.waitForTimeout(500)
        expect(await overflow()).toBeLessThanOrEqual(0)
        await page.context().close()
      })
    }
  }
})
