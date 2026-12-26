import { expect, test } from '@playwright/test'

/**
 * T028 (US1): the Home overview, the combinable zero-JS Work filters, and the
 * 9-part Case Study detail — in English and Egyptian Arabic (RTL).
 *
 * These tests run against the ISOLATED e2e server (port 3101, Miniflare state
 * `.wrangler/e2e-state`) booted by Playwright's admin webServer, because that
 * is the only server seeded with the deterministic public fixtures from
 * tests/e2e/admin/seed-e2e.ts (3 published featured projects + skills +
 * about-profile + 1 draft). The public 3100 server has no seeded projects.
 *
 * When E2E_BASE_URL points at a deployed preview there are no fixtures (and
 * the Worker's notFound() status behaviour is a recorded known issue), so the
 * fixture-specific describes skip themselves; only the fixture-free checks run.
 */
const BASE_URL = process.env.E2E_BASE_URL ?? 'http://localhost:3101'
const AGAINST_SEED = !process.env.E2E_BASE_URL

test.use({ baseURL: BASE_URL })

// ---------------------------------------------------------------------------
// 0. Fixture-free: the language switch carries the active query (SC-004).
//    This depends only on searchParams, never on seeded data.
// ---------------------------------------------------------------------------
test.describe('filtered Work language switch', () => {
  test('the switch href preserves category and skill', async ({ page }) => {
    await page.goto('/en/work?category=product&skill=nextjs', { timeout: 90_000 })
    await expect(page.locator('header a[hreflang="ar"]')).toHaveAttribute(
      'href',
      '/ar/work?category=product&skill=nextjs',
    )
  })
})

// ---------------------------------------------------------------------------
// 0b. Work cards (2026-12-16 redesign): a clean screenshot on top, every word
//     below it on the paper surface, one stretched link per card. Data-free:
//     it checks whatever published projects the server has (none = skip).
// ---------------------------------------------------------------------------
test.describe('Work index cards', () => {
  for (const locale of ['en', 'ar'] as const) {
    test(`cards keep text off the screenshot and stay one link (${locale})`, async ({ page }) => {
      await page.goto(`/${locale}/work`, { timeout: 90_000 })
      const cards = page.locator('main article[data-project-card]')
      const count = await cards.count()
      test.skip(count === 0, 'no published projects on this server')

      for (let i = 0; i < count; i += 1) {
        const card = cards.nth(i)
        const slug = await card.getAttribute('data-project-card')

        // Exactly one link per card, to its case study; its name is the title.
        const links = card.locator('a')
        await expect(links).toHaveCount(1)
        await expect(links.first()).toHaveAttribute('href', `/${locale}/work/${slug}`)
        await expect(card.getByRole('heading', { level: 2 })).toHaveText(
          (await links.first().textContent())!.trim(),
        )

        // The title is never truncated with an ellipsis.
        const overflow = await card
          .getByRole('heading', { level: 2 })
          .evaluate((el) => getComputedStyle(el).textOverflow)
        expect(overflow).not.toBe('ellipsis')

        // The media frame is LTR (never mirrored) and no text sits on top of it.
        const frame = card.locator(':scope > div[dir="ltr"]')
        await expect(frame).toHaveCount(1)
        const frameBox = (await frame.boundingBox())!
        const textBoxes = await card
          .locator('h2, p, li, a')
          .evaluateAll((els) => els.map((el) => el.getBoundingClientRect().toJSON()))
        for (const box of textBoxes) {
          const overlaps =
            box.x < frameBox.x + frameBox.width - 1 &&
            frameBox.x < box.x + box.width - 1 &&
            box.y < frameBox.y + frameBox.height - 1 &&
            frameBox.y < box.y + box.height - 1
          expect(overlaps).toBe(false)
        }
      }
    })
  }
})

// ---------------------------------------------------------------------------
// 1. Home overview (FR-002): positioning, availability, CTAs, intent links,
//    featured projects, grouped skills, contact band.
// ---------------------------------------------------------------------------
/** The hero's availability `role="status"` (same scope as us1-studio-hero). */
function heroStatus(page: import('@playwright/test').Page) {
  return page.locator('main:visible [data-studio-hero]').getByRole('status')
}

