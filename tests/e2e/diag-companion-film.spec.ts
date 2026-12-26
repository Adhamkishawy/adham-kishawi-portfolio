import { test, type BrowserContext, type Page } from '@playwright/test'

/**
 * Diagnostic film of the small companion (not a pass/fail gate). Runs only
 * with DIAG_COMPANION=1 (the `companion-film` CI job): records video of each
 * scene plus a JSON trace of his box, the frames painted, rAF gaps and long
 * tasks, so motion, placement, look and smoothness can be reviewed offline.
 */
test.skip(!process.env.DIAG_COMPANION, 'diagnostic only: set DIAG_COMPANION=1')
test.describe.configure({ mode: 'serial' })

const TRACE_SCRIPT = () => {
  type Sample = {
    t: number
    box: [number, number, number, number] | null
    activity: string | null
    src: string | null
    overText: boolean
    underHeader: boolean
    offscreen: boolean
  }
  const w = window as unknown as {
    __trace: { samples: Sample[]; rafGaps: number[]; longTasks: number[]; srcChanges: number }
  }
  w.__trace = { samples: [], rafGaps: [], longTasks: [], srcChanges: 0 }
  let last = 0
  const raf = (now: number) => {
    if (last) w.__trace.rafGaps.push(Math.round((now - last) * 10) / 10)
    last = now
    requestAnimationFrame(raf)
  }
  requestAnimationFrame(raf)
  try {
    new PerformanceObserver((list) => {
      for (const e of list.getEntries()) w.__trace.longTasks.push(Math.round(e.duration))
    }).observe({ type: 'longtask', buffered: true })
  } catch {
    /* not supported */
  }
  let lastSrc: string | null = null
  setInterval(() => {
    const trigger = document.querySelector<HTMLElement>('[data-companion-trigger]')
    const dock = document.querySelector<HTMLElement>('[data-companion-dock]')
    const img = trigger?.querySelector<HTMLImageElement>('img:not([hidden])')
    const src = img?.getAttribute('src') ?? null
    if (src !== lastSrc) {
      w.__trace.srcChanges++
      lastSrc = src
    }
    let box: Sample['box'] = null
    let overText = false
    let underHeader = false
    let offscreen = false
    if (trigger) {
      const r = trigger.getBoundingClientRect()
      box = [Math.round(r.x), Math.round(r.y), Math.round(r.width), Math.round(r.height)]
      const header = document.querySelector('header')?.getBoundingClientRect()
      underHeader = Boolean(header && r.top < header.bottom - 4 && r.bottom > header.top)
      offscreen = r.right < 0 || r.left > innerWidth || r.bottom < 0 || r.top > innerHeight
      // Text under his body centre (ignoring the dock itself).
      const cx = r.left + r.width / 2
      const cy = r.top + r.height * 0.45
      for (const el of document.elementsFromPoint(cx, cy)) {
        if (dock?.contains(el)) continue
        if (/^(P|H1|H2|H3|LI|A|SPAN|BUTTON|LABEL)$/.test(el.tagName) && el.textContent?.trim())
          overText = true
        break
      }
    }
    w.__trace.samples.push({
      t: Math.round(performance.now()),
      box,
      activity:
        document
          .querySelector('[data-companion-activity]')
          ?.getAttribute('data-companion-activity') ?? null,
      src,
      overText,
      underHeader,
      offscreen,
    })
  }, 100)
}

async function scene(
  browser: import('@playwright/test').Browser,
  name: string,
  opts: { width: number; height: number; locale?: string; isMobile?: boolean },
  run: (page: Page) => Promise<void>,
) {
  const context: BrowserContext = await browser.newContext({
    viewport: { width: opts.width, height: opts.height },
    isMobile: opts.isMobile,
    hasTouch: opts.isMobile,
    recordVideo: {
      dir: test.info().outputPath(`video-${name}`),
      size: { width: opts.width, height: opts.height },
    },
  })
  await context.addInitScript(TRACE_SCRIPT)
  const page = await context.newPage()
  try {
    await run(page)
  } finally {
    const trace = await page
      .evaluate(() => (window as unknown as { __trace: unknown }).__trace)
      .catch(() => null)
    await test
      .info()
      .attach(`trace-${name}.json`, {
        body: JSON.stringify(trace),
        contentType: 'application/json',
      })
    await context.close()
  }
}

test('film the companion', async ({ browser }) => {
  test.setTimeout(600_000)

  await scene(browser, 'services-desktop', { width: 1440, height: 900 }, async (page) => {
    await page.goto('/en/services', { waitUntil: 'load', timeout: 120_000 })
    await page.waitForSelector('[data-companion-trigger]', { timeout: 60_000 })
    await page.waitForTimeout(25_000) // autonomous life: walks, perches, idles
    for (let i = 0; i < 12; i++) {
      await page.mouse.wheel(0, 220)
      await page.waitForTimeout(500)
    }
    await page.waitForTimeout(8_000)
    for (let i = 0; i < 12; i++) {
      await page.mouse.wheel(0, -220)
      await page.waitForTimeout(400)
    }
    await page.waitForTimeout(6_000)
  })

  await scene(browser, 'throw-desktop', { width: 1440, height: 900 }, async (page) => {
    await page.goto('/en/services', { waitUntil: 'load', timeout: 120_000 })
    const trigger = page.locator('[data-companion-trigger]')
    await trigger.waitFor({ timeout: 60_000 })
    await page.waitForTimeout(4_000)
    const box = await trigger.boundingBox()
    if (box) {
      await page.mouse.move(box.x + box.width / 2, box.y + box.height * 0.2)
      await page.mouse.down()
      for (let i = 1; i <= 15; i++) {
        await page.mouse.move(box.x + box.width / 2 - i * 25, box.y + box.height * 0.2 - i * 18)
        await page.waitForTimeout(30)
      }
      await page.mouse.up()
    }
    await page.waitForTimeout(12_000)
  })

  await scene(browser, 'work-rtl', { width: 1280, height: 800 }, async (page) => {
    await page.goto('/ar/services', { waitUntil: 'load', timeout: 120_000 })
    await page.waitForSelector('[data-companion-trigger]', { timeout: 60_000 })
    await page.waitForTimeout(20_000)
  })

  await scene(browser, 'faq-mobile', { width: 390, height: 844, isMobile: true }, async (page) => {
    await page.goto('/en/faq', { waitUntil: 'load', timeout: 120_000 })
    // Attached, not visible: on a phone he steps aside while words are under him.
    await page.waitForSelector('[data-companion-trigger]', { state: 'attached', timeout: 60_000 })
    await page.waitForTimeout(6_000)
    await page.mouse.wheel(0, 600)
    await page.waitForTimeout(4_000)
  })
})
