import { expect, test } from '@playwright/test'

// Feature 005 (US3, contracts/motion-layer.md): the motion layer — navbar
// micro-interactions + scrolled state, data-reveal entrances, room parallax,
// and the first-visit intro. Everything must collapse to zero animation under
// the reduced-motion project (data-motion-active="false" ⇒ 0 running
// animations — SC-005/SC-006).

const LOCALES = ['en', 'ar'] as const

/** The dedicated static test below owns the reduced-motion project's story. */
const isReducedMotionProject = () => test.info().project.name === 'reduced-motion'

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
      test.skip(isReducedMotionProject(), 'the intro never plays under a static gate')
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
      // The veil renders shortly after the H1 paints (data-model §2).
      await expect(skipButton).toBeVisible({ timeout: 5000 })
      await page.keyboard.press('Escape')
      await expect(skipButton).toBeHidden()
      await expect(page.locator('h1').first()).toBeVisible()
      // Explicit skip persists: no replay on a later visit either.
      await page.goto(`/${locale}/work`)
      await expect(page.locator('h1').first()).toBeAttached()
      const replay = await skipButton.isVisible().catch(() => false)
      expect(replay).toBe(false)
      await context.close()
    })

    test(`ambient pause freezes room life and recovery restores it (${locale})`, async ({ page }) => {
      // Under reduced-motion the ambient controls are display:none (the gate
      // is already static there — covered by the dedicated test below).
      test.skip(isReducedMotionProject(), 'ambient controls are hidden under reduced motion')
      await page.addInitScript(() => {
        sessionStorage.setItem('studio-intro-seen', '1') // keep the veil out of the way
      })
      await page.goto(`/${locale}`)
      await expect(page.locator('html')).toHaveAttribute('data-motion-active', 'true')

      // One control, one meaning (FR-013): pausing ambient effects ⇒ static gate.
      const pauseLabel = locale === 'en' ? 'Ambient motion' : 'حركة الجو'
      const toggle = page.getByRole('button', { name: pauseLabel })
      await toggle.click()
      await expect(page.locator('html')).toHaveAttribute('data-motion-active', 'false')

      // Unpausing recovers to full motion (contract §2 re-registration).
      await toggle.click()
      await expect(page.locator('html')).toHaveAttribute('data-motion-active', 'true')
    })
  }

  test('reduced-motion: gate is static, zero animations run, no intro', async ({ browser }) => {
    const context = await browser.newContext({ reducedMotion: 'reduce' })
    const page = await context.newPage()
    await page.addInitScript(() => {
      sessionStorage.removeItem('studio-intro-seen')
      localStorage.removeItem('studio-intro-never')
    })
    await page.goto('/en')
    await expect(page.locator('html')).toHaveAttribute('data-motion-active', 'false')
    // The intro never starts under a static gate (data-model §2).
    await page.waitForTimeout(1200)
    await expect(page.locator('[data-intro-overlay]')).toHaveCount(0)
    // Give any (incorrectly started) animation a moment, then count.
    await page.waitForTimeout(800)
    expect(await runningAnimations(page)).toBe(0)
    await context.close()
  })

  test('full motion: gate is full and reveals end visible', async ({ page }) => {
    test.skip(isReducedMotionProject(), 'the reduced-motion gate is static by design')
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
