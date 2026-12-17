import { expect, test } from '@playwright/test'

import { formatViolations, scanSeriousViolations } from './helpers/axe'

// Feature 006: the mascot runtime. The site must be complete without it; the
// control is always reachable; reduced motion gets a still portrait; mobile is off.

const projectName = () => test.info().project.name
const isDesktop = () => ['en-desktop', 'ar-desktop'].includes(projectName())

test.beforeEach(async ({ page }) => {
  test.setTimeout(90_000)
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
    await expect(control).toBeVisible({ timeout: 25_000 })
    await expect(control).toHaveAttribute('data-mascot-control', 'rest')
    const canvas = page.locator('canvas[data-mascot-canvas="live"]')
    await expect(canvas).toHaveAttribute('aria-hidden', 'true', { timeout: 25_000 })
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
    const region = page.locator('aside.mascot-control-dock')
    await expect(region).toHaveAttribute(
      'aria-label',
      ar ? 'التحكم في الشخصية' : 'Mascot controls',
    )
  })

  test('SC-005: control is reachable by keyboard in <= 2 tab stops and toggles with Enter', async ({
    page,
  }) => {
    test.skip(!isDesktop(), 'desktop projects only')
    const ar = projectName() === 'ar-desktop'
    await page.goto(ar ? '/ar' : '/en')
    const control = page.locator('[data-mascot-control]')
    await expect(control).toBeVisible({ timeout: 15_000 })

    await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur())
    let focusedControl = false
    for (let i = 0; i < 2; i += 1) {
      await page.keyboard.press('Tab')
      focusedControl = await page.evaluate(
        () => document.activeElement?.hasAttribute('data-mascot-control') ?? false,
      )
      if (focusedControl) break
    }
    expect(focusedControl).toBe(true)

    await page.keyboard.press('Enter')
    await expect(control).toHaveAttribute('data-mascot-control', 'call')
    await page.keyboard.press('Enter')
    await expect(control).toHaveAttribute('data-mascot-control', 'rest')
  })

  test('US2: mascot walks in the reading direction on scroll (LTR and RTL)', async ({ page }) => {
    test.skip(!isDesktop(), 'desktop projects only')
    const ar = projectName() === 'ar-desktop'
    await page.goto(ar ? '/ar' : '/en')
    const canvas = page.locator('canvas[data-mascot-canvas="live"]')
    await expect(canvas).toBeAttached({ timeout: 25_000 })

    // Skip the entrance animation so the mascot settles at the start edge.
    await page.keyboard.press('Escape')
    await expect
      .poll(async () =>
        canvas.evaluate((el) => new DOMMatrix(getComputedStyle(el).transform).m41),
      )
      .toBeGreaterThanOrEqual(-50)
    await page.waitForTimeout(250)
    const startX = await canvas.evaluate((el) => new DOMMatrix(getComputedStyle(el).transform).m41)

    await page.evaluate(() => {
      const maxScroll = Math.max(0, document.documentElement.scrollHeight - window.innerHeight)
      window.scrollTo(0, Math.min(800, maxScroll))
    })

    await expect
      .poll(
        async () => {
          const currentX = await canvas.evaluate(
            (el) => new DOMMatrix(getComputedStyle(el).transform).m41,
          )
          return ar ? startX - currentX : currentX - startX
        },
        { timeout: 5_000 },
      )
      .toBeGreaterThan(20)
  })

  test('US2: lamp toggle runs cleanly with the live mascot', async ({ page }) => {
    test.skip(projectName() !== 'en-desktop', 'en-desktop project only')
    const pageErrors: string[] = []
    page.on('pageerror', (err) => pageErrors.push(err.message))

    await page.goto('/en')
    await expect(page.locator('canvas[data-mascot-canvas="live"]')).toBeAttached({
      timeout: 25_000,
    })

    const initial = await page.locator('html').getAttribute('data-appearance')
    const lamp = page.locator('button.lamp-switch')
    await lamp.click()
    await expect(page.locator('html')).toHaveAttribute(
      'data-appearance',
      initial === 'night' ? 'day' : 'night',
    )
    await page.waitForTimeout(250)
    expect(pageErrors).toEqual([])
  })

  test('US4 / SC-006: perch registry tracks elements within 2 px and marks offscreen unavailable', async ({
    page,
  }) => {
    test.skip(projectName() !== 'en-desktop', 'en-desktop project only')
    await page.goto('/en')
    await expect(page.locator('canvas[data-mascot-canvas="live"]')).toBeAttached({
      timeout: 25_000,
    })

    const initial = await page.evaluate(() => {
      const api = (
        window as Window & {
          __mascotPerches?: {
            measureNow: () => Array<{
              kind: string
              available: boolean
              rect: { left: number; top: number; right: number; bottom: number }
            }>
          }
        }
      ).__mascotPerches
      if (!api) return null
      const list = api.measureNow()
      const heroPerch = list.find((p) => p.kind === 'hero-stage') ?? null
      const footerPerch = list.find((p) => p.kind === 'footer') ?? null
      const heroEl = document.querySelector('[data-perch="hero-stage"]')?.getBoundingClientRect()
      return {
        heroPerch,
        footerPerch,
        heroEl: heroEl
          ? { left: heroEl.left, top: heroEl.top, right: heroEl.right, bottom: heroEl.bottom }
          : null,
      }
    })

    expect(initial).not.toBeNull()
    expect(initial?.heroPerch?.available).toBe(true)
    expect(initial?.heroEl).not.toBeNull()
    if (initial?.heroPerch && initial?.heroEl) {
      expect(Math.abs(initial.heroPerch.rect.left - initial.heroEl.left)).toBeLessThanOrEqual(2)
      expect(Math.abs(initial.heroPerch.rect.top - initial.heroEl.top)).toBeLessThanOrEqual(2)
      expect(Math.abs(initial.heroPerch.rect.right - initial.heroEl.right)).toBeLessThanOrEqual(2)
      expect(Math.abs(initial.heroPerch.rect.bottom - initial.heroEl.bottom)).toBeLessThanOrEqual(2)
    }
    expect(initial?.footerPerch?.available).toBe(false)

    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight))
    const bottom = await page.evaluate(() => {
      const api = (
        window as Window & {
          __mascotPerches?: {
            measureNow: () => Array<{
              kind: string
              available: boolean
              rect: { left: number; top: number; right: number; bottom: number }
            }>
          }
        }
      ).__mascotPerches
      const list = api?.measureNow() ?? []
      const footerPerch = list.find((p) => p.kind === 'footer') ?? null
      const footerEl = document.querySelector('[data-perch="footer"]')?.getBoundingClientRect()
      return {
        footerPerch,
        footerEl: footerEl
          ? {
              left: footerEl.left,
              top: footerEl.top,
              right: footerEl.right,
              bottom: footerEl.bottom,
            }
          : null,
      }
    })
    expect(bottom.footerPerch?.available).toBe(true)
    if (bottom.footerPerch && bottom.footerEl) {
      expect(Math.abs(bottom.footerPerch.rect.top - bottom.footerEl.top)).toBeLessThanOrEqual(2)
      expect(Math.abs(bottom.footerPerch.rect.bottom - bottom.footerEl.bottom)).toBeLessThanOrEqual(2)
    }
  })

  test('US3: mascot steps clear when focus lands on an overlapping input', async ({ page }) => {
    test.skip(projectName() !== 'en-desktop', 'en-desktop project only')
    await page.goto('/en')
    const canvas = page.locator('canvas[data-mascot-canvas="live"]')
    await expect(canvas).toBeAttached({ timeout: 25_000 })
    await page.keyboard.press('Escape')
    await page.waitForTimeout(300)

    const initialBox = await canvas.boundingBox()
    expect(initialBox).not.toBeNull()

    await page.evaluate((box) => {
      const input = document.createElement('input')
      input.id = 'mascot-avoidance-probe'
      input.type = 'text'
      input.setAttribute('aria-label', 'Avoidance probe')
      input.style.position = 'fixed'
      // Place the input over the visible figure body (center 60% of the 200-unit canvas).
      input.style.left = `${Math.max(0, (box?.x ?? 0) + (box?.width ?? 180) * 0.25)}px`
      input.style.bottom = '16px'
      input.style.width = '140px'
      input.style.height = '40px'
      input.style.zIndex = '50'
      document.body.appendChild(input)
      input.focus()
    }, initialBox)

    await expect
      .poll(
        async () => {
          const rect = await canvas.boundingBox()
          const inputRect = await page.locator('#mascot-avoidance-probe').boundingBox()
          if (!rect || !inputRect) return true
          const bodyLeft = rect.x + rect.width * 0.2
          const bodyRight = rect.x + rect.width * 0.8
          const overlaps =
            bodyLeft < inputRect.x + inputRect.width &&
            bodyRight > inputRect.x &&
            rect.y < inputRect.y + inputRect.height &&
            rect.y + rect.height > inputRect.y
          return !overlaps
        },
        { timeout: 5_000 },
      )
      .toBe(true)
  })

  test('SC-007: zero serious or critical axe violations with the mascot active', async ({
    page,
  }) => {
    test.skip(!isDesktop(), 'desktop projects only')
    const ar = projectName() === 'ar-desktop'
    await page.goto(ar ? '/ar' : '/en')
    await expect(page.locator('[data-mascot-control]')).toBeVisible({ timeout: 25_000 })
    await expect(page.locator('canvas[data-mascot-canvas="live"]')).toBeAttached({
      timeout: 25_000,
    })

    const violations = await scanSeriousViolations(page)
    expect(formatViolations(violations)).toEqual([])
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
