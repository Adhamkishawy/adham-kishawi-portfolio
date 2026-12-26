/* eslint-disable @typescript-eslint/no-require-imports -- plain node script, run by hand */
/**
 * Where a page's script time goes while it loads, by function, on a phone-sized
 * window with the processor slowed four times (what Lighthouse does).
 *   node scripts/local-checks/profile.cjs /en [origin]
 */
const { chromium } = require('@playwright/test')
const [path = '/en', origin = 'http://localhost:3100'] = process.argv.slice(2)

;(async () => {
  const browser = await chromium.launch()
  const page = await browser.newPage({ viewport: { width: 412, height: 823 }, deviceScaleFactor: 1.75, isMobile: true, hasTouch: true })
  await page.goto(origin + path, { waitUntil: 'load' }) // warm: compile and cache
  const cdp = await page.context().newCDPSession(page)
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 })
  await cdp.send('Profiler.enable')
  await cdp.send('Profiler.setSamplingInterval', { interval: 500 })
  await page.addInitScript(() => {
    window.__long = []
    new PerformanceObserver((l) => l.getEntries().forEach((e) => window.__long.push([Math.round(e.startTime), Math.round(e.duration)]))).observe({ type: 'longtask', buffered: true })
  })
  await cdp.send('Profiler.start')
  await page.reload({ waitUntil: 'load' })
  await page.waitForTimeout(6000)
  const { profile } = await cdp.send('Profiler.stop')
  const nodes = new Map(profile.nodes.map((n) => [n.id, { ...n, self: 0 }]))
  profile.samples.forEach((id, i) => { nodes.get(id).self += (profile.timeDeltas[i] ?? 0) / 1000 })
  const parent = new Map()
  for (const n of nodes.values()) for (const c of n.children ?? []) parent.set(c, n.id)
  const name = (n) => `${n.callFrame.functionName || '(anonymous)'} ${n.callFrame.url.split('/').pop().slice(-60)}:${n.callFrame.lineNumber + 1}`
  const self = new Map(), total = new Map()
  for (const n of nodes.values()) {
    if (!n.self || /^\((idle|program|root)\)/.test(n.callFrame.functionName)) continue
    self.set(name(n), (self.get(name(n)) ?? 0) + n.self)
    const seen = new Set()
    for (let at = n; at; at = nodes.get(parent.get(at.id))) if (!seen.has(name(at))) { seen.add(name(at)); total.set(name(at), (total.get(name(at)) ?? 0) + n.self) }
  }
  const top = (map, k) => [...map].sort((a, b) => b[1] - a[1]).slice(0, k).map(([f, ms]) => `${ms.toFixed(0).padStart(6)}  ${f}`).join('\n')
  console.log('long tasks (start, ms):', JSON.stringify(await page.evaluate(() => window.__long)))
  console.log('\nself\n' + top(self, 25) + '\n\nwith what it calls\n' + top(total, 60))
  await browser.close()
})()
