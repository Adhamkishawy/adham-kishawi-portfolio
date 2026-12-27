import { expect, test, type Page } from '@playwright/test'

import { seedStoredAppearance } from './helpers/appearance'
import { formatViolations, scanSeriousViolations } from './helpers/axe'

const localeOf = (project: string): 'en' | 'ar' => (project.startsWith('ar') ? 'ar' : 'en')
const isMobileProject = (project: string): boolean => project.startsWith('mobile')
/** Mobile (< 640px) and reduced-motion both get the still corner figure, never living mode. */
const isStillProject = (project: string): boolean =>
  isMobileProject(project) || project === 'reduced-motion'

async function waitForMascotTrigger(page: Page) {
  const trigger = page.locator('[data-companion-trigger]')
  // Below 1280px he steps aside while words are under him; the corner button
  // calls him back. Give him one look at the page before asking.
  await expect(page.locator('[data-companion-dock]')).toBeAttached({ timeout: 25_000 })
  if ((page.viewportSize()?.width ?? 1280) < 1280) {
    await page.waitForTimeout(1_500)
    if ((await page.locator('html').getAttribute('data-companion-out')) === 'false') {
      await page.locator('[data-companion-toggle]').click()
    }
  }
  await expect(trigger).toBeVisible({ timeout: 25_000 })
  return trigger
}

/**
 * Click the mascot reliably even while it transitions between autonomous poses
 * (`force` bypasses moving bounding-box actionability retries; keyboard Enter
 * fallback ensures dialog opens deterministically on both EN & AR).
 */
async function openTourDialog(page: Page) {
  const trigger = await waitForMascotTrigger(page)
  await trigger.focus()
  await page.keyboard.press('Enter')
  const dialog = page.locator('[data-companion-dialog]')
  await expect(dialog).toBeVisible({ timeout: 10_000 })
  return { trigger, dialog }
}

/** The free corner show/hide button (moved out of the header nav on 2026-12-18). */
async function clickCornerCompanionToggle(page: Page) {
  const toggle = page.locator('[data-companion-toggle]')
  await expect(toggle).toHaveCount(1)
  await expect(page.locator('header [data-companion-toggle]')).toHaveCount(0)
  await toggle.click()
}

