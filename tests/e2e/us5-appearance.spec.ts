import { expect, test } from '@playwright/test'

import {
  appearanceEventListenerInitScript,
  appearanceRecorderInitScript,
  firstPaintedAppearance,
  waitForLampHydration,
} from './helpers/appearance'

// T067 (US5): every bullet of the appearance acceptance scenarios, per
// contracts/appearance-events.md. Runs in all four projects — the light-shift
// test asserts the opposite expectation in the reduced-motion project.

const isReducedMotionProject = () => test.info().project.name === 'reduced-motion'

// ---------------------------------------------------------------------------
// 1. No daylight flash: the pre-paint script wins when the OS is dark.
// ---------------------------------------------------------------------------

test.describe('first paint follows the OS (no flash)', () => {
  test.use({ colorScheme: 'dark' })

  test('data-appearance="night" is set before DOMContentLoaded', async ({ page }) => {
    await page.addInitScript(appearanceRecorderInitScript)
    await page.goto('/en')

    // The recorder starts observing <html> at document start, before the inline
    // head script (T068) runs: the first value it ever saw must be the final one.
    expect(await firstPaintedAppearance(page)).toBe('night')
    // Nothing flipped to day at any point during load.
    const history = await page.evaluate(() => window.__appearanceHistory)
    expect(history.slice(0, history.indexOf('night') + 1)).not.toContain('day')
    expect(await page.evaluate(() => window.__appearanceAtDomContentLoaded)).toBe('night')
    await expect(page.locator('html')).toHaveAttribute('data-appearance', 'night')
  })
})

test.describe('a light OS renders day', () => {
  test.use({ colorScheme: 'light' })

  test('data-appearance="day" from the pre-paint script', async ({ page }) => {
    await page.addInitScript(appearanceRecorderInitScript)
    await page.goto('/en')
    expect(await firstPaintedAppearance(page)).toBe('day')
    await expect(page.locator('html')).toHaveAttribute('data-appearance', 'day')
  })
})

// ---------------------------------------------------------------------------
// 2. The lamp switch: toggle, constant name, persistence.
// ---------------------------------------------------------------------------