test.describe('Home overview', () => {
  test.skip(!AGAINST_SEED, 'needs the deterministic e2e seed fixtures')

  test('renders positioning, availability, CTAs, featured work, skills and contact in English', async ({
    page,
  }) => {
    await page.goto('/en')

    // His name on the house wall, and under it the positioning headline from
    // the seeded about-profile (feature 010).
    await expect(page.locator('main h1')).toHaveAccessibleName('Adham Kishawi')
    await expect(page.locator('.hero-does')).toHaveText(
      'Web developer crafting fast, bilingual websites',
    )

    // Availability badge from SiteSettings, scoped to the hero: Next's dev
    // indicator sits outside main, and the contact station's copy-email button
    // keeps its own empty polite live region (7b0567c).
    await expect(heroStatus(page)).toContainText(
      'Available for new work',
    )

    // Two primary CTAs: hiring → featured work, client → contact band.
    await expect(
      page.locator('main a[href="#featured-work"]', { hasText: 'For hiring teams' }),
    ).toBeVisible()
    await expect(
      page.locator('main a[href="#contact"]', { hasText: 'Start a project' }),
    ).toBeVisible()

    // Plain intent links (Round 1 de-duplicated primary CTAs: secondary nav leads to Services, About, Resume).
    await expect(page.locator('main nav a[href="/en/services"]')).toBeVisible()
    // The browsing intent deep-links to the illustrated story (7b0567c).
    await expect(page.locator('main nav a[href="/en/about#studio-story"]')).toBeVisible()
    await expect(page.locator('main nav a[href="/en/resume"]')).toBeVisible()

    // Up to 3 featured case studies, linked to their detail pages.
    await expect(page.locator('#featured-work article')).toHaveCount(3)
    for (const slug of ['case-alpha', 'case-beta', 'case-gamma']) {
      await expect(page.locator(`#featured-work a[href="/en/work/${slug}"]`)).toHaveCount(1)
    }
    await expect(
      page.locator('#featured-work a[href="/en/work"]', { hasText: /^All work \(\d+\)$/ }),
    ).toBeVisible()

    // The bookcase: one book per skill, grouped, each a link to its work.
    await expect(page.locator('#skills').getByRole('list', { name: 'Frontend' })).toBeVisible()
    await expect(page.locator('#skills a[href="/en/work?skill=nextjs"]')).toBeVisible()
    await expect(page.locator('#skills a[href="/en/work?skill=cloudflare"]')).toBeVisible()

    // Closing contact band.
    await expect(page.locator('#contact a[href^="mailto:"]')).toBeVisible()
  })

  test('renders the Arabic overview RTL with localized content', async ({ page }) => {
    await page.goto('/ar')

    await expect(page.locator('html')).toHaveAttribute('dir', 'rtl')
    await expect(page.locator('.hero-does')).toHaveText('مطور ويب بيبني مواقع سريعة وبلغتين')
    await expect(heroStatus(page)).toContainText('متاح لشغل جديد')
    await expect(page.locator('#featured-work article')).toHaveCount(3)
    await expect(page.locator('#skills a[href="/ar/work?skill=nextjs"]')).toBeVisible()
    await expect(page.locator('#contact a[href^="mailto:"]')).toBeVisible()
  })
})

