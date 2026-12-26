import { expect, test } from '@playwright/test'

import { appearanceEventListenerInitScript, waitForLampHydration } from './helpers/appearance'

/**
 * T035 (US4): the visitor ambient-motion pause control. Runs in all four
 * public projects — the interactive expectations skip under reduced-motion,
 * where the dedicated test asserts the control (and canvas) never appear.
 */

const isReducedMotionProject = () => test.info().project.name === 'reduced-motion'
const isArabicProject = () => test.info().project.name === 'ar-desktop'

const ambientLabel = () => (isArabicProject() ? 'حركة الجو' : 'Ambient motion')
const lampLabel = () => (isArabicProject() ? 'اللمبة' : 'Lamp')

test.describe('placement, hit target & constant accessible name', () => {
  test('sits next to the lamp switch with a 44×44 px target and an unmirrored icon', async ({
    page,
  }) => {
    test.skip(
      isReducedMotionProject(),
      'hidden under reduced motion; asserted by the dedicated test below',
    )

    await page.addInitScript(appearanceEventListenerInitScript)
    await page.goto(isArabicProject() ? '/ar' : '/en')
    await waitForLampHydration(page)

    const toggle = page.getByRole('button', { name: ambientLabel() })
    await expect(toggle).toBeVisible()
    await expect(toggle).toHaveAttribute('aria-pressed', 'false')

    // WCAG 2.5.8 / contract §2: at least a 44×44 px hit area.
    const box = await toggle.boundingBox()
    expect(box).not.toBeNull()
    // Half a pixel of tolerance: layout rounds 44 px to 43.999…
    expect(box!.height).toBeGreaterThanOrEqual(43.5)
    expect(box!.width).toBeGreaterThanOrEqual(43.5)

    // Floating nav (d4cf974, 2026-12-16): ONE unified control cluster in the
    // pill bar — lamp switch, language switch and this toggle side by side —
    // replacing round 2's lamp hanging under the bar.
    const controls = page.locator('header div:has(> .ambient-toggle)')
    await expect(controls.locator('a[hreflang]')).toBeVisible()

    const lamp = controls.getByRole('button', { name: lampLabel() })
    await expect(lamp).toBeVisible()
    const lampBox = await lamp.boundingBox()
    // Same row: the lamp's and the toggle's vertical centres line up (a lamp
    // wrapped onto another line, or hanging below, would be ≥ 44 px off).
    const lampCentre = lampBox!.y + lampBox!.height / 2
    const toggleCentre = box!.y + box!.height / 2
    expect(Math.abs(lampCentre - toggleCentre)).toBeLessThanOrEqual(4)

    // The decorative motes never mirror in RTL (constitution III).
    const icon = toggle.locator('span[dir="ltr"] > svg')
    await expect(icon).toBeVisible()
    const scaleX = await icon.evaluate((el) => {
      const transform = getComputedStyle(el).transform
      return transform === 'none' ? 1 : new DOMMatrix(transform).a
    })
    expect(scaleX).toBe(1)
  })
})