test.describe('the lamp switch', () => {
  test('toggles day↔night with a constant accessible name, and the choice survives', async ({
    page,
  }) => {
    await page.addInitScript(appearanceRecorderInitScript)
    await page.addInitScript(appearanceEventListenerInitScript)
    await page.goto('/en')
    await waitForLampHydration(page)

    const lamp = page.getByRole('button', { name: 'Lamp' })
    await expect(lamp).toBeVisible()
    await expect(lamp).toHaveAttribute('aria-pressed', 'false')

    await lamp.click()
    await expect(lamp).toHaveAttribute('aria-pressed', 'true')
    await expect(page.locator('html')).toHaveAttribute('data-appearance', 'night')
    // Persisted per data-model.md §3 VisitorPreferences.appearance.
    expect(await page.evaluate(() => localStorage.getItem('appearance'))).toBe('night')
    // The accessible name is constant — only aria-pressed changed (WAI-ARIA
    // toggle-button pattern), so the same role+name query still resolves.
    await expect(page.getByRole('button', { name: 'Lamp' })).toBeVisible()

    // Survives a reload (read by the pre-paint script, still no flash).
    await page.reload()
    await expect(page.locator('html')).toHaveAttribute('data-appearance', 'night')
    await expect(page.getByRole('button', { name: 'Lamp' })).toHaveAttribute('aria-pressed', 'true')
    expect(await page.evaluate(() => window.__appearanceAtDomContentLoaded)).toBe('night')

    // Survives a full navigation (and the Arabic switch keeps its own name).
    await page.goto('/ar')
    await expect(page.locator('html')).toHaveAttribute('data-appearance', 'night')
    await expect(page.getByRole('button', { name: 'اللمبة' })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
  })

  test('Enter and Space toggle it', async ({ page }) => {
    await page.addInitScript(appearanceEventListenerInitScript)
    await page.goto('/en')
    // Keyboard input must land after hydration: a native Enter "click" fired
    // before React attaches its handlers toggles nothing.
    await waitForLampHydration(page)

    const lamp = page.getByRole('button', { name: 'Lamp' })
    await lamp.focus()

    await page.keyboard.press('Enter')
    await expect(lamp).toHaveAttribute('aria-pressed', 'true')
    await expect(page.locator('html')).toHaveAttribute('data-appearance', 'night')

    await page.keyboard.press('Space')
    await expect(lamp).toHaveAttribute('aria-pressed', 'false')
    await expect(page.locator('html')).toHaveAttribute('data-appearance', 'day')
  })

  test('meets the 44×44 px hit-area minimum', async ({ page }) => {
    await page.goto('/en')
    const box = await page.getByRole('button', { name: 'Lamp' }).boundingBox()
    expect(box).not.toBeNull()
    expect(box!.height).toBeGreaterThanOrEqual(44)
    expect(box!.width).toBeGreaterThanOrEqual(44)
  })
})

// ---------------------------------------------------------------------------
// 3. The light shift (reduced motion → instant).
// ---------------------------------------------------------------------------

test.describe('light shift', () => {
  test('with reduced motion the change is instant (no transition, duration 0)', async ({
    page,
  }) => {
    test.skip(!isReducedMotionProject(), 'reduced-motion expectation; the inverse runs elsewhere')

    await page.addInitScript(appearanceRecorderInitScript)
    await page.addInitScript(appearanceEventListenerInitScript)
    await page.goto('/en')
    await waitForLampHydration(page)

    await page.getByRole('button', { name: 'Lamp' }).click()
    await expect(page.locator('html')).toHaveAttribute('data-appearance', 'night')

    // The transition window (T070) never opens, and the computed duration is 0.
    expect(await page.evaluate(() => window.__sawAppearanceTransition)).toBe(false)
    expect(
      await page.evaluate(() => getComputedStyle(document.documentElement).transitionDuration),
    ).toBe('0s')
  })

  test('without reduced motion the transition class opens for the shift', async ({ page }) => {
    test.skip(isReducedMotionProject(), 'opposite expectation; covered by the test above')

    await page.addInitScript(appearanceRecorderInitScript)
    await page.addInitScript(appearanceEventListenerInitScript)
    await page.goto('/en')
    await waitForLampHydration(page)

    await page.getByRole('button', { name: 'Lamp' }).click()
    await expect(page.locator('html')).toHaveAttribute('data-appearance', 'night')
    expect(await page.evaluate(() => window.__sawAppearanceTransition)).toBe(true)
  })
})

// ---------------------------------------------------------------------------
// 4. The appearancechange event (contracts/appearance-events.md).
// ---------------------------------------------------------------------------

test('appearancechange fires once per toggle with the right detail', async ({ page }) => {
  await page.addInitScript(appearanceEventListenerInitScript)
  await page.goto('/en')
  await waitForLampHydration(page)

  await page.getByRole('button', { name: 'Lamp' }).click()

  const details = await page.waitForFunction(() =>
    window.__appearanceEvents.some((d) => d.source === 'user')
      ? window.__appearanceEvents
      : undefined,
  ).then((handle) => handle.evaluate(() => window.__appearanceEvents))

  const userEvents = details.filter((d) => d.source === 'user')
  expect(userEvents).toHaveLength(1)
  expect(userEvents[0]).toMatchObject({
    appearance: 'night',
    previous: 'day',
    source: 'user',
    reducedMotion: isReducedMotionProject(),
  })
})

// ---------------------------------------------------------------------------
// 5. In /ar the pull-string is not mirrored (FR on illustration mirroring).
// ---------------------------------------------------------------------------

test('in /ar the pull-string keeps its direction (not mirrored)', async ({ page }) => {
  await page.goto('/ar')
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl')

  // The illustration wrapper forces LTR and the SVG carries no flip transform:
  // a pull-string hangs the same way in every locale (constitution III).
  const svg = page.locator('.lamp-switch span[dir="ltr"] > svg')
  await expect(svg).toBeVisible()
  const notMirrored = await svg.evaluate((el) => {
    const style = getComputedStyle(el)
    const transform = style.transform === 'none' ? 'none' : new DOMMatrix(style.transform).toString()
    return { dir: el.parentElement?.getAttribute('dir'), transform, scaleX: new DOMMatrix(style.transform).a }
  })
  expect(notMirrored.dir).toBe('ltr')
  expect(notMirrored.transform).toBe('none')
  expect(notMirrored.scaleX).toBe(1)
})

// ---------------------------------------------------------------------------
// 6. Without JavaScript the page follows the OS and stays readable.
// ---------------------------------------------------------------------------

test.describe('without JavaScript', () => {
  test.use({ javaScriptEnabled: false, colorScheme: 'dark' })

  test('follows the OS dark setting via CSS and stays readable', async ({ page }) => {
    await page.goto('/en')

    // No inline script ran, so the attribute is unset and the
    // `prefers-color-scheme` fallback in tokens.css (T022) applies.
    await expect(page.locator('html')).not.toHaveAttribute('data-appearance', /.*/)

    const colors = await page.evaluate(() => ({
      bg: getComputedStyle(document.body).backgroundColor,
      ink: getComputedStyle(document.body).color,
    }))
    // Night tokens from src/styles/tokens.css (warm editorial palette,
    // 204521a): --bg #0F141F, --ink #F3EFE6 — the same values as the
    // [data-appearance="night"] block, so no-JS dark matches the lamp-off night.
    expect(colors.bg).toBe('rgb(15, 20, 31)')
    expect(colors.ink).toBe('rgb(243, 239, 230)')
  })
})
