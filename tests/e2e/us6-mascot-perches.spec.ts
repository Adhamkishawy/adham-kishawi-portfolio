import { expect, test } from '@playwright/test'

const isDesktop = () =>
  test.info().project.name === 'en-desktop' || test.info().project.name === 'ar-desktop'

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    try {
      sessionStorage.setItem('studio-intro-seen', '1')
    } catch {}
  })
})

test.describe('US1 (006): Mascot desktop DOM perches & frame budget', () => {
  test('mounts post-idle as aria-hidden, tracks perches on scroll, meets < 4ms budget, and clears keyboard focus', async ({
    page,
  }) => {
    test.skip(!isDesktop(), 'desktop perch tracking runs on desktop viewports only')

    const locale = test.info().project.name === 'ar-desktop' ? 'ar' : 'en'
    await page.setViewportSize({ width: 1440, height: 900 })
    await page.goto(`/${locale}`, { waitUntil: 'load' })

    const stage = page.locator('#mascot-stage')
    await expect(stage).toBeAttached({ timeout: 10_000 })
    await expect(stage).toHaveAttribute('aria-hidden', 'true')
    await expect(stage).toHaveAttribute('data-mascot-mode', 'active', { timeout: 10_000 })
    await expect(stage).toHaveCSS('pointer-events', 'none')

    // Zero focusable elements inside aria-hidden mascot stage
    expect(await stage.locator('a, button, input, select, textarea, [tabindex]').count()).toBe(0)

    const canvas = stage.locator('canvas')
    await expect(canvas).toBeVisible()

    // Wait briefly for rolling ticker telemetry & confirm < 4ms frame budget
    await expect
      .poll(async () => Number(await stage.getAttribute('data-mascot-frame-ms')))
      .toBeLessThan(4)

    const topPerch = await stage.getAttribute('data-mascot-perch')
    expect(topPerch).toBeTruthy()

    // Scroll to footer and verify perch recalculation
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight))
    await expect
      .poll(async () => stage.getAttribute('data-mascot-perch'))
      .not.toBe(topPerch)

    // Keyboard focus must never be obscured by the mascot canvas anchor
    await page.evaluate(() => window.scrollTo(0, 0))
    const contactLink = page.locator('footer a').first()
    await contactLink.scrollIntoViewIfNeeded()
    await contactLink.focus()
    await page.waitForTimeout(250)

    const overlap = await page.evaluate(() => {
      const active = document.activeElement?.getBoundingClientRect()
      const anchor = document.querySelector('.mascot-canvas-anchor')?.getBoundingClientRect()
      if (!active || !anchor) return false
      return (
        anchor.left < active.right &&
        anchor.right > active.left &&
        anchor.top < active.bottom &&
        anchor.bottom > active.top
      )
    })
    expect(overlap).toBe(false)

    // 0px horizontal overflow
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    )
    expect(overflow).toBeLessThanOrEqual(0)
  })
})
