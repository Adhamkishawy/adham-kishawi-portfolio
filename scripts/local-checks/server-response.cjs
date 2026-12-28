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
  const plain = await (await browser.newContext({ javaScriptEnabled: false })).newPage()
  const errors = []
  page.on('pageerror', (error) => errors.push(error.message))

  const items = page.locator('.work-prints > li')
  const filters = page.locator('nav a.filter-link[href*="category="]')
  const listed = (n) =>
    page.waitForFunction((k) => document.querySelectorAll('.work-prints > li').length === k, n, { timeout: 10_000 }).then(() => true, () => false)
  const openWork = async () => {
    await page.goto(`${origin}/en/work`, { waitUntil: 'load' })
    await page.waitForTimeout(1500)
  }
  await openWork()
  const all = await items.count()
  const hrefs = await filters.evaluateAll((links) => links.map((a) => a.getAttribute('href')))
  let shared = 0
  for (const href of hrefs) {
    // What the server says, without JavaScript's help.
    await plain.goto(origin + href, { waitUntil: 'domcontentloaded' })
    const want = await plain.locator('.work-prints > li').count()
    shared += want
    for (const ready of [false, true]) {
      await openWork()
      const link = page.locator(`nav a.filter-link[href="${href}"]`)
      if (ready) {
        // In view long enough for Next to fetch it before the click.
        await link.scrollIntoViewIfNeeded()
        await page.waitForTimeout(1500)
      }
      const label = (await link.textContent()).trim()
      await link.click()
      const how = `${href} ${ready ? 'prefetched' : 'clicked at once'}`
      const marked = await page
        .waitForFunction(
          (text) => [...document.querySelectorAll('a.filter-link[aria-current="true"]')].some((a) => a.textContent.trim() === text),
          label,
          { timeout: 10_000 },
        )
        .then(() => true, () => false)
      check(marked, `${how}: marked`)
      check(await listed(want), `${how}: lists ${want} of ${all}`)
      await page.locator('nav a.filter-link').first().click()
      check(await listed(all), `${how}: "all" brings back ${all}`)
    }
  }

  // Every project has one category; a category may be empty.
  check(all > 0 && shared === all, `the filters share out all ${all} projects (${shared})`)

  // Contact first, so its ready-made copy is already in the browser's own cache.
  await page.goto(`${origin}/en/contact`, { waitUntil: 'load' })
  const area = page.locator('textarea[name="message"]')
  check((await area.inputValue()) === '', 'contact opens with an empty message')
  for (const ready of [false, true]) {
    await page.goto(`${origin}/en/services`, { waitUntil: 'load' })
    await page.waitForTimeout(1500)
    const link = page.locator('a[href*="/contact?"]').first()
    if (ready) {
      await link.scrollIntoViewIfNeeded()
      await page.waitForTimeout(1500)
    }
    await link.click()
    await page.waitForURL(/\/contact\?/)
    // The form trims what the link carries.
    const wanted = params(page).get('message')?.trim()
    const filled = await page
      .waitForFunction((text) => document.querySelector('textarea[name="message"]')?.value === text, wanted, { timeout: 10_000 })
      .then(() => true, () => false)
    check(Boolean(wanted) && filled, `a service opens contact with its message written${ready ? ' (prefetched)' : ''}`)
  }
  await page.goto(`${origin}/ar/faq?q=${encodeURIComponent('zzzz')}`, { waitUntil: 'load' })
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
