import { expect, test, type Browser, type BrowserContextOptions, type Page } from '@playwright/test'

import { seedStoredAppearance } from './helpers/appearance'

// Feature 006 — the painted companion (specs/006-painted-companion): Adham in
// one painted pose per station. On the desktop stage the pose follows the
// camera with calm dissolves; vignettes (phones, reduced motion, no JS) show
// each station's pose still; the "Ambient motion" switch rests him (feature
// 005 behaviour); print shows no figure. Self-contained contexts, so the
// suite runs once — in the en-desktop project.
test.beforeEach(() => {
  test.skip(test.info().project.name !== 'en-desktop', 'self-contained contexts; runs once')
})

const DESKTOP = { width: 1440, height: 900 }
const PHONE = { width: 390, height: 844 }
const STAGE_TIMEOUT = 25_000

type Open = BrowserContextOptions & { appearance?: 'day' | 'night'; ambientPaused?: boolean }

async function open(browser: Browser, path: string, options: Open = {}): Promise<Page> {
  const { appearance, ambientPaused, ...contextOptions } = options
  const context = await browser.newContext({ viewport: DESKTOP, ...contextOptions })
  if (appearance) await context.addInitScript(seedStoredAppearance, appearance)
  if (ambientPaused) {
    await context.addInitScript(() => {
      try {
        localStorage.setItem('ambient-effects', 'paused')
      } catch {}
    })
  }
  const page = await context.newPage()
  await page.goto(path, { waitUntil: 'load' })
  return page
}

async function waitForLiveStage(page: Page) {
  await expect(page.locator('html')).toHaveAttribute('data-studio-stage', 'live', {
    timeout: STAGE_TIMEOUT,
  })
}

const stations = (page: Page) =>
  page
    .locator('[data-studio-day] [data-station]')
    .evaluateAll((els) => els.map((el) => (el as HTMLElement).dataset.station as string))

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
  await page.waitForTimeout(1300)
}

/** Computed opacity of every pose layer on the stage, by station. */
const stageOpacities = (page: Page) =>
  page.evaluate(() => {
    const out: Record<string, number> = {}
    for (const layer of document.querySelectorAll<HTMLElement>('.studio-stage [data-pose]')) {
      out[layer.dataset.pose as string] = Number(getComputedStyle(layer).opacity)
    }
    return out
  })

test.describe('painted companion on the desktop stage', () => {
  for (const [locale, appearance] of [
    ['en', 'day'],
    ['ar', 'night'],
  ] as const) {
    test(`each station shows its own pose (${locale}, ${appearance})`, async ({ browser }) => {
      const errors: string[] = []
      const page = await open(browser, `/${locale}`, { appearance })
      page.on('pageerror', (error) => errors.push(String(error)))
      await waitForLiveStage(page)

      const route = await stations(page)
      expect(route.length).toBeGreaterThan(0)
      // Decorative and never focusable.
      for (const layer of await page.locator('.studio-stage [data-pose]').all()) {
        await expect(layer).toHaveCSS('pointer-events', 'none')
      }

      for (const id of route) {
        await scrollToAndSettle(page, await arrivalScroll(page, id))
        const ops = await stageOpacities(page)
        expect(ops[id], `${id} pose at its station`).toBeGreaterThanOrEqual(0.95)
        for (const [other, value] of Object.entries(ops)) {
          if (other !== id) expect(value, `${other} hidden at ${id}`).toBeLessThanOrEqual(0.05)
        }
      }

      // Along the move between the first two stations the poses dissolve:
      // never two strong poses at once, and the hand-over passes through a
      // moment where neither stands at full strength (no hard cut).
      if (route.length >= 2) {
        const a = await arrivalScroll(page, route[0]!)
        const b = await arrivalScroll(page, route[1]!)
        let sawDissolve = false
        for (let i = 1; i < 8; i++) {
          await scrollToAndSettle(page, Math.round(a + ((b - a) * i) / 8))
          const ops = await stageOpacities(page)
          const from = ops[route[0]!] ?? 0
          const to = ops[route[1]!] ?? 0
          expect(Math.min(from, to), `two strong poses at step ${i}`).toBeLessThan(0.6)
          if (from < 0.95 && to < 0.95) sawDissolve = true
        }
        expect(sawDissolve, 'a dissolve, not a hard cut').toBe(true)
      }

      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      )
      expect(overflow).toBeLessThanOrEqual(0)
      expect(errors).toEqual([])
      await page.context().close()
    })
  }

  test('the stage pose breathes, slowly, only on the stage', async ({ browser }) => {
    const page = await open(browser, '/en')
    await waitForLiveStage(page)
    const [first] = await stations(page)
    await scrollToAndSettle(page, await arrivalScroll(page, first!))
    const stageAnim = await page
      .locator(`.studio-stage [data-pose="${first}"]`)
      .evaluate((el) => [getComputedStyle(el).animationName, getComputedStyle(el).animationDuration])
    expect(stageAnim).toEqual(['figure-breathe', '6s'])
    const heroAnim = await page
      .locator('[data-studio-hero] [data-pose="desk"]')
      .evaluate((el) => getComputedStyle(el).animationName)
    expect(heroAnim).toBe('none')
    await page.context().close()
  })
})

