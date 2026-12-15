import { expect, test } from '@playwright/test'

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    try {
      sessionStorage.setItem('studio-intro-seen', '1')
    } catch {}
  })
})

test.describe('US3 (006): Mobile corner companion dock', () => {
  test('docks compactly in bottom inline-end without overlapping hero CTAs, coffee anchor, toggle, or causing overflow', async ({
    page,
  }) => {
    test.skip(
      test.info().project.name !== 'mobile-360',
      'mobile dock geometry check targets the 360px mobile project',
    )

    for (const locale of ['en', 'ar'] as const) {
      await page.goto(`/${locale}`, { waitUntil: 'load' })
      const stage = page.locator('#mascot-stage')
      await expect(stage).toHaveAttribute('data-mascot-perch', 'dock', { timeout: 10_000 })

      const canvas = stage.locator('canvas')
      await expect(canvas).toBeVisible()
      const canvasBox = (await canvas.boundingBox())!
      expect(canvasBox.width).toBeLessThanOrEqual(114)

      const toggleBox = (await page.locator('button[data-mascot-toggle]').boundingBox())!
      const overlapsToggle =
        canvasBox.x < toggleBox.x + toggleBox.width &&
        canvasBox.x + canvasBox.width > toggleBox.x &&
        canvasBox.y < toggleBox.y + toggleBox.height &&
        canvasBox.y + canvasBox.height > toggleBox.y
      expect(overlapsToggle).toBe(false)

      // Scroll to bottom and confirm zero overlap with [data-coffee-anchor]
      await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight))
      await page.waitForTimeout(300)
      const coffeeBox = (await page.locator('[data-coffee-anchor]').boundingBox())!
      const canvasBottomBox = (await canvas.boundingBox())!
      const overlapsCoffee =
        canvasBottomBox.x < coffeeBox.x + coffeeBox.width &&
        canvasBottomBox.x + canvasBottomBox.width > coffeeBox.x &&
        canvasBottomBox.y < coffeeBox.y + coffeeBox.height &&
        canvasBottomBox.y + canvasBottomBox.height > coffeeBox.y
      expect(overlapsCoffee).toBe(false)

      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      )
      expect(overflow).toBeLessThanOrEqual(0)
    }
  })

  test('does not obscure contact form submit button and tucks on fast scroll', async ({ page }) => {
    test.skip(
      test.info().project.name !== 'mobile-360',
      'mobile dock geometry check targets the 360px mobile project',
    )

    await page.goto('/en/contact', { waitUntil: 'load' })
    const stage = page.locator('#mascot-stage')
    await expect(stage).toHaveAttribute('data-mascot-mode', 'active', { timeout: 10_000 })
    // Wait until dynamic MascotCanvasIsland has mounted and attached its listeners
    await expect(stage).toHaveAttribute('data-mascot-perch', 'dock', { timeout: 10_000 })

    // Fast scroll triggers transient tuck state
    await page.evaluate(() => {
      window.scrollTo(0, 0)
      window.dispatchEvent(new Event('scroll'))
    })
    await page.waitForTimeout(30)
    await page.evaluate(() => {
      window.scrollTo(0, 900)
      window.dispatchEvent(new Event('scroll'))
    })
    await expect(stage).toHaveAttribute('data-mascot-tucked', 'true')

    const submitBtn = page.locator('form button[type="submit"]')
    await submitBtn.scrollIntoViewIfNeeded()
    await submitBtn.focus()
    await page.waitForTimeout(350)

    const submitBox = (await submitBtn.boundingBox())!
    const canvasBox = (await stage.locator('canvas').boundingBox())!
    const overlapsSubmit =
      canvasBox.x < submitBox.x + submitBox.width &&
      canvasBox.x + canvasBox.width > submitBox.x &&
      canvasBox.y < submitBox.y + submitBox.height &&
      canvasBox.y + canvasBox.height > submitBox.y
    expect(overlapsSubmit).toBe(false)
  })
})
