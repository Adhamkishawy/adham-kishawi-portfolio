// Temporary (feat/visual-review): full-page shots of every page plus a walk
// through Home's stations, one matrix cell per run.
import { mkdirSync } from 'node:fs'
import { chromium } from '@playwright/test'
const [name, vp, scheme, locale, mode = ''] = process.argv.slice(2)
const mobile = vp.endsWith('m')
const [width, height] = vp.replace('m', '').split('x').map(Number)
mkdirSync('shots', { recursive: true })
const browser = await chromium.launch()
const ctx = await browser.newContext({
  viewport: { width, height }, isMobile: mobile, hasTouch: mobile, colorScheme: scheme,
  reducedMotion: mode === 'reduced' ? 'reduce' : 'no-preference', javaScriptEnabled: mode !== 'nojs',
})
const paths = ['', '/work', '/work/multi-tenant-saas-control-panel', '/services', '/about', '/contact', '/resume', '/faq', '/privacy', '/nope']
const go = (page, y) => page.evaluate((t) => scrollTo({ top: t, behavior: 'instant' }), y)
let bad = 0
for (const p of paths) {
  const page = await ctx.newPage()
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message.slice(0, 160)))
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text().slice(0, 160)))
  await page.goto(`http://localhost:3100/${locale}${p}`, { waitUntil: 'load', timeout: 120000 })
  if (mode === 'print') await page.emulateMedia({ media: 'print' })
  const key = p.split('/').pop().slice(0, 12) || 'home'
  if (mode !== 'nojs') {
    await page.addStyleTag({ content: 'nextjs-portal{display:none!important}' })
    await page.waitForTimeout(3500) // the reveal runtime boots after idle
    const total = await page.evaluate(() => document.documentElement.scrollHeight)
    for (let y = 0; y < total; y += height * 0.6) { await go(page, y); await page.waitForTimeout(260) }
    if (key === 'home' && mode === '') {
      console.log('stage', await page.evaluate(() => JSON.stringify({ ...document.documentElement.dataset })))
      const tops = await page.$$eval('[data-station-vista]', (els) => els.map((e) => [e.dataset.stationVista, e.getBoundingClientRect().top + scrollY, e.offsetHeight]))
      for (const [id, top, h] of tops) {
        await go(page, top + h / 2 - height / 2); await page.waitForTimeout(1600)
        await page.screenshot({ path: `shots/${name}_walk-${id}-a.jpg`, type: 'jpeg', quality: 78 })
        await go(page, top + h - height * 0.2); await page.waitForTimeout(1600)
        await page.screenshot({ path: `shots/${name}_walk-${id}-b.jpg`, type: 'jpeg', quality: 78 })
      }
      await go(page, 1e6); await page.waitForTimeout(1600)
      await page.screenshot({ path: `shots/${name}_walk-z.jpg`, type: 'jpeg', quality: 78 })
    }
    await go(page, 0)
  }
  await page.waitForTimeout(1200)
  await page.screenshot({ path: `shots/${name}_${key}.jpg`, type: 'jpeg', quality: 72, fullPage: true })
  const over = mode === 'nojs' ? '-' : await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
  if (over > 0) bad++
  console.log(key, 'overflow', over, errors.join(' | ') || 'clean')
  await page.close()
}
await browser.close()
console.log('pages with overflow:', bad)