// ---------------------------------------------------------------------------
// 2. Work index (FR-004/005/006): combinable filters, shareable URLs,
//    empty-filter reset, language switch preserving the query.
// ---------------------------------------------------------------------------
test.describe('Work filters', () => {
  test.skip(!AGAINST_SEED, 'needs the deterministic e2e seed fixtures')

  test('combines one category AND one skill in the URL', async ({ page }) => {
    await page.goto('/en/work?category=product&skill=nextjs')

    // Only case-beta is a product with the nextjs skill.
    await expect(page.locator('main:visible article')).toHaveCount(1)
    await expect(page.locator('main:visible article a[href="/en/work/case-beta"]').first()).toBeVisible()
    await expect(page.getByRole('heading', { level: 1 })).toHaveAccessibleName('Work')

    // The skill alone shows beta too.
    await page.goto('/en/work?skill=nextjs')
    await expect(page.locator('main article')).toHaveCount(1)
  })

  test('an empty combination shows the bilingual reset state', async ({ page }) => {
    // case-alpha is the only client project and it has the cloudflare skill.
    await page.goto('/en/work?category=client&skill=nextjs')

    await expect(page.locator('main article')).toHaveCount(0)
    await expect(page.locator('#empty-filter-heading')).toHaveText('Nothing matches these filters')

    const reset = page.locator('main a[href="/en/work"]', { hasText: 'Clear filters' })
    await expect(reset).toBeVisible()
    await reset.click()
    // Generous timeout: the post-click navigation rides the 3101 dev server,
    // which can be compiling other routes under a parallel full-suite run —
    // the default 5 s expect timeout flaked there (T041).
    await expect(page).toHaveURL(/\/en\/work$/, { timeout: 30_000 })
    await expect(page.locator('main article')).toHaveCount(3)
  })

  test('switching language preserves the active filters and results (SC-004)', async ({
    page,
  }) => {
    await page.goto('/en/work?category=product&skill=nextjs')

    const switchLink = page.locator('header a[hreflang="ar"]')
    await expect(switchLink).toHaveAttribute('href', '/ar/work?category=product&skill=nextjs')

    await switchLink.click()
    await expect(page).toHaveURL('/ar/work?category=product&skill=nextjs')
    await expect(page.locator('html')).toHaveAttribute('dir', 'rtl')
    await expect(page.locator('main article')).toHaveCount(1)
  })
})

test.describe('Work filters without JavaScript', () => {
  test.skip(!AGAINST_SEED, 'needs the deterministic e2e seed fixtures')
  test.use({ javaScriptEnabled: false })

  test('filtering is plain navigation (FR-003)', async ({ page }) => {
    await page.goto('/en/work?category=client&skill=nextjs')
    await expect(page.locator('#empty-filter-heading')).toBeVisible()

    // Clicking the product chip keeps the skill filter.
    await page.locator('main nav a', { hasText: 'Product' }).click()
    await expect(page).toHaveURL('/en/work?category=product&skill=nextjs')
    await expect(page.locator('main article a[href="/en/work/case-beta"]').first()).toBeVisible()

    // Switching skill while category=product is active preserves both filters.
    await page.locator('main nav a', { hasText: 'TypeScript' }).click()
    await expect(page).toHaveURL('/en/work?category=product&skill=typescript')

    // Clearing categories keeps only the skill filter.
    await page.locator('main nav a', { hasText: 'All categories' }).click()
    await expect(page).toHaveURL('/en/work?skill=typescript')
  })
})

test.describe('site menu without JavaScript', () => {
  test.use({ javaScriptEnabled: false, viewport: { width: 390, height: 844 } })

  for (const locale of ['en', 'ar'] as const) {
    test(`a phone still reaches every page (FR-003, ${locale})`, async ({ page }) => {
      await page.goto(`/${locale}`)
      await expect(page.locator('[data-mobile-menu-toggle]')).toBeHidden()
      const links = page.locator('header .nojs-nav a')
      await expect(links).toHaveCount(5)
      for (const path of ['work', 'about', 'services', 'resume', 'contact']) {
        await expect(page.locator(`header .nojs-nav a[href="/${locale}/${path}"]`)).toBeVisible()
      }
      expect((await links.first().boundingBox())!.height).toBeGreaterThanOrEqual(44)
      await links.first().click()
      await expect(page).toHaveURL(`/${locale}/work`)
    })
  }
})

