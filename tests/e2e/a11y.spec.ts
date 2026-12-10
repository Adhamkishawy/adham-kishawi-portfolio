import { expect, test } from '@playwright/test'

import { seedStoredAppearance } from './helpers/appearance'
import { formatViolations, scanSeriousViolations } from './helpers/axe'

// T074 (SC-005): axe on the public pages, both 404s and the admin login, in
// both appearances. 0 serious/critical violations allowed.
//
// Project split: en-desktop/ar-desktop scan the full page set; mobile-360 and
// reduced-motion scan the home pages (their viewport/motion dimensions are
// what matters there — the 404 and Payload-admin pages are covered by desktop).

// Local-admin mode: the deployed Worker answers 404 for /admin, so the admin login is only
// audited against the local dev server (no E2E_BASE_URL).
const DESKTOP_PAGES = process.env.E2E_BASE_URL
  ? (['/en', '/ar', '/en/missing', '/ar/missing'] as const)
  : (['/en', '/ar', '/en/missing', '/ar/missing', '/admin/login'] as const)
const COMPACT_PAGES: readonly string[] = ['/en', '/ar']

const isDesktopProject = () =>
  test.info().project.name === 'en-desktop' || test.info().project.name === 'ar-desktop'

// Payload's own admin markup is out of our control (local-admin mode, T013):
// exclusions there are listed per finding with the rule id + reason.
const ADMIN_EXCLUDES: string[] = []

for (const appearance of ['day', 'night'] as const) {
  for (const path of DESKTOP_PAGES) {
    test(`axe: ${path} (${appearance})`, async ({ page }) => {
      test.setTimeout(120_000) // the Payload admin compiles slowly in dev
      test.skip(
        !isDesktopProject() && !COMPACT_PAGES.includes(path),
        '404/admin pages are scanned on the desktop projects only',
      )

      // Seed data-model.md §3 VisitorPreferences.appearance before any page
      // script: the inline pre-paint script then paints the requested look
      // with no flash. (Payload's admin ignores it — still scanned as-is.)
      await page.addInitScript(seedStoredAppearance, appearance)

      await page.goto(path) // 404s intentionally return 404; the DOM is what matters

      const violations = await scanSeriousViolations(page, {
        exclude: path.startsWith('/admin') ? ADMIN_EXCLUDES : [],
      })
      expect(formatViolations(violations)).toEqual([])
    })
  }
}
