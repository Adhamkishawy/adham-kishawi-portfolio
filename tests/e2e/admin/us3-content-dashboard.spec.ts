import { expect, test, type Page } from '@playwright/test'

import { login } from '../helpers/login'

/**
 * T056/T058 (US3): the content dashboard end to end on the isolated 3101 admin
 * server (fake owner from tests/e2e/admin/fixtures.ts). The whole authoring
 * lifecycle runs through the REAL admin UI and then checks the public pages:
 *
 *   draft (EN-only) → public 404 → blocked publish naming Arabic →
 *   complete Arabic + featured + sortOrder → live on /en/work, /en/work/<slug>
 *   and /ar/work/<slug> within 60 s → delete so the next suite starts clean.
 *
 * The file runs under BOTH admin-en and admin-ar against the SAME server, so
 * every label is matched with an EN|AR regex (like us2-settings.spec.ts) and
 * the language-switch test always restores preferredAdminLanguage to 'en'.
 * 300 s (not us2's 180 s): the first test absorbs the admin's cold `next dev`
 * compile on the freshly booted 3101 server (run with --workers=1 so the two
 * projects never compile it simultaneously).
 */
test.setTimeout(300_000)

/** A unique suffix so a stale cache can never satisfy an assertion by accident. */
const unique = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`

/** Click Save (Payload's single Save button on collection/global edit views). */
async function clickSave(page: Page) {
  await page.getByRole('button', { name: /^(Save|حفظ)$/ }).first().click()
}

/** Pick an option in a Payload React Select field (options render in a portal). */
async function chooseOption(page: Page, fieldSelector: string, name: RegExp) {
  await page.locator(`${fieldSelector} .rs__control`).click()
  await page.getByRole('option', { name }).click()
}

/** Click Save and wait for the successful (non-GET, ok) users API response. */
async function saveAccount(page: Page) {
  const saved = page.waitForResponse(
    (r) =>
      new URL(r.url()).pathname.startsWith('/api/users/') &&
      r.request().method() !== 'GET' &&
      r.ok(),
    { timeout: 60_000 },
  )
  await clickSave(page)
  await saved
}

/** The bilingual Project fields the publish gate requires in both languages. */
const PROJECT_BILINGUAL_FIELDS = [
  'title',
  'summary',
  'outcomeHeadline',
  'clientOrContext',
  'duration',
  'role',
  'teamSize',
  'contextProblem',
  'roleAndAi',
  'outcome',
] as const

test('the dashboard lists all 8 portfolio collections and both content globals', async ({ page }) => {
  await login(page)
  await page.goto('/admin')

  for (const slug of [
    'skill-groups',
    'skills',
    'projects',
    'timeline-entries',
    'services',
    'process-steps',
    'testimonials',
    'faq-entries',
  ]) {
    await expect(page.locator(`a[href="/admin/collections/${slug}"]`).first()).toBeVisible()
  }
  await expect(page.locator('a[href="/admin/globals/about-profile"]').first()).toBeVisible()
  await expect(page.locator('a[href="/admin/globals/privacy-policy"]').first()).toBeVisible()
})

test('switching the admin language flips dir=rtl with Arabic labels, then back', async ({ page }) => {
  await login(page)

  // To Arabic: the Users afterChange hook re-syncs the -lng cookie, so a full
  // load re-renders the admin RTL (Payload renders the attribute uppercase).
  await page.goto('/admin/account')
  await chooseOption(page, '#field-preferredAdminLanguage', /^العربية$|^Arabic$/)
  await saveAccount(page)
  await page.goto('/admin')
  await expect(page.locator('html')).toHaveAttribute('dir', /rtl/i)
  // One Feature 002 collection shows its Arabic label in the nav.
  await expect(page.locator('a[href="/admin/collections/services"]').first()).toContainText(
    /الخدمات/,
  )

  // ...and back to English, so sibling suites (and admin-ar re-runs) keep
  // starting from the seeded EN preference.
  await page.goto('/admin/account')
  await chooseOption(page, '#field-preferredAdminLanguage', /^English$|الإنجليزية$/)
  await saveAccount(page)
  await page.goto('/admin')
  await expect(page.locator('html')).toHaveAttribute('dir', /ltr/i)
})

test('a project picture is uploaded from the dashboard, made web-ready and served to visitors', async ({
  page,
  browser,
}) => {
  // Without the verified session nobody can store a file.
  const stranger = await browser.newContext()
  const refused = await stranger.request.post(`${process.env.E2E_ADMIN_BASE_URL ?? 'http://localhost:3101'}/api/projects/picture`, {
    headers: { 'content-type': 'image/webp' },
    data: Buffer.from('RIFF0000WEBPVP8 0000'),
  })
  expect(refused.status()).toBe(403)

  await login(page)
  await page.goto('/admin/collections/projects/create')
  await expect(page.locator('#field-slug')).toBeVisible({ timeout: 30_000 })
  await page.getByRole('button', { name: /^(Add Visual|أضف عنصر بصري|إضافة عنصر بصري)$/ }).click()
  const stored = page.waitForResponse(
    (r) => new URL(r.url()).pathname === '/api/projects/picture' && r.request().method() === 'POST',
    { timeout: 60_000 },
  )
  // A 1200 px JPEG goes in…
  await page.locator('#field-visuals input[type="file"]').setInputFiles('public/og-studio.jpg')
  const response = await stored
  expect(response.status()).toBe(200)
  const { src } = (await response.json()) as { src: string }
  expect(src).toMatch(/^\/media\/[0-9a-f]{40}\.webp$/)
  await expect(page.locator(`#field-visuals input[value="${src}"]`)).toBeVisible()
  await expect(page.locator(`#field-visuals img[src="${src}"]`)).toBeVisible()

  // …and visitors get a cached WebP; made-up names get nothing.
  const picture = await stranger.request.get(new URL(src, page.url()).href)
  expect(picture.status()).toBe(200)
  expect(picture.headers()['content-type']).toBe('image/webp')
  expect(picture.headers()['cache-control']).toContain('immutable')
  expect((await stranger.request.get(new URL('/media/nothing.webp', page.url()).href)).status()).toBe(404)
  await stranger.close()
})

