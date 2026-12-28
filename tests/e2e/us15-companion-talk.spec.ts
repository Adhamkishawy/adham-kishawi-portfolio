import { expect, test, type Locator, type Page } from '@playwright/test'

/**
 * Feature 014 "He answers" (specs/014-companion-guide): a visitor asks, he
 * answers from the site, takes them to the place, writes the message with
 * them and walks them through the studio. The model is not reachable here on
 * purpose: these are the answers that must work without it.
 */
const localeOf = (project: string): 'en' | 'ar' => (project.startsWith('ar') ? 'ar' : 'en')
const isPhone = (project: string) => project.startsWith('mobile')

async function openPanel(page: Page): Promise<Locator> {
  await expect(page.locator('[data-companion-dock]')).toBeAttached({ timeout: 25_000 })
  const trigger = page.locator('[data-companion-trigger]')
  await page.waitForTimeout(1_500)
  if (!(await trigger.isVisible())) await page.locator('[data-companion-toggle]').click()
  await expect(trigger).toBeVisible({ timeout: 25_000 })
  await trigger.focus()
  await page.keyboard.press('Enter')
  const panel = page.locator('[data-companion-dialog]')
  await expect(panel).toBeVisible({ timeout: 10_000 })
  return panel
}

async function ask(panel: Locator, question: string): Promise<Locator> {
  await panel.locator('#companion-ask-input').fill(question)
  await panel.locator('#companion-ask-input').press('Enter')
  const turn = panel.locator('[data-ask-turn]').last()
  await expect(turn).toContainText(question)
  // The first question compiles the action in `next dev`.
  await expect(turn.locator('[data-ask-answer]')).toBeVisible({ timeout: 60_000 })
  return turn
}

test.describe('014 — the companion answers', () => {
  test.beforeEach(() => {
    test.setTimeout(150_000)
  })

  test('says how long, never how much, and hands the question over', async ({ page }) => {
    const project = test.info().project.name
    const ar = localeOf(project) === 'ar'
    await page.goto(`/${localeOf(project)}/services`, { waitUntil: 'load' })
    const panel = await openPanel(page)

    const question = ar ? 'الموقع بكام؟' : 'How much is a website?'
    const turn = await ask(panel, question)
    const answer = turn.locator('[data-ask-answer]')
    await expect(answer).toHaveAttribute('data-ask-answer', 'ready')
    await expect(answer).toContainText(ar ? 'أسابيع' : 'weeks')
    await expect(answer).not.toContainText(/[$£€]|EGP|USD|جنيه|دولار/)

    const form = turn.locator('a[href*="/contact?"]')
    await expect(form).toBeVisible()
    expect((await form.boundingBox())!.height).toBeGreaterThanOrEqual(43.5)
    await form.click()
    await expect(page).toHaveURL(/\/contact\?intent=other&message=/, { timeout: 30_000 })
    await expect(page.locator('main:visible textarea[name="message"]')).toHaveValue(question)
  })

  test('what he does not know goes to Adham, and the panel stays inside the screen', async ({ page }) => {
    const project = test.info().project.name
    const ar = localeOf(project) === 'ar'
    await page.goto(`/${localeOf(project)}/services`, { waitUntil: 'load' })
    const panel = await openPanel(page)
    const turn = await ask(panel, ar ? 'بتحب الشطرنج؟' : 'Do you enjoy chess?')
    await expect(turn.locator('[data-ask-answer]')).toHaveAttribute('data-ask-answer', 'none')
    await expect(turn.locator('a[href*="/contact?"]')).toBeVisible()

    const box = (await panel.boundingBox())!
    const { width, height } = page.viewportSize()!
    expect(box.x).toBeGreaterThanOrEqual(0)
    expect(box.y).toBeGreaterThanOrEqual(0)
    expect(box.x + box.width).toBeLessThanOrEqual(width)
    expect(box.y + box.height).toBeLessThanOrEqual(height)
    await expect(panel.locator('#companion-ask-input')).toBeInViewport()
  })

  test('offers questions for this page, and asks the one that is pressed', async ({ page }) => {
    await page.goto(`/${localeOf(test.info().project.name)}/services`, { waitUntil: 'load' })
    const panel = await openPanel(page)
    const offer = panel.locator('[data-ask-offer]').first()
    const question = (await offer.textContent())!.trim()
    await offer.click()
    await expect(panel.locator('[data-ask-turn]')).toContainText(question)
    await expect(panel.locator('[data-ask-answer]')).toBeVisible({ timeout: 60_000 })
  })

  test('takes the visitor to the projects on Home', async ({ page }) => {
    const project = test.info().project.name
    const locale = localeOf(project)
    await page.goto(`/${locale}/services`, { waitUntil: 'load' })
    const panel = await openPanel(page)
    const turn = await ask(panel, locale === 'ar' ? 'وريني مشاريعك' : 'Show me your projects')
    const show = turn.locator('[data-ask-show]')
    await expect(show).toBeVisible()
    const id = await show.getAttribute('data-ask-show')
    expect(id).toBe('projects')
    await show.click()
    await expect(page).toHaveURL(new RegExp(`/${locale}(/work)?/?$`), { timeout: 60_000 })
  })

  test('writes the message with the visitor in three steps', async ({ page }) => {
    const project = test.info().project.name
    const locale = localeOf(project)
    await page.goto(`/${locale}/services`, { waitUntil: 'load' })
    const panel = await openPanel(page)
    await panel.locator('[data-tour-branch="client"]').click()
    await panel.locator('[data-ask-message]').click()

    await expect(panel.locator('[data-message-step="what"]')).toBeVisible()
    const what = (await panel.locator('[data-message-quick]').first().textContent())!.trim()
    await panel.locator('[data-message-quick]').first().click()
    await expect(panel.locator('[data-message-step="when"]')).toBeVisible()
    await panel.locator('[data-message-quick]').nth(1).click()
    await expect(panel.locator('[data-message-step="more"]')).toBeVisible()
    await panel.locator('#companion-message-input').fill('It needs a booking page')
    await page.keyboard.press('Enter')

    await expect(panel.locator('[data-message-ready]')).toContainText('It needs a booking page')
    await panel.locator('[data-message-ready] a').click()
    await expect(page).toHaveURL(/\/contact\?/, { timeout: 30_000 })
    const field = page.locator('main:visible textarea[name="message"]')
    await expect(field).toHaveValue(new RegExp(what))
    await expect(field).toHaveValue(/It needs a booking page/)
  })

  test('walks the visitor through the studio, stop by stop', async ({ page }) => {
    const project = test.info().project.name
    test.skip(isPhone(project), 'the walk is tried on the desktop and in calm mode')
    await page.goto(`/${localeOf(project)}`, { waitUntil: 'load' })
    const panel = await openPanel(page)
    await panel.locator('[data-tour-branch="browsing"]').click()
    await panel.locator('[data-ask-walk]').click()

    const sections = { projects: 'featured-work', skills: 'skills', services: 'services', experience: 'experience', contact: 'contact' }
    for (const [stop, id] of Object.entries(sections)) {
      await expect(page.locator(`[data-walk-stop="${stop}"]`)).toBeVisible()
      await expect(page.locator(`#${id}`)).toBeInViewport({ timeout: 20_000 })
      await page.locator('[data-walk-next]').click()
    }
    await expect(panel).toBeHidden()
  })
})
