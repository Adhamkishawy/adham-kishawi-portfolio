import { expect, test } from '@playwright/test'

import { formatViolations, scanSeriousViolations } from './helpers/axe'

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    try {
      sessionStorage.setItem('studio-intro-seen', '1')
    } catch {}
  })
})

test.describe('US4 (006): Mood & season rig reactions + WCAG a11y with mascot mounted', () => {
  test('updates sunglasses worn -> clipped + season hook on Day -> Night switch with 0 axe violations', async ({
    page,
  }) => {
    test.skip(
      test.info().project.name === 'mobile-360',
      'desktop and reduced-motion projects cover active canvas + static portrait mood transitions',
    )

    const locale = test.info().project.name === 'ar-desktop' ? 'ar' : 'en'
    await page.goto(`/${locale}`, { waitUntil: 'load' })

    const stage = page.locator('#mascot-stage')
    await expect(stage).toBeAttached({ timeout: 10_000 })
    await expect(stage).toHaveAttribute('data-mascot-mood', 'day')
    await expect(stage).toHaveAttribute('data-mascot-sunglasses', 'worn')

    const docSeason = await page.evaluate(() => document.documentElement.dataset.season ?? 'default')
    await expect(stage).toHaveAttribute('data-mascot-season', docSeason)

    const dayViolations = await scanSeriousViolations(page, { exclude: [] })
    expect(formatViolations(dayViolations)).toEqual([])

    // Switch to Night via header pull-cord LampSwitch
    await page.locator('button.lamp-switch').click()
    await expect(stage).toHaveAttribute('data-mascot-mood', 'night')
    await expect(stage).toHaveAttribute('data-mascot-sunglasses', 'clipped')

    if (test.info().project.name !== 'reduced-motion') {
      await expect
        .poll(() => page.evaluate(() => sessionStorage.getItem('mascot:yawned')))
        .toBe('1')
    }

    const nightViolations = await scanSeriousViolations(page, { exclude: [] })
    expect(formatViolations(nightViolations)).toEqual([])
  })
})