// ---------------------------------------------------------------------------
// 3. Skill chips navigate to /work pre-filtered (FR-016).
// ---------------------------------------------------------------------------
test.describe('skill chip navigation', () => {
  test.skip(!AGAINST_SEED, 'needs the deterministic e2e seed fixtures')

  test('a Home skill book leads to the Work index pre-filtered', async ({ page }) => {
    test.setTimeout(90_000)
    await page.goto('/en')
    await expect(page.locator('.case[data-ready]')).toHaveCount(1, { timeout: 30_000 })
    await page.locator('#skills a[href="/en/work?skill=nextjs"]').click()
    await page.getByRole('dialog').getByRole('link', { name: 'All the work done with it' }).click()

    await expect(page).toHaveURL('/en/work?skill=nextjs', { timeout: 45_000 })
    await expect(page.locator('main:visible article a[href="/en/work/case-beta"]').first()).toBeVisible()
  })

  test('a Case Study stack chip opens the Work index pre-filtered', async ({ page }) => {
    test.setTimeout(90_000)
    await page.goto('/en/work/case-beta')
    await page.locator('main:visible a[href="/en/work?skill=typescript"]').first().click()

    await expect(page).toHaveURL('/en/work?skill=typescript', { timeout: 45_000 })
    await expect(page.locator('main:visible article a[href="/en/work/case-beta"]').first()).toBeVisible()
  })
})

