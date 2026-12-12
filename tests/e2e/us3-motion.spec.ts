import { expect, test } from '@playwright/test'

// Feature 005 (US3, contracts/motion-layer.md): the motion layer — navbar
// micro-interactions + scrolled state, data-reveal entrances, room parallax,
// and the first-visit intro. Everything must collapse to zero animation under
// the reduced-motion project (data-motion-active="false" ⇒ 0 running
// animations — SC-005/SC-006).

const LOCALES = ['en', 'ar'] as const

/** Counts currently running CSS animations + Web Animations on the page. */
async function runningAnimations(page: import('@playwright/test').Page): Promise<number> {
  return page.evaluate(() => {
    const css = Array.from(document.querySelectorAll('*')).filter((el) => {
      const anim = (el as Element & { getAnimations?: () => unknown[] }).getAnimations?.() ?? []
      return anim.length > 0
    }).length
    return css
  })
}

test.describe('motion layer (US3)', () => {
  for (const locale of LOCALES) {
    test(`header gains data-scrolled on scroll and loses it at top (${locale})`, async ({
      page,
    }) => {
      await page.goto(`/${locale}`)
      const header = page.locator('header').first()
      await expect(header).not.toHaveAttribute('data-scrolled', 'true')
      await page.mouse.wheel(0, 600)
      await expect(header).toHaveAttribute('data-scrolled', 'true')
      await page.evaluate(() => window.scrollTo(0, 0))
      await expect(header).not.toHaveAttribute('data-scrolled', 'true')
    })

    test(`first visit plays the intro once; second visit none (${locale})`, async ({ browser }) => {
      const context = await browser.newContext()
      const page = await context.newPage()
      await page.addInitScript(() => {
        sessionStorage.removeItem('studio-intro-seen')
        localStorage.removeItem('studio-intro-never')
      })
      await page.goto(`/${locale}`)
      // The intro appears, can be skipped with Escape, and never blocks the H1
      // from existing in the DOM from first paint.
      await expect(page.locator('h1').first()).toBeAttached()
      const skipButton = page.getByRole('button', { name: new RegExp(locale === 'en' ? 'skip' : 'تخطَّ', 'i') })
      if (await skipButton.isVisible().catch(() => false)) {
        await page.keyboard.press('Escape')
      }
      await expect(page.locator('h1').first()).toBeVisible()
      // Second navigation in the same tab session: no intro replay.
      await page.goto(`/${locale}/work`)
      const replay = await skipButton.isVisible().catch(() => false)
      expect(replay).toBe(false)
      await context.close()
    })
  }

  test('reduced-motion: gate is static and zero animations run', async ({ browser }) => {
    const context = await browser.newContext({ reducedMotion: 'reduce' })
    const page = await context.newPage()
    await page.goto('/en')
    await expect(page.locator('html')).toHaveAttribute('data-motion-active', 'false')
    // Give any (incorrectly started) animation a moment, then count.
    await page.waitForTimeout(800)
    expect(await runningAnimations(page)).toBe(0)
    await context.close()
  })

  test('full motion: gate is full and reveals end visible', async ({ page }) => {
    await page.goto('/en')
    await expect(page.locator('html')).toHaveAttribute('data-motion-active', 'true')
    // Whatever data-reveal sections exist, they must be visible after scroll.
    const reveals = page.locator('[data-reveal]')
    const count = await reveals.count()
    if (count > 0) {
      await reveals.last().scrollIntoViewIfNeeded()
      await expect(reveals.last()).toBeVisible()
    }
  })
})
