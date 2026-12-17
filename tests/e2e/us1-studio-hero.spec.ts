import { expect, test, type Locator } from '@playwright/test'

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

test.describe('US1: StudioHero viewport framing, mood & RTL parity', () => {
  test('opens on the full-bleed studio with clean above-the-fold typography', async ({ page }) => {
    const locale = isArabicProject() ? 'ar' : 'en'
    await page.goto(`/${locale}`)

    const stage = page.locator('[data-perch="hero-stage"]')
    await expect(stage).toBeVisible()

    // One painted room for every viewport: the camera crops it (no separate
    // desktop / mobile scenes any more).
    const art = page.locator('[data-studio-slot="hero"]')
    await expect(art).toBeVisible()
    await expect(art).toHaveAttribute('dir', 'ltr')
    await expect(art).toHaveAttribute('aria-hidden', 'true')
    await expect(art.locator('img.hero-plate').first()).toBeVisible()

    // Adham stands in the room, and the copy never runs over him.
    const figure = art.locator('.studio-figure')
    await expect(figure).toBeVisible()
    const figureBox = await box(figure)

    const viewport = page.viewportSize()!
    const h1 = await box(page.locator('main h1'))
    const badge = await box(page.locator('[data-studio-hero]').getByRole('status'))

    expect(h1.y).toBeGreaterThanOrEqual(0)
    expect(h1.y + h1.height).toBeLessThanOrEqual(viewport.height)
    expect(badge.y + badge.height).toBeLessThanOrEqual(viewport.height)
    expect(intersects(h1, figureBox)).toBe(false)
    expect(intersects(badge, figureBox)).toBe(false)

    const ctaLinks = page.locator('main section').first().locator('a')
    const ctaCount = await ctaLinks.count()
    expect(ctaCount).toBeGreaterThanOrEqual(2)
    const firstCta = await box(ctaLinks.first())
    expect(firstCta.y + firstCta.height).toBeLessThanOrEqual(viewport.height)
    expect(intersects(firstCta, figureBox)).toBe(false)

    if (!isMobileProject()) {
      // Desktop: the room fills the first viewport under the header — no
      // empty band before the stations.
      const hero = await box(page.locator('[data-studio-hero]'))
      expect(hero.y + hero.height).toBeGreaterThanOrEqual(viewport.height - 1)
    }
  })

  test('never mirrors hero artwork in Arabic RTL', async ({ page }) => {
    await page.goto('/ar')
    await expect(page.locator('html')).toHaveAttribute('dir', 'rtl')

    const art = page.locator('[data-studio-slot="hero"]')
    await expect(art).toBeVisible()
    await expect(art).toHaveAttribute('dir', 'ltr')

    for (const selector of ['.hero-camera', 'img.hero-plate', '.studio-figure-img']) {
      const scaleX = await art
        .locator(selector)
        .first()
        .evaluate((el) => {
          const transform = getComputedStyle(el).transform
          return transform === 'none' ? 1 : new DOMMatrix(transform).a
        })
      expect(scaleX).toBeGreaterThan(0)
    }
  })

  test('re-lights the room between Daylight and Lamp-on', async ({ page }) => {
    const locale = isArabicProject() ? 'ar' : 'en'
    await page.addInitScript(appearanceEventListenerInitScript)
    await page.goto(`/${locale}`)
    await waitForLampHydration(page)

    const art = page.locator('[data-studio-slot="hero"]')
    const night = art.locator('img.hero-plate[data-plate="night"]')
    const glow = art.locator('[data-hero-lamp]')
    await expect(glow).toBeAttached()
    const opacity = (locator: Locator) =>
      locator.evaluate((el) => Number(getComputedStyle(el).opacity))

    await expect.poll(() => opacity(night)).toBeLessThan(0.05)
    await expect.poll(() => opacity(glow)).toBeLessThan(0.3)

    const lampLabel = locale === 'ar' ? 'اللمبة' : 'Lamp'
    await page.getByRole('button', { name: lampLabel }).click()
    await expect(page.locator('html')).toHaveAttribute('data-appearance', 'night')

    // The drawing itself changes: the night plate takes over and the lamp blooms.
    await expect.poll(() => opacity(night)).toBeGreaterThan(0.95)
    await expect.poll(() => opacity(glow)).toBeGreaterThan(0.4)
  })
})

test.describe('US1: StudioHero works with JavaScript disabled', () => {
  test.use({ javaScriptEnabled: false })

  test('renders the studio and CTAs statically without JS', async ({ page }) => {
    for (const locale of ['en', 'ar'] as const) {
      await page.goto(`/${locale}`)
      await expect(page.locator('main h1')).toBeVisible()
      await expect(page.locator('[data-perch="hero-stage"]')).toBeVisible()
      const art = page.locator('[data-studio-slot="hero"]')
      await expect(art.locator('img.hero-plate[data-plate="morning"]')).toBeVisible()
      await expect(art.locator('.studio-figure-img')).toBeVisible()
    }
  })
})