test('a project goes draft (public 404) → blocked publish → published and live in both locales', async ({
  page,
}) => {
  await login(page)
  const slug = `e2e-gate-${unique()}`
  const titleEn = `E2E gate project ${slug}`
  const titleAr = `مشروع البوابة ${slug}`

  // --- 1. Create an EN-only draft (status defaults to 'draft'). ---
  await page.goto('/admin/collections/projects/create')
  await expect(page.locator('#field-slug')).toBeVisible({ timeout: 30_000 })
  await page.locator('#field-slug').fill(slug)
  await chooseOption(page, '#field-category', /^Client work$|شغل عملاء/)
  await page.locator('#field-title__en').fill(titleEn)
  await page.locator('#field-summary__en').fill('A draft summary in English only.')
  await page.locator('#field-outcomeHeadline__en').fill('Draft outcome headline.')
  await page.locator('#field-clientOrContext__en').fill('E2E fixture client')
  await page.locator('#field-year').fill('2026')
  await page.locator('#field-duration__en').fill('2 weeks')
  await page.locator('#field-role__en').fill('Solo web developer')
  await page.locator('#field-teamSize__en').fill('1 developer')
  await page.locator('#field-contextProblem__en').fill('Draft context and problem.')
  await page.locator('#field-roleAndAi__en').fill('Draft role and the AI part.')
  await page.locator('#field-outcome__en').fill('Draft outcome.')

  const created = page.waitForResponse(
    (r) =>
      new URL(r.url()).pathname === '/api/projects' &&
      r.request().method() === 'POST' &&
      r.ok(),
    { timeout: 60_000 },
  )
  await clickSave(page)
  const createdResponse = await created
  const { doc } = (await createdResponse.json()) as { doc: { id: number } }
  const id = doc.id
  expect(id).toBeGreaterThan(0)

  // --- 2. The draft is saved but stays hidden: public detail 404s (FR-018). ---
  const missing = await page.goto(`/en/work/${slug}`)
  expect(missing?.status()).toBe(404)

  // --- 3. Publishing with Arabic missing is BLOCKED and names Arabic (FR-011). ---
  await page.goto(`/admin/collections/projects/${id}`)
  await expect(page.locator('#field-slug')).toBeVisible({ timeout: 30_000 })
  await chooseOption(page, '#field-status', /^Published$|منشور/)
  const blocked = page.waitForResponse(
    (r) =>
      new URL(r.url()).pathname === `/api/projects/${id}` &&
      r.request().method() === 'PATCH',
    { timeout: 60_000 },
  )
  await clickSave(page)
  const blockedResponse = await blocked
  const blockedBody = (await blockedResponse.text().catch(() => '')).slice(0, 300)
  expect(blockedResponse.status(), blockedBody).toBe(400)
  await expect(page.getByText(/Add the Arabic text too|اكتب النص العربي/).first()).toBeVisible({
    timeout: 10_000,
  })
  // Still on the edit view — nothing was published.
  await expect(page).toHaveURL(new RegExp(`/admin/collections/projects/${id}$`), {
    timeout: 30_000,
  })

  // --- 4. Complete the Arabic half, feature it and pin it first (sortOrder). ---
  const arabic: Record<string, string> = {
    title: titleAr,
    summary: 'ملخص عربي لمشروع البوابة.',
    outcomeHeadline: 'عنوان النتيجة عربي.',
    clientOrContext: 'عميل بيانات الاختبار',
    duration: 'أسبوعان',
    role: 'مطور ويب مستقل',
    teamSize: 'مطور واحد',
    contextProblem: 'السياق والمشكلة بالعربي.',
    roleAndAi: 'دوري ودور الذكاء الاصطناعي بالعربي.',
    outcome: 'النتيجة بالعربي.',
  }
  for (const field of PROJECT_BILINGUAL_FIELDS) {
    await page.locator(`#field-${field}__ar`).fill(arabic[field]!)
  }
  // The form still holds "Published" from the blocked attempt; re-assert it
  // idempotently so a UI reset can never silently downgrade the save.
  await chooseOption(page, '#field-status', /^Published$|منشور/)
  await page.locator('#field-featured').check()
  await page.locator('#field-sortOrder').fill('-10')

  const published = page.waitForResponse(
    (r) =>
      new URL(r.url()).pathname === `/api/projects/${id}` &&
      r.request().method() === 'PATCH',
    { timeout: 60_000 },
  )
  await clickSave(page)
  const publishedResponse = await published
  const publishedBody = (await publishedResponse.text().catch(() => '')).slice(0, 300)
  expect(publishedResponse.status(), publishedBody).toBe(200)

  // --- 5. Live within 60 s: the Work index lists it FIRST (sortOrder -10) and
  // both localized detail pages render (the save dropped the projects tag). ---
  await expect(async () => {
    await page.goto('/en/work')
    await expect(page.locator(`main a[href$="/work/${slug}"]`).first()).toBeVisible()
  }).toPass({ timeout: 60_000 })
  await expect(page.locator('main article').first()).toContainText(titleEn)

  await expect(async () => {
    await page.goto(`/en/work/${slug}`)
    await expect(page.locator('main')).toContainText(titleEn)
  }).toPass({ timeout: 60_000 })

  await expect(async () => {
    await page.goto(`/ar/work/${slug}`)
    await expect(page.locator('main')).toContainText(titleAr)
  }).toPass({ timeout: 60_000 })

  // --- 6. Clean up: delete through the REST API from the browser (the admin
  // session cookies ride along) so the next suite starts from the seed. ---
  const deleteStatus = await page.evaluate(async (projectId: number) => {
    const response = await fetch(`/api/projects/${projectId}?depth=0`, {
      method: 'DELETE',
    })
    return response.status
  }, id)
  expect(deleteStatus).toBe(200)
})
