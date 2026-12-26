import { expect, test, type Page } from '@playwright/test'

/**
 * Feature 008: the companion's sound is off by default, opt-in, persisted, and
 * creates no audio before the visitor asks for it (no autoplay).
 */
const countAudioContexts = () => {
  const w = window as unknown as { __audioContexts: number; AudioContext: typeof AudioContext }
  w.__audioContexts = 0
  const Original = w.AudioContext
  if (!Original) return
  w.AudioContext = class extends Original {
    constructor(options?: AudioContextOptions) {
      super(options)
      w.__audioContexts++
    }
  }
}

const audioContexts = (page: Page) =>
  page.evaluate(() => (window as unknown as { __audioContexts: number }).__audioContexts)

async function openTour(page: Page) {
  const trigger = page.locator('[data-companion-trigger]')
  await expect(trigger).toBeVisible({ timeout: 25_000 })
  await trigger.focus()
  await page.keyboard.press('Enter')
  const dialog = page.locator('[data-companion-dialog]')
  await expect(dialog).toBeVisible({ timeout: 10_000 })
  return dialog
}

test.describe('008 companion sound', () => {
  test.beforeEach(({}, testInfo) => {
    test.skip(
      !['en-desktop', 'ar-desktop'].includes(testInfo.project.name),
      'the switch is the same on every viewport; one desktop run per locale',
    )
    test.setTimeout(120_000)
  })

  test('off by default, opt-in, persisted, and silent until the visitor acts', async ({
    page,
  }, testInfo) => {
    const locale = testInfo.project.name === 'ar-desktop' ? 'ar' : 'en'
    await page.addInitScript(countAudioContexts)
    await page.goto(`/${locale}/services`, { waitUntil: 'load' })

    const dialog = await openTour(page)
    const sound = dialog.locator('[data-companion-sound]')
    await expect(sound).toHaveAttribute('aria-pressed', 'false')
    expect(await audioContexts(page)).toBe(0)

    await sound.click()
    await expect(sound).toHaveAttribute('aria-pressed', 'true')
    expect(await audioContexts(page)).toBe(1)

    // After a reload the switch is still on, but nothing starts by itself.
    await page.reload({ waitUntil: 'load' })
    await expect(page.locator('[data-companion-trigger]')).toBeVisible({ timeout: 25_000 })
    expect(await audioContexts(page)).toBe(0)
    const reopened = await openTour(page)
    await expect(reopened.locator('[data-companion-sound]')).toHaveAttribute('aria-pressed', 'true')
    // The key press that opened the tour is the first gesture: audio may start now.
    expect(await audioContexts(page)).toBe(1)

    await reopened.locator('[data-companion-sound]').click()
    await expect(reopened.locator('[data-companion-sound]')).toHaveAttribute(
      'aria-pressed',
      'false',
    )
  })
})
