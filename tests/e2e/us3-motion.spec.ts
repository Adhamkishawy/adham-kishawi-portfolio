import { expect, test } from '@playwright/test'

// Feature 005 (US3, contracts/motion-layer.md): the motion layer — navbar
// micro-interactions + scrolled state, data-reveal entrances, room parallax,
// and the Home hero's CSS entrance (the first-visit intro veil was folded
// into it on 2026-12-16). Everything must collapse to zero animation under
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

    test(`hero H1 keeps one unsplit accessible name over its word reveal (${locale})`, async ({
      page,
    }) => {
      await page.goto(`/${locale}`)
      const h1 = page.locator('main h1').first()
      // The full headline lives once, unsplit, in a visually hidden copy …
      const fullText = (await h1.locator('.sr-only').textContent())?.trim() ?? ''
      expect(fullText.length).toBeGreaterThan(0)
      await expect(h1).toHaveAccessibleName(fullText)
      await expect(page.getByRole('heading', { level: 1, name: fullText, exact: true })).toHaveCount(1)
      // … while the animated per-word copy is hidden from assistive tech and
      // reads back as the same words (never split links or controls).
      const split = h1.locator('[data-split-words]')
      await expect(split).toHaveAttribute('aria-hidden', 'true')
      const words = await split.locator('.split-word').allTextContents()
      expect(words.join(' ')).toBe(fullText.split(/\s+/).join(' '))
      await expect(h1.locator('a, button')).toHaveCount(0)
      // The entrance is short (≤ 1.6 s): soon after load every word is settled.
      await expect
        .poll(
          () =>
            split.locator('.split-word').evaluateAll((els) =>
              els.every((el) => {
                const cs = getComputedStyle(el)
                return cs.opacity === '1' && (cs.translate === 'none' || cs.translate === '0px')
              }),
            ),
          { timeout: 4000 },
        )
        .toBe(true)
    })

    test(`section headings keep one accessible name too (${locale})`, async ({ page }) => {
      await page.goto(`/${locale}`)
      const headings = page.locator('main h2:has([data-split-words])')
      const count = await headings.count()
      expect(count).toBeGreaterThan(0)
      for (let i = 0; i < count; i++) {
        const heading = headings.nth(i)
        const name = (await heading.locator('.sr-only').first().textContent())?.trim() ?? ''
        expect(name.length).toBeGreaterThan(0)
        await expect(heading).toHaveAccessibleName(name)
        await expect(heading.locator('[data-split-words]')).toHaveAttribute('aria-hidden', 'true')
      }
    })

    test(`ambient pause stops decoration only, story motion keeps running (${locale})`, async ({ page }) => {
      // Under reduced-motion the ambient controls are display:none (the gate
      // is already static there — covered by the dedicated test below).
      test.skip(isReducedMotionProject(), 'ambient controls are hidden under reduced motion')
      await page.goto(`/${locale}`)
      await expect(page.locator('html')).toHaveAttribute('data-motion-active', 'true')

      // 2026-12-17: the ambient toggle pauses DECORATION only (resolveStoryGate):
      // the story motion (reveals, transitions) keeps running while paused.
      const pauseLabel = locale === 'en' ? 'Ambient motion' : 'حركة الجو'
      const toggle = page.getByRole('button', { name: pauseLabel })
      await toggle.click()
      await expect(page.locator('html')).toHaveAttribute('data-ambient-paused', 'true')
      await page.waitForTimeout(500)
      await expect(page.locator('html')).toHaveAttribute('data-motion-active', 'true')

      await toggle.click()
      await expect(page.locator('html')).toHaveAttribute('data-ambient-paused', 'false')
      await expect(page.locator('html')).toHaveAttribute('data-motion-active', 'true')
    })
  }

  test('reduced-motion: gate is static, zero animations run', async ({ browser }) => {
    const context = await browser.newContext({ reducedMotion: 'reduce' })
    const page = await context.newPage()
    await page.goto('/en')
    await expect(page.locator('html')).toHaveAttribute('data-motion-active', 'false')
    // Give any (incorrectly started) animation a moment, then count.
    await page.waitForTimeout(2000)
    expect(await runningAnimations(page)).toBe(0)
    await context.close()
  })

  test('reduced-motion: the hero renders its final state immediately', async ({ browser }) => {
    const context = await browser.newContext({ reducedMotion: 'reduce' })
    const page = await context.newPage()
    await page.goto('/en', { waitUntil: 'domcontentloaded' })
    // Checked straight away — no waiting for an entrance to finish.
    const state = await page.evaluate(() => {
      const hero = document.querySelector('#studio-hero-heading')?.closest('section')
      if (!hero) return null
      const animated = Array.from(
        hero.querySelectorAll('.split-word, .hero-enter, .hero-role-underline'),
      )
      return {
        count: animated.length,
        // Nothing in the hero runs — copy, plates, lamp, camera push or loops.
        running: hero.getAnimations({ subtree: true }).length,
        morning: getComputedStyle(hero.querySelector('img.hero-plate[data-plate="morning"]')!)
          .opacity,
        allOpaque: animated.every((el) => getComputedStyle(el).opacity === '1'),
        noOffset: animated.every((el) => {
          const t = getComputedStyle(el).translate
          return t === 'none' || t === '0px'
        }),
        underlineClip: getComputedStyle(hero.querySelector('.hero-role-underline')!).clipPath,
      }
    })
    expect(state).not.toBeNull()
    expect(state!.count).toBeGreaterThan(4)
    expect(state!.running).toBe(0)
    expect(state!.allOpaque).toBe(true)
    expect(state!.noOffset).toBe(true)
    expect(state!.underlineClip).toBe('none')
    expect(state!.morning).toBe('1')
    // CTAs are on screen and clickable from the first frame.
    await expect(page.locator('main section').first().locator('a').first()).toBeVisible()
    await context.close()
  })

  test('hero ambient loops run on screen, pause off-screen, never run in reduced motion', async ({
    browser,
  }) => {
    const full = await browser.newContext({ reducedMotion: 'no-preference' })
    const page = await full.newPage()
    await page.goto('/en')
    const scene = page.locator('[data-hero-art]')
    await expect(scene).toHaveAttribute('data-loops', 'run')
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight))
    await expect(scene).toHaveAttribute('data-loops', 'rest')
    await full.close()

    const reduced = await browser.newContext({ reducedMotion: 'reduce' })
    const still = await reduced.newPage()
    await still.goto('/en')
    await expect(still.locator('[data-hero-art]')).toHaveAttribute('data-loops', 'still')
    await reduced.close()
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
