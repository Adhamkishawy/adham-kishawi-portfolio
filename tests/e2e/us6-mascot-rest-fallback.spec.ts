import { expect, test } from '@playwright/test'

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    try {
      sessionStorage.setItem('studio-intro-seen', '1')
    } catch {}
  })
})

test.describe('US2 (006): Visitor Rest/Call control & calm static fallbacks', () => {
  test('Rest/Call toggle meets 44px target, operates by keyboard, and persists across reloads and locale switch', async ({
    page,
  }) => {
    const startLocale = test.info().project.name === 'ar-desktop' ? 'ar' : 'en'
    const otherLocale = startLocale === 'en' ? 'ar' : 'en'
    await page.goto(`/${startLocale}`, { waitUntil: 'load' })

    const toggle = page.locator('button[data-mascot-toggle]')
    await expect(toggle).toBeVisible({ timeout: 10_000 })
    await expect(toggle).toHaveAttribute('aria-pressed', 'false')

    const box = await toggle.boundingBox()
    expect(box).not.toBeNull()
    expect(box!.width).toBeGreaterThanOrEqual(44)
    expect(box!.height).toBeGreaterThanOrEqual(44)

    await toggle.focus()
    await page.keyboard.press('Enter')

    await expect(toggle).toHaveAttribute('aria-pressed', 'true')
    await expect(page.locator('#mascot-stage')).toHaveAttribute('data-mascot-mode', 'resting')

    // Survives reload & locale switch
    await page.reload({ waitUntil: 'load' })
    await expect(page.locator('button[data-mascot-toggle]')).toHaveAttribute('aria-pressed', 'true', {
      timeout: 10_000,
    })

    await page.goto(`/${otherLocale}`, { waitUntil: 'load' })
    await expect(page.locator('button[data-mascot-toggle]')).toHaveAttribute('aria-pressed', 'true', {
      timeout: 10_000,
    })

    // Call back
    await page.locator('button[data-mascot-toggle]').click()
    await expect(page.locator('button[data-mascot-toggle]')).toHaveAttribute('aria-pressed', 'false')
  })

  test('reduced-motion shows static portrait with 0 animation frames; print hides mascot', async ({
    page,
  }) => {
    await page.goto('/en', { waitUntil: 'load' })
    const stage = page.locator('#mascot-stage')
    await expect(stage).toBeAttached({ timeout: 10_000 })

    if (test.info().project.name === 'reduced-motion') {
      await expect(stage).toHaveAttribute('data-mascot-mode', 'static')
      await expect(stage).toHaveAttribute('data-mascot-frame-ms', '0')
      await expect(stage.locator('canvas')).toHaveCount(0)
      await expect(stage.locator('svg')).toBeVisible()
    } else if (test.info().project.name === 'en-desktop') {
      // Pausing site ambient control freezes mascot into calm static portrait
      const ambientBtn = page.locator('header button[aria-pressed]:not(.lamp-switch)').first()
      if ((await ambientBtn.count()) > 0 && (await ambientBtn.isVisible())) {
        await ambientBtn.click()
        await expect(stage).toHaveAttribute('data-mascot-mode', 'static')
      }
    }

    await page.emulateMedia({ media: 'print' })
    await expect(stage).toBeHidden()
    await expect(page.locator('button[data-mascot-toggle]')).toBeHidden()
  })

  test.describe('with JavaScript disabled', () => {
    test.use({ javaScriptEnabled: false })

    test('omits mascot UI cleanly when JS is off', async ({ page }) => {
      await page.goto('/en')
      await expect(page.locator('#mascot-stage')).toHaveCount(0)
      await expect(page.locator('button[data-mascot-toggle]')).toHaveCount(0)
    })
  })
})