test.describe('pausing ambient motion', () => {
  test('click, Enter and Space flip aria-pressed and persist across reload', async ({ page }) => {
    test.skip(isReducedMotionProject(), 'no toggle under reduced motion')

    await page.addInitScript(appearanceEventListenerInitScript)
    await page.goto('/en')
    await waitForLampHydration(page)

    const toggle = page.getByRole('button', { name: 'Ambient motion' })
    await expect(toggle).toHaveAttribute('aria-pressed', 'false')
    await expect(page.locator('html')).not.toHaveAttribute('data-ambient-paused', 'true')

    // Mouse: pause.
    await toggle.click()
    await expect(toggle).toHaveAttribute('aria-pressed', 'true')
    await expect(page.locator('html')).toHaveAttribute('data-ambient-paused', 'true')
    expect(await page.evaluate(() => localStorage.getItem('ambient-effects'))).toBe('paused')

    // Constant accessible name: the same role+name query still resolves
    // (WCAG 2.5.3 Label in Name — only aria-pressed changed).
    await expect(page.getByRole('button', { name: 'Ambient motion' })).toBeVisible()

    // Keyboard: Enter resumes, Space pauses again.
    await toggle.focus()
    await page.keyboard.press('Enter')
    await expect(toggle).toHaveAttribute('aria-pressed', 'false')
    await expect(page.locator('html')).toHaveAttribute('data-ambient-paused', 'false')
    expect(await page.evaluate(() => localStorage.getItem('ambient-effects'))).toBe('active')

    await page.keyboard.press('Space')
    await expect(toggle).toHaveAttribute('aria-pressed', 'true')

    // VisitorPreferences.ambient-effects survives a reload: stored choice,
    // reflected attribute, and the pressed state right after hydration.
    await page.reload()
    const toggleAfter = page.getByRole('button', { name: 'Ambient motion' })
    await expect(toggleAfter).toHaveAttribute('aria-pressed', 'true')
    await expect(page.locator('html')).toHaveAttribute('data-ambient-paused', 'true')
    expect(await page.evaluate(() => localStorage.getItem('ambient-effects'))).toBe('paused')
  })

  test('the idle-deferred canvas follows the dashboard season/density and the pause control', async ({
    page,
  }) => {
    test.skip(isReducedMotionProject(), 'no canvas under reduced motion')

    await page.goto('/en')

    // Mounted after the idle window (requestIdleCallback, 3 s cap).
    const canvas = page.locator('[data-ambient-canvas]')
    await expect(canvas).toBeAttached({ timeout: 20_000 })
    await expect(canvas).toHaveAttribute('data-density', 'subtle')
    const season = (await page.locator('html').getAttribute('data-season')) ?? 'default'
    await expect(canvas).toHaveAttribute('data-season', season)
    await expect(canvas).toHaveAttribute('aria-hidden', 'true')
    // Pure decoration: the layer never intercepts pointer input.
    await expect(canvas).toHaveCSS('pointer-events', 'none')

    // Pausing keeps the (cleared) layer in the DOM — motion stops, nothing is
    // removed — and the canvas still never takes events.
    const toggle = page.getByRole('button', { name: 'Ambient motion' })
    await toggle.click()
    await expect(toggle).toHaveAttribute('aria-pressed', 'true')
    await expect(canvas).toBeAttached()
    await expect(canvas).toHaveCSS('pointer-events', 'none')
  })
})

test.describe('reduced motion', () => {
  test('the toggle and the ambient canvas never appear', async ({ page }) => {
    test.skip(!isReducedMotionProject(), 'reduced-motion expectation; the inverse runs elsewhere')

    await page.goto('/en')

    // The control is gone from the a11y tree (CSS hides instantly — zero CLS —
    // and the island itself never renders it under a reduce preference).
    await expect(page.getByRole('button', { name: 'Ambient motion' })).toHaveCount(0)
    await expect(page.locator('.ambient-toggle')).toBeHidden()

    // The canvas mounts only after the idle window (3 s timeout) — outlast it
    // before proving the loader never fetched/rendered it.
    await page.waitForTimeout(3_500)
    await expect(page.locator('[data-ambient-canvas]')).toHaveCount(0)

    // The static studio page still reads perfectly without any ambient layer.
    await expect(page.locator('main h1')).toBeVisible()
    await expect(page.locator('[data-plate="house"] img')).toBeVisible()
  })
})

test.describe('without JavaScript', () => {
  test.use({ javaScriptEnabled: false })

  test('the static studio page stays readable, ships no canvas, and the control is inert', async ({
    page,
  }) => {
    test.skip(
      isReducedMotionProject(),
      'reduced-motion CSS hides the SSR control too; covered above',
    )

    await page.goto('/en')

    // The page itself never depended on the ambient layer (constitution II).
    await expect(page.locator('main h1')).toBeVisible()
    await expect(page.locator('[data-plate="house"] img')).toBeVisible()
    await expect(page.locator('[data-ambient-canvas]')).toHaveCount(0)

    // The SSR control renders harmlessly inert (data-model.md §5 row 5):
    // neutral aria-pressed, no hydration, nothing blocks the page.
    const toggle = page.getByRole('button', { name: 'Ambient motion' })
    await expect(toggle).toBeVisible()
    await expect(toggle).toHaveAttribute('aria-pressed', 'false')
  })
})
