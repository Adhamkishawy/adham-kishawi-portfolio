import { expect, test } from '@playwright/test'

/**
 * T060 (US4, Principle VIII / FR-021 / Q5): the honesty and empty-state rules
 * end to end, against TWO servers:
 *
 * - the PUBLIC dev server (3100, default baseURL) whose Feature-002
 *   collections stay empty — every dedicated page shows the honest bilingual
 *   EmptyCollectionNotice with the GitHub + contact links, and Home renders no
 *   optional band at all (zero empty sections / headings). These checks guard
 *   themselves: if the local database happens to have published content (e.g.
 *   after a `pnpm seed`), the affected test skips instead of lying.
 *
 * - the ISOLATED admin server (3101, `.wrangler/e2e-state`) seeded by
 *   tests/e2e/admin/seed-e2e.ts — the deterministic fixtures: zero testimonials
 *   (so no `#testimonials`, exactly as the >= 2 gate demands), the NDA case
 *   study with its anonymized label and zero external links, drafts answering
 *   HTTP 404, and the empty-filter reset state.
 *
 * When E2E_BASE_URL points at a deployed preview there are no local servers
 * and no fixtures, so both describes skip themselves.
 */
const LOCAL_URL = process.env.E2E_BASE_URL ?? 'http://localhost:3100'
const SEEDED_URL = 'http://localhost:3101'
const AGAINST_LOCAL = !process.env.E2E_BASE_URL
const AGAINST_SEED = !process.env.E2E_BASE_URL

// ---------------------------------------------------------------------------
// 1. Honest empty states on the unseeded public server (3100).
// ---------------------------------------------------------------------------
test.describe('honest empty states (unseeded collections)', () => {
  test.skip(!AGAINST_LOCAL, 'needs the unseeded local 3100 dev server')
  test.use({ baseURL: LOCAL_URL })

  test('the dedicated pages show the honest notice with GitHub and contact links', async ({
    page,
  }) => {
    // 8 navigations against a cold `next dev` (every route compiles on first
    // hit): the default 60 s test timeout cannot cover the first project's
    // compile pass, so this test gets the extended budget (us3 pattern).
    test.setTimeout(240_000)
    for (const locale of ['en', 'ar'] as const) {
      for (const path of ['/work', '/services', '/faq', '/resume']) {
        await page.goto(`/${locale}${path}`, { timeout: 90_000 })
        const notice = page.locator('[data-empty-collection]')
        if ((await notice.count()) === 0) {
          // This page has published content in the local dev database — the
          // empty state simply does not apply there.
          test.skip(true, `/${locale}${path} has published content on the local server`)
        }
        await expect(notice).toBeVisible()
        // The configured GitHub link (external, hardened) and the mailto: link.
        await expect(notice.locator('a[rel="noopener noreferrer"]')).toBeVisible()
        await expect(notice.locator('a[href^="mailto:"]')).toBeVisible()
        // No invented content sneaks in next to the notice.
        await expect(page.locator('main article')).toHaveCount(0)
      }
    }
  })

  test('Home omits every optional empty band — no empty sections, no empty headings', async ({
    page,
  }) => {
    for (const locale of ['en', 'ar'] as const) {
      await page.goto(`/${locale}`, { timeout: 90_000 })
      const optionalBands = page.locator(
        'main #featured-work, main #services, main #testimonials, main #skills',
      )
      if ((await optionalBands.count()) > 0) {
        test.skip(
          true,
          `/${locale} has eligible published content on the local server — the empty-band omission does not apply`,
        )
      }
      await expect(optionalBands).toHaveCount(0)
      // Zero empty section headings: hero, story teaser, and closing contact
      // band remain as direct <section> children of <main>.
      await expect(page.locator('main > section')).toHaveCount(3)
    }
  })
})

// ---------------------------------------------------------------------------
// 2. Honesty rules on the seeded server (3101) — read-only checks; the
//    DB-mutating check (two quotes published, Home still shows none — the
//    section was removed on 2026-12-16) lives in
//    tests/e2e/admin/us4-testimonials-gate.spec.ts (serial admin workers).
// ---------------------------------------------------------------------------
test.describe('honesty on the seeded server', () => {
  test.skip(!AGAINST_SEED, 'needs the deterministic e2e seed fixtures')
  test.use({ baseURL: SEEDED_URL })

  test('Home renders no testimonials section while zero testimonials are published', async ({
    page,
  }) => {
    // The seed creates 0 testimonials: the >= 2 gate (FR-021) must keep the
    // section absent in BOTH locales — 0 published renders nothing.
    await page.goto('/en', { timeout: 90_000 })
    await expect(page.locator('#testimonials')).toHaveCount(0)
    await page.goto('/ar')
    await expect(page.locator('#testimonials')).toHaveCount(0)
  })

  test('the NDA case study shows the anonymized client and zero external links', async ({
    page,
  }) => {
    await page.goto('/en/work/case-gamma', { timeout: 90_000 })
    const tldr = page.locator('main:visible aside')
    await expect(tldr).toContainText('Confidential fintech client')
    // FR-008: no live/repo buttons at all — nothing dead, nothing identifying.
    await expect(tldr.locator('a[href^="https://"]')).toHaveCount(0)
  })

  test('a draft project slug answers HTTP 404 in both locales', async ({ page }) => {
    for (const path of ['/en/work/draft-secret-work', '/ar/work/draft-secret-work']) {
      const response = await page.goto(path, { timeout: 90_000 })
      expect(response?.status()).toBe(404)
    }
  })

  test('an empty filter combination shows the reset notice with exactly one reset link', async ({
    page,
  }) => {
    // case-alpha is the only client project and it carries the cloudflare
    // skill — client + nextjs matches nothing.
    await page.goto('/en/work?category=client&skill=nextjs', { timeout: 90_000 })
    await expect(page.locator('#empty-filter-heading')).toBeVisible()
    await expect(page.locator('main:visible article')).toHaveCount(0)
    // FR-006: exactly ONE reset action to /en/work (the filter chips keep the
    // other query params, so they must not count).
    await expect(page.locator('main a[href="/en/work"]')).toHaveCount(1)
  })
})
