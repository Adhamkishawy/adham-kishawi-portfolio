/* eslint-disable @typescript-eslint/no-require-imports */
// Checks a running production Worker (local or deployed):
//   node scripts/local-checks/server-response.cjs http://localhost:8080
// Next prefetches and caches routes only in production, so `next dev` tests
// cannot show whether a filter still works from the ready-made Work page.
const { chromium } = require('@playwright/test')

const origin = (process.argv[2] ?? 'http://localhost:8080').replace(/\/$/, '')
const PAGES = ['', '/work', '/about', '/services', '/resume', '/faq', '/contact', '/privacy']
let failed = 0
const check = (ok, what) => {
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`)
  if (!ok) failed += 1
}
const params = (page) => new URL(page.url()).searchParams

async function main() {
  for (const locale of ['en', 'ar']) {
    for (const path of PAGES) {
      const res = await fetch(`${origin}/${locale}${path}`)
      await res.arrayBuffer()
      check(
        res.status === 200 && res.headers.get('x-opennext-cache') === 'HIT',
        `/${locale}${path} ready-made (${res.status}, ${res.headers.get('x-opennext-cache')})`,
      )
      check(!res.headers.has('critical-ch'), `/${locale}${path} is asked for once`)
    }
  }
  for (const path of ['/en/with-query/work', '/admin', '/api/users', '/en/nope'])
    check((await fetch(origin + path)).status === 404, `${path} is 404`)

  const browser = await chromium.launch()
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } })
  const errors = []
  page.on('pageerror', (error) => errors.push(error.message))

  await page.goto(`${origin}/en/work`, { waitUntil: 'networkidle' })
  const all = await page.locator('.work-prints > li').count()
  const filter = page.locator('nav a.filter-link[href*="category="]')
  for (let i = 0; i < (await filter.count()); i += 1) {
    const link = page.locator('nav a.filter-link[href*="category="]').nth(i)
    const label = (await link.textContent()).trim()
    await link.click()
    await page.waitForURL(/category=/)
    await page.locator('a.filter-link[aria-current="true"]', { hasText: label }).waitFor({ timeout: 10_000 }).then(
      () => check(true, `filter "${label}" is marked after a click`),
      () => check(false, `filter "${label}" is marked after a click`),
    )
    const shown = await page.locator('.work-prints > li').count()
    const url = page.url()
    await page.reload({ waitUntil: 'networkidle' })
    check((await page.locator('.work-prints > li').count()) === shown, `filter "${label}" lists the same ${shown} as the server (${new URL(url).search})`)
    await page.locator('nav a.filter-link').first().click()
    await page.waitForURL((u) => !u.searchParams.has('category'))
    await page.waitForFunction((n) => document.querySelectorAll('.work-prints > li').length === n, all, { timeout: 10_000 }).then(
      () => check(true, 'all projects return'),
      () => check(false, 'all projects return'),
    )
  }

  // Contact first, so its ready-made copy is already in the browser's own cache.
  await page.goto(`${origin}/en/contact`, { waitUntil: 'networkidle' })
  check((await page.locator('textarea[name="message"]').inputValue()) === '', 'contact opens with an empty message')
  await page.goto(`${origin}/en/services`, { waitUntil: 'networkidle' })
  await page.locator('a[href*="/contact?"]').first().click()
  await page.waitForURL(/\/contact\?/)
  const wanted = params(page).get('message')
  const area = page.locator('textarea[name="message"]')
  await area.waitFor()
  check(wanted && (await area.inputValue()) === wanted, 'a service opens contact with its message written')
  await page.goto(`${origin}/ar/faq?q=${encodeURIComponent('zzzz')}`, { waitUntil: 'networkidle' })
  check((await page.locator('input[name="q"]').inputValue()) === 'zzzz', 'a question reaches the FAQ search')
  check(errors.length === 0, `no page errors ${errors.slice(0, 3).join(' | ')}`)
  await browser.close()
  if (failed) {
    console.error(`${failed} failed`)
    process.exit(1)
  }
}
main().catch((error) => {
  console.error(error)
  process.exit(1)
})