test.describe('Feature 007 v2 — Living painted companion & branching tour', () => {
  test.beforeEach(() => {
    test.setTimeout(120_000)
  })

  test('renders full-body mascot on Home & inner pages, unmirrored in RTL, with working branching tour & Escape focus restore', async ({
    page,
  }) => {
    const project = test.info().project.name
    const locale = localeOf(project)
    const mobile = isMobileProject(project)

    await page.goto(`/${locale}`, { waitUntil: 'load' })
    // Decisions §3: never on screen with the big painted figure of the studio hero.
    // Home opens on the big figure, so he stays away here — while the corner
    // show/hide button stays usable.
    const dockEl = page.locator('[data-companion-dock]')
    await expect(dockEl).toHaveAttribute('data-companion-away', 'true', { timeout: 25_000 })
    await expect(page.locator('[data-companion-trigger]')).toBeHidden()
    const toggle = page.locator('[data-companion-toggle]')
    await expect(toggle).toHaveAttribute('aria-pressed', 'false')
    // The button decides: it brings him beside the big one, and sends him off again.
    await toggle.click()
    await expect(dockEl).toHaveAttribute('data-companion-away', 'false')
    await expect(page.locator('[data-companion-trigger]')).toBeVisible()
    await expect(toggle).toHaveAttribute('aria-pressed', 'true')
    await toggle.click()
    await expect(dockEl).toHaveCount(0)
    await expect(toggle).toHaveAttribute('aria-pressed', 'false')
    await page.evaluate(() => window.localStorage.clear())
    await page.goto(`/${locale}/services`, { waitUntil: 'load' })
    await waitForMascotTrigger(page)
    await expect(page.locator('[data-companion-dock]')).toHaveAttribute('data-companion-away', 'false')
    await expect(page.locator('[data-companion-dock]')).toHaveAttribute(
      'data-companion-mode',
      isStillProject(project) ? 'corner' : 'living',
    )

    if (mobile) {
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth,
      )
      expect(overflow).toBe(false)
    }

    await page.goto(`/${locale}/services`, { waitUntil: 'load' })
    const { trigger, dialog } = await openTourDialog(page)
    const spriteBox = trigger.locator('.mascot-sprite-box')
    await expect(spriteBox).toHaveAttribute('dir', 'ltr')
    await expect(spriteBox).toHaveAttribute('aria-hidden', 'true')

    // 007b: living desktop renders the Canvas-2D strip warp (backing store
    // 240×320 CSS px × DPR cap 2); still modes keep the plain `<img>` stack.
    if (!isStillProject(project)) {
      await expect(page.locator('[data-companion-dock]')).toHaveAttribute(
        'data-companion-mode',
        'living',
      )
      const warpCanvas = spriteBox.locator('canvas[data-companion-canvas="warp"]')
      await expect(warpCanvas).toHaveCount(1)
      await expect(warpCanvas).toHaveAttribute('aria-hidden', 'true')
      const { width, height } = await warpCanvas.evaluate((el) => {
        const canvas = el as HTMLCanvasElement
        return { width: canvas.width, height: canvas.height }
      })
      expect(width).toBeGreaterThan(0)
      expect(height).toBeGreaterThan(0)
      // 240 × DPR cap 2 and 320 × DPR cap 2
      expect(width).toBeLessThanOrEqual(480)
      expect(height).toBeLessThanOrEqual(640)
      await expect(spriteBox.locator('.mascot-pose-img')).toHaveCount(0)
    } else {
      await expect(spriteBox.locator('canvas[data-companion-canvas="warp"]')).toHaveCount(0)
      await expect(spriteBox.locator('img[data-companion-img="idle"]')).toHaveCount(1)
    }

    await expect(trigger).toHaveAttribute('aria-expanded', 'true')

    for (const branch of ['hiring', 'client', 'browsing'] as const) {
      const btn = dialog.locator(`[data-tour-branch="${branch}"]`)
      await expect(btn).toBeVisible()
      const box = await btn.boundingBox()
      expect(box!.height).toBeGreaterThanOrEqual(44)
    }

    await dialog.locator('[data-tour-branch="hiring"]').click()
    await expect(dialog.locator('[data-companion-speech]')).not.toBeEmpty()
    await expect(dialog.locator('a[href*="/work"]').first()).toBeVisible()
    await dialog.locator('[data-tour-back]').click()
    await expect(dialog.locator('[data-tour-branch="client"]')).toBeVisible()

    await dialog.locator('[data-tour-branch="client"]').click()
    const contactLink = dialog.locator('a[href*="/contact"]').first()
    await Promise.all([
      page.waitForURL(new RegExp(`/${locale}/contact`), { timeout: 30_000 }),
      contactLink.click(),
    ])
    // The URL changes before the new page commits; wait for the page itself.
    await expect(page.locator('main h1')).toBeVisible()

    const { trigger: triggerOnContact } = await openTourDialog(page)
    await page.keyboard.press('Escape')
    await expect(page.locator('[data-companion-dialog]')).toBeHidden()
    await expect(triggerOnContact).toBeFocused()
  })

  test('desktop right-click quick menu triggers floor laptop coding and daylight shades cleanly', async ({
    page,
  }) => {
    test.skip(isStillProject(test.info().project.name), 'Quick menu is desktop living mode')
    const locale = localeOf(test.info().project.name)
    // 007b batch 18: every mascot WebP the living dock touches must load clean.
    const failedWebps: string[] = []
    page.on('response', (res) => {
      const url = res.url()
      if (/\/studio\/mascot\/[^/]+\.webp/.test(url) && res.status() >= 400) {
        failedWebps.push(`${res.status()} ${url}`)
      }
    })
    await page.goto(`/${locale}/services`, { waitUntil: 'load' })
    const trigger = await waitForMascotTrigger(page)
    // The dock mounts in the still corner and switches to living a moment later.
    await expect(page.locator('[data-companion-dock]')).toHaveAttribute('data-companion-mode', 'living')

    // Use direct dispatchEvent so autonomous walk never intercepts right-click
    await trigger.dispatchEvent('contextmenu')
    const menu = page.locator('[data-mascot-menu]')
    await expect(menu).toBeVisible()
    await menu.locator('[data-mascot-cmd="laptop"]').click()
    await expect(page.locator('[data-companion-dock]')).toHaveAttribute(
      'data-companion-activity',
      /crouchToSit|floorLaptop/,
    )
    await expect(page.locator('[data-companion-dock]')).toHaveAttribute(
      'data-companion-activity',
      'floorLaptop',
      { timeout: 5_000 },
    )

    await trigger.dispatchEvent('contextmenu')
    await expect(menu).toBeVisible()
    await menu.locator('[data-mascot-cmd="shades"]').click()
    await expect(page.locator('[data-mascot-bubble]')).toBeVisible()

    await trigger.dispatchEvent('contextmenu')
    await expect(menu).toBeVisible()
    await menu.locator('[data-mascot-cmd="coffee"]').click()
    await expect(page.locator('[data-companion-dock]')).toHaveAttribute(
      'data-companion-activity',
      /crouchToSit|floorCoffee/,
    )
    await expect(page.locator('[data-companion-dock]')).toHaveAttribute(
      'data-companion-activity',
      'floorCoffee',
      { timeout: 5_000 },
    )

    expect(failedWebps).toEqual([])
  })

  test('desktop pointer drag & throw triggers grabbed -> fallOnFloor/getUpPush/dustOff/angry reaction bubble', async ({
    page,
  }) => {
    test.skip(
      isStillProject(test.info().project.name),
      'Living physics only run >= 640px with motion allowed',
    )

    const locale = localeOf(test.info().project.name)
    // 007b batch 18: every mascot WebP the throw arc requests must load clean.
    const failedWebps: string[] = []
    page.on('response', (res) => {
      const url = res.url()
      if (/\/studio\/mascot\/[^/]+\.webp/.test(url) && res.status() >= 400) {
        failedWebps.push(`${res.status()} ${url}`)
      }
    })
    await page.goto(`/${locale}/services`, { waitUntil: 'load' })
    const trigger = await waitForMascotTrigger(page)
    // Wait until mascot is standing calmly before grabbing so coordinates are exact
    await expect(page.locator('[data-companion-dock]')).toHaveAttribute(
      'data-companion-activity',
      /idle|wave/,
    )
    const box = await trigger.boundingBox()
    expect(box).not.toBeNull()

    const startX = box!.x + box!.width / 2
    const startY = box!.y + box!.height / 2

    await page.mouse.move(startX, startY)
    await page.mouse.down()
    await page.mouse.move(startX - 95, startY - 145, { steps: 6 })
    await expect(page.locator('[data-companion-dock]')).toHaveAttribute(
      'data-companion-activity',
      'grabbed',
    )

    await page.mouse.move(startX - 240, startY - 220, { steps: 4 })
    await page.mouse.up()

    await expect(page.locator('[data-mascot-bubble]')).toBeVisible({ timeout: 6_000 })
    const act = await page
      .locator('[data-companion-dock]')
      .getAttribute('data-companion-activity')
    expect(['thrown', 'fallOnFloor', 'getUpPush', 'dustOff', 'angry']).toContain(act)

    expect(failedWebps).toEqual([])
  })

  test('he keeps the visitor company on Home once the big figure has left the picture', async ({ page }) => {
    test.skip(isStillProject(test.info().project.name), 'Living mode only')
    await page.goto(`/${localeOf(test.info().project.name)}`, { waitUntil: 'load' })
    const dock = page.locator('[data-companion-dock]')
    await expect(dock).toHaveAttribute('data-companion-away', 'true', { timeout: 25_000 })
    await expect(page.locator('html')).toHaveAttribute('data-studio-figure', 'on', { timeout: 25_000 })
    // Reading the bookcase fills the screen: nobody pressed anything, and there he is.
    await expect(async () => {
      await page.evaluate(() => {
        const { top } = document.getElementById('skills')!.getBoundingClientRect()
        window.scrollTo({ top: top + window.scrollY - 110, behavior: 'instant' })
      })
      await expect(dock).toHaveAttribute('data-companion-away', 'false', { timeout: 2_500 })
    }).toPass({ timeout: 25_000 })
    await expect(page.locator('[data-companion-trigger]')).toBeVisible()
  })

  test('snow (ambient) switch only pauses decoration and never moves the companion', async ({
    page,
  }) => {
    test.skip(isStillProject(test.info().project.name), 'Living mode only')
    const locale = localeOf(test.info().project.name)
    await page.goto(`/${locale}/services`, { waitUntil: 'load' })
    await waitForMascotTrigger(page)
    const dock = page.locator('[data-companion-dock]')
    await expect(dock).toHaveAttribute('data-companion-mode', 'living')

    await page.locator('header button.ambient-toggle:visible').first().click()
    await expect(page.locator('html')).toHaveAttribute('data-ambient-paused', 'true')
    await expect(dock).toHaveAttribute('data-companion-mode', 'living')
    await expect(page.locator('[data-companion-trigger]')).toBeVisible()
  })

  test('corner toggle hides & restores mascot persistently across reload and language switch', async ({
    page,
  }) => {
    const locale = localeOf(test.info().project.name)
    await page.goto(`/${locale}/services`, { waitUntil: 'load' })
    await waitForMascotTrigger(page)

    await clickCornerCompanionToggle(page)
    await expect(page.locator('[data-companion-dock]')).toHaveCount(0)

    await page.reload({ waitUntil: 'load' })
    await page.waitForTimeout(1_200)
    await expect(page.locator('[data-companion-dock]')).toHaveCount(0)

    await page.goto(`/${locale === 'en' ? 'ar' : 'en'}/services`, { waitUntil: 'load' })
    await page.waitForTimeout(1_200)
    await expect(page.locator('[data-companion-dock]')).toHaveCount(0)

    await clickCornerCompanionToggle(page)
    await waitForMascotTrigger(page)
  })

  test('reduced-motion stays in corner mode, requests ONLY idle.webp, and freezes pose', async ({
    page,
  }) => {
    const locale = localeOf(test.info().project.name)
    const extraRequested: string[] = []
    page.on('request', (req) => {
      const url = req.url()
      if (/\/studio\/mascot\/(?!idle\.webp)[^/]+\.webp/.test(url)) {
        extraRequested.push(url)
      }
    })
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.goto(`/${locale}/services`, { waitUntil: 'load' })
    await waitForMascotTrigger(page)
    await page.waitForTimeout(1_500)

    expect(extraRequested).toEqual([])
    await expect(page.locator('[data-companion-dock]')).toHaveAttribute(
      'data-companion-mode',
      'corner',
    )
    await expect(page.locator('[data-companion-dock]')).toHaveAttribute(
      'data-companion-pose',
      'idle',
    )
    // Still mode: the 007b warp canvas never mounts — ONLY the idle <img>.
    await expect(page.locator('canvas[data-companion-canvas="warp"]')).toHaveCount(0)
    await expect(page.locator('img[data-companion-img="idle"]')).toBeVisible()
  })

  test('print media hides mascot dock completely', async ({ page }) => {
    const locale = localeOf(test.info().project.name)
    await page.goto(`/${locale}/resume`, { waitUntil: 'load' })
    await waitForMascotTrigger(page)
    await page.emulateMedia({ media: 'print' })
    await expect(page.locator('[data-companion-dock]')).toBeHidden()
  })

  for (const appearance of ['day', 'night'] as const) {
    test(`axe: open tour dialog passes WCAG scan (${appearance})`, async ({ page }) => {
      const locale = localeOf(test.info().project.name)
      await page.addInitScript(seedStoredAppearance, appearance)
      await page.goto(`/${locale}/services`, { waitUntil: 'load' })
      await openTourDialog(page)

      const violations = await scanSeriousViolations(page)
      expect(formatViolations(violations)).toEqual([])
    })
  }
})
