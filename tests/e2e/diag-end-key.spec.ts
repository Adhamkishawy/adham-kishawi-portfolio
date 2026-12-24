import { expect, test, type Browser } from '@playwright/test'

/**
 * Diagnostic only (skipped unless DIAG_COMPANION): why does `End` stop
 * scrolling the home page after PageDown (us6 "anchor links and keyboard
 * scrolling")? Replays the steps with and without the companion and logs
 * focus, scroll locks and the element under the click.
 */
test.skip(!process.env.DIAG_COMPANION, 'diagnostic run only')

const PROBE = () => {
  const html = document.documentElement
  const at = document.elementFromPoint(5, 300)
  const chain: string[] = []
  for (let el: Element | null = at; el && chain.length < 8; el = el.parentElement) {
    const cs = getComputedStyle(el)
    chain.push(`${el.tagName.toLowerCase()}.${String(el.className).slice(0, 40)} pos=${cs.position} ov=${cs.overflowY}`)
  }
  const active = document.activeElement
  return {
    scrollY: window.scrollY,
    max: html.scrollHeight - window.innerHeight,
    htmlClass: html.className,
    htmlOverflow: getComputedStyle(html).overflowY,
    bodyOverflow: getComputedStyle(document.body).overflowY,
    active: active ? `${active.tagName}.${String(active.className).slice(0, 60)}` : null,
    underClick: chain,
  }
}

async function run(browser: Browser, hideCompanion: boolean) {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } })
  if (hideCompanion) {
    await context.addInitScript(() => window.localStorage.setItem('companion-dock-hidden', 'true'))
  }
  const page = await context.newPage()
  const keys: string[] = []
  await page.exposeFunction('__logKey', (s: string) => keys.push(s))
  await page.addInitScript(() => {
    window.addEventListener(
      'keydown',
      (e) => {
        setTimeout(() => {
          ;(window as unknown as { __logKey: (s: string) => void }).__logKey(
            `${e.key} defaultPrevented=${e.defaultPrevented} target=${(e.target as Element)?.tagName}`,
          )
        }, 0)
      },
      true,
    )
  })
  await page.goto('/en', { waitUntil: 'load' })
  await expect(page.locator('html')).toHaveAttribute('data-studio-stage', 'live', { timeout: 120_000 })
  await page.locator('main a[href="#contact"]').first().click()
  await page.waitForTimeout(1500)
  const afterAnchor = await page.evaluate(PROBE)
  await page.evaluate(() => window.scrollTo(0, 0))
  await page.waitForTimeout(400)
  await page.locator('body').click({ position: { x: 5, y: 300 } })
  const afterClick = await page.evaluate(PROBE)
  await page.keyboard.press('PageDown')
  await page.waitForTimeout(1200)
  const afterPageDown = await page.evaluate(PROBE)
  await page.keyboard.press('End')
  await page.waitForTimeout(1500)
  const afterEnd = await page.evaluate(PROBE)
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight))
  await page.waitForTimeout(800)
  const afterScrollTo = await page.evaluate(PROBE)
  const report = { hideCompanion, keys, afterAnchor, afterClick, afterPageDown, afterEnd, afterScrollTo }
  console.log(`DIAG-END ${JSON.stringify(report)}`)
  await test.info().attach(`end-key-${hideCompanion ? 'hidden' : 'shown'}.json`, {
    body: JSON.stringify(report, null, 2),
    contentType: 'application/json',
  })
  await context.close()
}

test('End key on home, companion shown', async ({ browser }) => {
  test.setTimeout(240_000)
  await run(browser, false)
})

test('End key on home, companion hidden', async ({ browser }) => {
  test.setTimeout(240_000)
  await run(browser, true)
})
