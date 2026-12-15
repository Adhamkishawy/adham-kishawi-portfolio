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
  test('renders dedicated desktop or portrait mobile scene with clean above-the-fold typography', async ({
    page,
  }) => {
    const locale = isArabicProject() ? 'ar' : 'en'
    await page.goto(`/${locale}`)

    const stage = page.locator('[data-perch="hero-stage"]')
    await expect(stage).toBeVisible()

    const desktopSlot = page.locator('[data-studio-slot="hero-desktop"]')
    const mobileSlot = page.locator('[data-studio-slot="hero-mobile"]')

    if (isMobileProject()) {
      await expect(mobileSlot).toBeVisible()
      await expect(desktopSlot).toBeHidden()
    } else {
      await expect(desktopSlot).toBeVisible()
      await expect(mobileSlot).toBeHidden()
    }

    const activeArtwork = isMobileProject() ? mobileSlot : desktopSlot
    await expect(activeArtwork).toHaveAttribute('dir', 'ltr')
    await expect(activeArtwork).toHaveAttribute('aria-hidden', 'true')
    await expect(activeArtwork.locator('img').first()).toBeVisible()

    // Above-the-fold framing: H1, availability badge, and primary CTAs sit cleanly
    // in the initial viewport without colliding with the studio illustration.
    const viewport = page.viewportSize()!
    const h1 = await box(page.locator('main h1'))
    const badge = await box(page.locator('main:visible').getByRole('status'))
    const artBox = await box(activeArtwork)

    expect(h1.y).toBeGreaterThanOrEqual(0)
    expect(h1.y + h1.height).toBeLessThanOrEqual(viewport.height)
    expect(badge.y + badge.height).toBeLessThanOrEqual(viewport.height)
    expect(intersects(h1, artBox)).toBe(false)
    expect(intersects(badge, artBox)).toBe(false)

    // Primary CTAs stay inside initial fold cleanly and never overlap artwork.
    const ctaLinks = page.locator('main section').first().locator('a')
    const ctaCount = await ctaLinks.count()
    expect(ctaCount).toBeGreaterThanOrEqual(2)
    const firstCta = await box(ctaLinks.first())
    expect(firstCta.y + firstCta.height).toBeLessThanOrEqual(viewport.height)
    expect(intersects(firstCta, artBox)).toBe(false)
  })

  test('never mirrors hero artwork in Arabic RTL', async ({ page }) => {
    await page.goto('/ar')
    await expect(page.locator('html')).toHaveAttribute('dir', 'rtl')

    const slot = isMobileProject()
      ? page.locator('[data-studio-slot="hero-mobile"]')
      : page.locator('[data-studio-slot="hero-desktop"]')
    await expect(slot).toBeVisible()
    await expect(slot).toHaveAttribute('dir', 'ltr')

    const scaleX = await slot
      .locator('img')
      .first()
      .evaluate((el) => {
        const transform = getComputedStyle(el).transform
        return transform === 'none' ? 1 : new DOMMatrix(transform).a
      })
    expect(scaleX).toBe(1)
  })

  test('shifts studio lamp glow layer cleanly between Daylight and Lamp-on', async ({ page }) => {
    const locale = isArabicProject() ? 'ar' : 'en'
    await page.addInitScript(appearanceEventListenerInitScript)
    await page.goto(`/${locale}`)
    await waitForLampHydration(page)

    const slot = isMobileProject()
      ? page.locator('[data-studio-slot="hero-mobile"]')
      : page.locator('[data-studio-slot="hero-desktop"]')
    const glow = slot.locator('.studio-lamp-glow').first()
    await expect(glow).toBeAttached()

    const dayOpacity = Number(await glow.evaluate((el) => getComputedStyle(el).opacity))
    expect(dayOpacity).toBeLessThan(0.3)

    const lampLabel = locale === 'ar' ? 'اللمبة' : 'Lamp'
    await page.getByRole('button', { name: lampLabel }).click()
    await expect(page.locator('html')).toHaveAttribute('data-appearance', 'night')

    await expect
      .poll(async () => Number(await glow.evaluate((el) => getComputedStyle(el).opacity)))
      .toBeGreaterThan(0.4)
  })
})

test.describe('US1: StudioHero works with JavaScript disabled', () => {
  test.use({ javaScriptEnabled: false })

  test('renders seasonal studio illustration and CTAs statically without JS', async ({ page }) => {
    for (const locale of ['en', 'ar'] as const) {
      await page.goto(`/${locale}`)
      await expect(page.locator('main h1')).toBeVisible()
      await expect(page.locator('[data-perch="hero-stage"]')).toBeVisible()
      const slot = isMobileProject()
        ? page.locator('[data-studio-slot="hero-mobile"]')
        : page.locator('[data-studio-slot="hero-desktop"]')
      await expect(slot.locator('img').first()).toBeVisible()
    }
  })
})
