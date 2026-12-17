import { expect, test } from '@playwright/test'

// Feature 006: the mascot runtime. The site must be complete without it; the
// control is always reachable; reduced motion gets a still portrait; mobile is off.

const projectName = () => test.info().project.name
const isDesktop = () => ['en-desktop', 'ar-desktop'].includes(projectName())

test.beforeEach(async ({ page }) => {
  // CI boxes can report 1-2 cores, which (correctly) selects the still portrait.
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'hardwareConcurrency', { get: () => 8 })
  })
})

test.describe('mascot runtime', () => {
  test('desktop: the rest control appears after idle and the canvas is hidden from AT', async ({
    page,
  }) => {
    test.skip(!isDesktop(), 'desktop projects only')
    await page.goto('/en')
    const control = page.locator('[data-mascot-control]')
    await expect(control).toBeVisible({ timeout: 15_000 })
    await expect(control).toHaveAttribute('data-mascot-control', 'rest')
    const canvas = page.locator('canvas[data-mascot-canvas="live"]')
    await expect(canvas).toHaveAttribute('aria-hidden', 'true')
    await expect(canvas).toHaveCSS('pointer-events', 'none')
  })

  test('desktop: resting persists across reload and the control becomes "call"', async ({
    page,
  }) => {
    test.skip(!isDesktop(), 'desktop projects only')
    await page.goto('/en')
    const control = page.locator('[data-mascot-control]')
    await expect(control).toBeVisible({ timeout: 15_000 })
    await control.click()
    await expect(control).toHaveAttribute('data-mascot-control', 'call')
    await page.reload()
    await expect(page.locator('[data-mascot-control]')).toHaveAttribute(
      'data-mascot-control',
      'call',
      { timeout: 15_000 },
    )
    await expect(page.locator('canvas[data-mascot-canvas]')).toHaveCount(0)
    await page.locator('[data-mascot-control]').click()
    await expect(page.locator('[data-mascot-control]')).toHaveAttribute(
      'data-mascot-control',
      'rest',
    )
  })

  test('the control has a bilingual accessible name', async ({ page }) => {
    test.skip(!isDesktop(), 'desktop projects only')
    const ar = projectName() === 'ar-desktop'
    await page.goto(ar ? '/ar' : '/en')
    const control = page.locator('[data-mascot-control]')
    await expect(control).toBeVisible({ timeout: 15_000 })
    await expect(control).toHaveText(ar ? 'خلّي أدهم يرتاح' : 'Send Adham to rest')
  })

  test('reduced motion: a still portrait, no live canvas', async ({ page }) => {
    test.skip(projectName() !== 'reduced-motion', 'reduced-motion project only')
    await page.goto('/en')
    await expect(page.locator('canvas[data-mascot-canvas="portrait"]')).toBeAttached({
      timeout: 15_000,
    })
    await expect(page.locator('canvas[data-mascot-canvas="live"]')).toHaveCount(0)
  })

  test('mobile: the mascot is off by default', async ({ page }) => {
    test.skip(projectName() !== 'mobile-360', 'mobile project only')
    await page.goto('/en')
    await page.waitForLoadState('load')
    await page.waitForTimeout(4_000)
    await expect(page.locator('[data-mascot-control]')).toHaveCount(0)
    await expect(page.locator('canvas[data-mascot-canvas]')).toHaveCount(0)
  })
})