// ---------------------------------------------------------------------------
// 4. Case Study detail (FR-007/008): the fixed 9-part template, mixed
//    direction in Arabic, language switch on the same slug, prev/next.
// ---------------------------------------------------------------------------
test.describe('Case Study detail', () => {
  test.skip(!AGAINST_SEED, 'needs the deterministic e2e seed fixtures')

  test('renders all nine parts in English', async ({ page }) => {
    await page.route('**/images/e2e/**', (route) =>
      route.fulfill({
        status: 200,
        contentType: 'image/svg+xml',
        body: '<svg xmlns="http://www.w3.org/2000/svg" width="400" height="200"><rect width="400" height="200" fill="#ccc"/></svg>',
      }),
    )
    await page.goto('/en/work/case-beta')

    await expect(page.locator('main h1')).toContainText('Beta — bilingual docs platform')

    // 1. TL;DR card: facts, stack, links, metrics.
    const tldr = page.locator('aside[aria-labelledby="case-tldr-heading"]')
    await expect(tldr).toBeVisible()
    await expect(tldr).toContainText('Beta Labs (e2e fixture)')
    await expect(tldr).toContainText('10 weeks')
    await expect(tldr).toContainText('Full-stack developer')
    await expect(tldr.locator('a[href="https://example.com/beta-live"]')).toBeVisible()
    await expect(tldr.locator('a[href="https://github.com/example/beta-repo"]')).toBeVisible()
    await expect(tldr).toContainText('4.1s → 1.3s')
    await expect(tldr).toContainText('Mobile LCP')

    // 2–3. Required narrative sections.
    await expect(page.locator('h2', { hasText: 'Context & problem' })).toBeVisible()
    await expect(page.locator('h2', { hasText: 'My role' })).toBeVisible()

    // 4. Key decisions + diagram (in a dir="ltr" container, never mirrored).
    await expect(page.locator('h2', { hasText: 'Key decisions' })).toBeVisible()
    await expect(page.locator('li', { hasText: 'Server components only' }).first()).toBeVisible()
    await expect(
      page.locator('div[dir="ltr"] img[src="/images/e2e/beta-diagram.svg"]'),
    ).toBeVisible()

    // 5. The hard part with an LTR <pre><code> snippet.
    await expect(page.locator('h2', { hasText: 'The hard part' })).toBeVisible()
    await expect(page.locator('pre[dir="ltr"] code')).toContainText("locale === 'ar'")

    // 6–7. Outcome and learnings.
    await expect(page.locator('h2', { hasText: 'Outcome' }).first()).toBeVisible()
    await expect(page.locator('h2', { hasText: 'What I learned' })).toBeVisible()

    // 8. Annotated visuals: the image doubles as the cover, so it shows once
    // (up top); the muted controls video stays in the visuals section.
    await expect(page.locator('main img[src="/images/e2e/beta-home.png"]')).toHaveCount(1)
    await expect(page.locator('main img[src="/images/e2e/beta-home.png"]')).toBeVisible()
    await expect(
      page.locator('video[controls][muted][playsinline][src="/videos/e2e/beta-rtl.mp4"]'),
    ).toBeVisible()

    // 9. Prev/next navigation + the contact CTA.
    await expect(page.locator('nav a[href="/en/work/case-alpha"]')).toBeVisible()
    await expect(page.locator('nav a[href="/en/work/case-gamma"]')).toBeVisible()
    await expect(page.locator('#contact a[href^="mailto:"]')).toBeVisible()
  })

  test('renders the Arabic study RTL with isolated LTR runs (FR-022/023)', async ({ page }) => {
    await page.goto('/ar/work/case-beta')

    await expect(page.locator('html')).toHaveAttribute('dir', 'rtl')
    await expect(page.locator('main h1')).toContainText('بيتا — منصة توثيق بلغتين')

    // Mixed-direction metric values stay LTR inside the Arabic page.
    await expect(page.locator('aside[aria-labelledby="case-tldr-heading"] bdi[dir="ltr"]', { hasText: '4.1s' })).toContainText(
      '4.1s → 1.3s',
    )
    // Code stays LTR and untranslated.
    await expect(page.locator('pre[dir="ltr"] code')).toContainText("locale === 'ar'")
    // All nine parts are present in Arabic too.
    for (const heading of [
      'الزبدة',
      'السياق والمشكلة',
      'دوري في المشروع',
      'أهم القرارات',
      'أصعب جزء',
      'النتيجة',
      'اتعلمت إيه',
      'صور من المشروع',
    ]) {
      await expect(page.locator('h2').filter({ hasText: heading }).first()).toBeVisible()
    }
  })

  test('the language switch stays on the same case study (FR-009)', async ({ page }) => {
    await page.goto('/en/work/case-beta')

    const toArabic = page.locator('header a[hreflang="ar"]')
    await expect(toArabic).toHaveAttribute('href', '/ar/work/case-beta')
    await toArabic.click()
    await expect(page).toHaveURL('/ar/work/case-beta')

    const toEnglish = page.locator('header a[hreflang="en"]')
    await expect(toEnglish).toHaveAttribute('href', '/en/work/case-beta')
    await toEnglish.click()
    await expect(page).toHaveURL('/en/work/case-beta')
  })

  test('prev/next navigation walks the published studies in order', async ({ page }) => {
    test.setTimeout(90_000)
    await page.goto('/en/work/case-beta')
    await page.locator('nav a[href="/en/work/case-gamma"]').click()

    await expect(page).toHaveURL('/en/work/case-gamma', { timeout: 45_000 })
    await expect(page.getByRole('heading', { level: 1 })).toContainText(
      'Gamma — fintech dashboard (NDA)',
    )

    // NDA study: anonymized client label, no dead link buttons (FR-008).
    const tldr = page.locator('main:visible aside')
    await expect(tldr).toContainText('Confidential fintech client')
    await expect(tldr.locator('a[href^="https://"]')).toHaveCount(0)
  })
})

// ---------------------------------------------------------------------------
// 5. Draft isolation (FR-009, SC-005): drafts and unknown slugs answer the
//    localized 404 with a real HTTP status.
// ---------------------------------------------------------------------------
test.describe('draft and unknown slugs', () => {
  test.skip(!AGAINST_SEED, 'needs the deterministic e2e seed fixtures')

  for (const [name, path] of [
    ['unpublished draft', '/en/work/draft-secret-work'],
    ['unknown slug', '/en/work/does-not-exist'],
  ] as const) {
    test(`${name} answers HTTP 404`, async ({ page }) => {
      const response = await page.goto(path)
      expect(response?.status()).toBe(404)
      await expect(page.locator('main h1')).toHaveAccessibleName('Page not found')
    })
  }

  test('an unknown Arabic slug answers the localized Arabic 404', async ({ page }) => {
    const response = await page.goto('/ar/work/does-not-exist')
    expect(response?.status()).toBe(404)
    await expect(page.locator('main h1')).toHaveAccessibleName('الصفحة دي مش موجودة')
  })
})