test.describe('resting Adham ("Ambient motion" off)', () => {
  test('only the desk pose ever shows, and it survives a reload and Arabic', async ({
    browser,
  }) => {
    const page = await open(browser, '/en', { ambientPaused: true })
    await expect(page.locator('html')).toHaveAttribute('data-ambient-paused', 'true')
    await waitForLiveStage(page)
    for (const path of ['/en', '/ar']) {
      if (path !== '/en') await page.goto(path, { waitUntil: 'load' })
      await waitForLiveStage(page)
      for (const id of await stations(page)) {
        await scrollToAndSettle(page, await arrivalScroll(page, id))
        const ops = await stageOpacities(page)
        for (const [pose, value] of Object.entries(ops)) {
          if (pose !== 'desk') expect(value, `${pose} rests at ${id}`).toBeLessThanOrEqual(0.01)
        }
      }
      // No breathing while resting.
      const anim = await page
        .locator('.studio-stage [data-pose="desk"]')
        .evaluate((el) => getComputedStyle(el).animationName)
      expect(anim).toBe('none')
    }

    // Calling him back brings the station poses without a reload.
    await page.goto('/en', { waitUntil: 'load' })
    await waitForLiveStage(page)
    await page.getByRole('button', { name: 'Ambient motion' }).click()
    await expect(page.locator('html')).toHaveAttribute('data-ambient-paused', 'false')
    const [first] = await stations(page)
    await scrollToAndSettle(page, await arrivalScroll(page, first!))
    expect((await stageOpacities(page))[first!]).toBeGreaterThanOrEqual(0.95)
    await page.context().close()
  })
})

test.describe('painted companion on mobile screens (live stage)', () => {
  test('phone shows each station pose on the live stage without overflow', async ({ browser }) => {
    const errors: string[] = []
    const page = await open(browser, '/en', {
      viewport: PHONE,
      isMobile: true,
      hasTouch: true,
    })
    page.on('pageerror', (error) => errors.push(String(error)))
    await waitForLiveStage(page)

    const route = await stations(page)
    expect(route.length).toBeGreaterThan(0)
    for (const id of route) {
      await scrollToAndSettle(page, await arrivalScroll(page, id))
      const ops = await stageOpacities(page)
      expect(ops[id], `${id} pose at its mobile station`).toBeGreaterThanOrEqual(0.95)
      for (const [other, value] of Object.entries(ops)) {
        if (other !== id) expect(value, `${other} hidden at mobile ${id}`).toBeLessThanOrEqual(0.05)
      }
    }

    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    )
    expect(overflow).toBeLessThanOrEqual(0)
    expect(errors).toEqual([])
    await page.context().close()
  })
})

test.describe('static fallbacks', () => {
  const cases: Array<[string, Open]> = [
    ['reduced motion', { reducedMotion: 'reduce' }],
    ['no JavaScript', { javaScriptEnabled: false }],
  ]
  for (const [name, options] of cases) {
    test(`every vignette shows its station's pose, still (${name})`, async ({ browser }) => {
      const page = await open(browser, '/en', options)
      const route = await stations(page)
      expect(route.length).toBeGreaterThan(0)
      for (const id of route) {
        const vista = page.locator(`[data-station-vista="${id}"]`)
        await expect(vista.locator(`[data-pose="${id}"]`).first()).toBeAttached()
        await expect(vista.locator('[data-pose]').first()).toHaveAttribute('data-pose', id)
      }
      if (options.javaScriptEnabled !== false) {
        const vista = page.locator(`[data-station-vista="${route[0]}"]`)
        await vista.scrollIntoViewIfNeeded()
        const layer = vista.locator('[data-pose]').first()
        const before = await layer.evaluate((el) => [
          getComputedStyle(el).opacity,
          getComputedStyle(el).transform,
          getComputedStyle(el).animationName,
        ])
        await page.waitForTimeout(3000)
        const after = await layer.evaluate((el) => [
          getComputedStyle(el).opacity,
          getComputedStyle(el).transform,
          getComputedStyle(el).animationName,
        ])
        expect(after).toEqual(before)
        expect(after[2]).toBe('none')
      }
      await page.context().close()
    })
  }

  test('print shows no figure', async ({ browser }) => {
    const page = await open(browser, '/en')
    await page.emulateMedia({ media: 'print' })
    const visible = await page.evaluate(
      () =>
        [...document.querySelectorAll<HTMLElement>('[data-figure]')].filter(
          (el) => getComputedStyle(el).display !== 'none' && el.getClientRects().length > 0,
        ).length,
    )
    expect(visible).toBe(0)
    await page.context().close()
  })
})
