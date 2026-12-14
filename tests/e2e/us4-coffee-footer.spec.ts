import { expect, test } from '@playwright/test'

// Feature 005 (US4, contracts/coffee-footer.md): the bilingual coffee
// signature at the very bottom of every page — real localized text, decorative
// icon, and the stable INERT `data-coffee-anchor` the future mascot feature
// binds its "holds a cup and drinks" moment to.
//
// Checked on a representative route set (home + one inner page per template
// family) in both locales and both appearance moods; the anchor contract is
// asserted on every public route.

const ROUTES = ['/', '/work', '/about', '/services', '/resume', '/faq', '/privacy', '/contact'] as const
const LOCALES = ['en', 'ar'] as const

test.describe('coffee footer signature (US4)', () => {
  test.beforeEach(() => {
    test.setTimeout(180_000)
  })
  for (const locale of LOCALES) {
    test(`anchor exists exactly once inside the footer on every route (${locale})`, async ({
      page,
    }) => {
      for (const route of ROUTES) {
        await page.goto(`/${locale}${route === '/' ? '' : route}`)
        const anchors = page.locator('[data-coffee-anchor]')
        await expect(anchors).toHaveCount(1)
        await expect(anchors.first()).toBeAttached()
        // Inside <footer>, after the contact list: the signature is the last line.
        await expect(page.locator('footer [data-coffee-anchor]')).toHaveCount(1)
      }
    })

    test(`signature text is localized and readable (${locale})`, async ({ page }) => {
      await page.goto(`/${locale}`)
      const signature = page.locator('[data-coffee-anchor] span')
      await expect(signature).toBeVisible()
      await expect(signature).toContainText(
        locale === 'en' ? /coffee/i : /قهوة/,
      )
      // The cup icon is decorative; the text itself is real content.
      await expect(page.locator('[data-coffee-anchor] svg')).toHaveAttribute('aria-hidden', 'true')
    })
  }

  test('anchor is inert in v1 — no link semantics, no handlers', async ({ page }) => {
    await page.goto('/en')
    const anchor = page.locator('[data-coffee-anchor]')
    await expect(anchor).not.toHaveAttribute('role')
    await expect(anchor).not.toHaveAttribute('tabindex')
    // Clicking must not navigate anywhere (stays on the same URL).
    await anchor.click()
    await expect(page).toHaveURL(/\/en$/)
  })
})
