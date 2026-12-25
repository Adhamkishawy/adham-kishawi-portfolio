// Temporary (feat/visual-review): full-page shots of every page, one matrix cell per run.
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
let bad = 0
for (const p of paths) {
  const page = await ctx.newPage()
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message.slice(0, 160)))
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text().slice(0, 160)))
  await page.goto(`http://localhost:3100/${locale}${p}`, { waitUntil: 'load', timeout: 120000 })
  if (mode === 'print') await page.emulateMedia({ media: 'print' })
  if (mode !== 'nojs') {
    await page.addStyleTag({ content: 'nextjs-portal{display:none!important}' })
    const total = await page.evaluate(() => document.documentElement.scrollHeight)
    for (let y = 0; y < total; y += height * 0.6) { await page.evaluate((t) => scrollTo({ top: t, behavior: 'instant' }), y); await page.waitForTimeout(150) }
    await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }))
  }
  await page.waitForTimeout(1200)
  const key = p.split('/').pop().slice(0, 12) || 'home'
  await page.screenshot({ path: `shots/${name}_${key}.jpg`, type: 'jpeg', quality: 72, fullPage: true })
  const over = mode === 'nojs' ? '-' : await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
  if (over > 0) bad++
  console.log(key, 'overflow', over, errors.join(' | ') || 'clean')
  await page.close()
}
await browser.close()
console.log('pages with overflow:', bad)
