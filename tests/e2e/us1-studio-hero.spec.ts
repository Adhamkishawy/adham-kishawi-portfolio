import { expect, test, type Locator, type Page } from '@playwright/test'

import { appearanceEventListenerInitScript, waitForLampHydration } from './helpers/appearance'

const EPS = 0.5

async function box(locator: Locator) {
  const rect = await locator.boundingBox()
  if (!rect) throw new Error(`no bounding box for ${locator.toString()}`)
  return rect
}

function intersects(
  a: { x: number; y: number; width: number; height: number },
  b: { x: number; y: number; width: number; height: number },
): boolean {
  return (
    a.x < b.x + b.width - EPS &&
    b.x < a.x + a.width - EPS &&
    a.y < b.y + b.height - EPS &&
    b.y < a.y + a.height - EPS
  )
}

const isMobileProject = () => test.info().project.name === 'mobile-360'
const isArabicProject = () => test.info().project.name === 'ar-desktop'

/** Adham as the visitor sees him through the window: his plate, clipped to the opening. */
async function adhamInWindow(page: Page) {
  const figure = await box(page.locator('[data-scene] [data-pose="desk"]'))
  const left = await box(page.locator('[data-plate="sash-left"]'))
  const right = await box(page.locator('[data-plate="sash-right"]'))
  const x = Math.max(figure.x, left.x)
  const end = Math.min(figure.x + figure.width, right.x + right.width)
  const y = Math.max(figure.y, left.y)
  const bottom = Math.min(figure.y + figure.height, left.y + left.height)
  return { x, y, width: end - x, height: bottom - y }
}

test.describe('US1: the opening — his name on the wall, the lit window beside it', () => {
  test('name, what he does, status and both actions fit the first viewport and never cover him', async ({
    page,
  }) => {
    const locale = isArabicProject() ? 'ar' : 'en'
    await page.goto(`/${locale}`)

    const scene = page.locator('[data-studio-stage-host]')
    await expect(scene).toHaveAttribute('aria-hidden', 'true')
    await expect(scene.locator('[data-scene]')).toHaveAttribute('dir', 'ltr')
    await expect(scene.locator('[data-plate="house"] img')).toBeVisible()

    const viewport = page.viewportSize()!
    const him = await adhamInWindow(page)
    // He really is in the window, not behind its frame.
    expect(him.width).toBeGreaterThan(20)
    expect(him.height).toBeGreaterThan(80)

    const wall = page.locator('[data-hero-copy]')
    const pieces = [page.locator('main h1'), wall.locator('.hero-does'), wall.getByRole('status'), ...(await wall.locator('a').all())]
    expect(pieces.length).toBeGreaterThanOrEqual(5)
    for (const piece of pieces) {
      const rect = await box(piece)
      expect(rect.y).toBeGreaterThanOrEqual(0)
      expect(rect.y + rect.height).toBeLessThanOrEqual(viewport.height)
      expect(rect.x).toBeGreaterThanOrEqual(0)
      expect(rect.x + rect.width).toBeLessThanOrEqual(viewport.width)
      expect(intersects(rect, him)).toBe(false)
    }
    if (!isMobileProject()) {
      // The scene fills the first viewport behind the floating header.
      const view = await box(scene.locator('[data-scene]'))
      expect(view.y).toBeLessThanOrEqual(0)
      expect(view.y + view.height).toBeGreaterThanOrEqual(viewport.height - 1)
    }
  })

  test('Arabic looks from the other side; nothing in the art is mirrored', async ({ browser }) => {
    test.skip(isMobileProject(), 'phones stand in front of the window in both languages')
    const windowCentre = async (locale: 'en' | 'ar') => {
      const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
      await page.goto(`/${locale}`)
      const left = await box(page.locator('[data-plate="sash-left"]'))
      const right = await box(page.locator('[data-plate="sash-right"]'))
      // Physical order: the left sash stays on the left in both languages.
      expect(left.x).toBeLessThan(right.x)
      await page.close()
      return (left.x + right.x + right.width) / 2 / 1440
    }
    expect(await windowCentre('en')).toBeGreaterThan(0.6)
    expect(await windowCentre('ar')).toBeLessThan(0.4)
  })

  test('Lamp-on turns the street to night', async ({ page }) => {
    const locale = isArabicProject() ? 'ar' : 'en'
    await page.addInitScript(appearanceEventListenerInitScript)
    await page.goto(`/${locale}`)
    await waitForLampHydration(page)
    const wall = page.locator('[data-plate="house"] img')
    const look = () => wall.evaluate((el) => getComputedStyle(el).filter)
    const day = await look()
    await page.getByRole('button', { name: locale === 'ar' ? 'اللمبة' : 'Lamp' }).click()
    await expect(page.locator('html')).toHaveAttribute('data-appearance', 'night')
    await expect.poll(look).not.toBe(day)
  })

  test('scrolling goes in through the window and arrives at the welcome', async ({ page }) => {
    test.skip(test.info().project.name.includes('reduced'), 'the entry needs full motion')
    const locale = isArabicProject() ? 'ar' : 'en'
    await page.goto(`/${locale}`)
    await expect(page.locator('html')).toHaveAttribute('data-studio-stage', 'live', { timeout: 25_000 })
    const welcome = page.locator('[data-hero-welcome]')
    await welcome.evaluate((el) => {
      const rect = el.getBoundingClientRect()
      window.scrollTo(0, rect.top + window.scrollY + rect.height / 2 - window.innerHeight / 2)
    })
    await expect(page.locator('[data-scene-stage="street"]')).toHaveCSS('visibility', 'hidden')
    await expect(page.locator('[data-hero-copy]')).toHaveCSS('opacity', '0')
    await expect(welcome.getByRole('heading', { level: 2 })).toBeInViewport()
    const him = await box(page.locator('[data-scene] [data-pose="desk"]'))
    const viewport = page.viewportSize()!
    expect(him.x).toBeGreaterThan(0)
    expect(him.x + him.width).toBeLessThan(viewport.width)
    if (!isMobileProject()) expect(intersects(await box(welcome.locator('p').first()), him)).toBe(false)
  })
})

test.describe('US1: the opening without JavaScript', () => {
  test.use({ javaScriptEnabled: false })

  test('the window, the name and the actions are all there', async ({ page }) => {
    for (const locale of ['en', 'ar'] as const) {
      await page.goto(`/${locale}`)
      await expect(page.locator('main h1')).toBeVisible()
      await expect(page.locator('[data-hero-copy] a').first()).toBeVisible()
      await expect(page.locator('[data-plate="house"] img')).toBeVisible()
      await expect(page.locator('[data-scene] [data-pose="desk"] img')).toBeVisible()
      // One viewport high: the travel through the window needs JavaScript.
      const hero = await box(page.locator('[data-hero-copy]'))
      const welcome = await box(page.locator('[data-hero-welcome]'))
      expect(welcome.y).toBeLessThanOrEqual(hero.y + hero.height + 1)
    }
  })
})
