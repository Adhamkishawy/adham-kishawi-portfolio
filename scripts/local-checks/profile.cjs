/* eslint-disable @typescript-eslint/no-require-imports -- plain node script, run by hand */
/**
 * Where a page's script time goes while it loads, by function, on a phone-sized
 * window with the processor slowed four times (what Lighthouse does), and what
 * ran inside each long task. On a production build, where names are gone, it
 * prints the code around the function instead.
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
  await cdp.send('Profiler.start')
  await page.reload({ waitUntil: 'load' })
  await page.waitForTimeout(6000)
  const { profile } = await cdp.send('Profiler.stop')

  const nodes = new Map(profile.nodes.map((n) => [n.id, n]))
  const parent = new Map()
  for (const n of nodes.values()) for (const c of n.children ?? []) parent.set(c, n.id)
  const sources = new Map()
  const say = async ({ callFrame: f }) => {
    const file = f.url.split('/').pop().split('?')[0].slice(-46)
    if (!/^https?:.*\.js/.test(f.url) || f.functionName.length > 3) return `${f.functionName || '(anonymous)'} ${file}:${f.lineNumber + 1}`
    if (!sources.has(f.url)) sources.set(f.url, (await (await fetch(f.url)).text()).split('\n'))
    const line = sources.get(f.url)[f.lineNumber] ?? ''
    return `${f.functionName || '-'} ${file}:${f.columnNumber} « ${line.slice(f.columnNumber, f.columnNumber + 150)}`
  }
  const key = ({ callFrame: f }) => `${f.url}:${f.lineNumber}:${f.columnNumber}:${f.functionName}`
  const skip = (n) => /^\((idle|program|root)\)/.test(n.callFrame.functionName)
  const tally = () => ({ self: new Map(), total: new Map(), at: new Map() })
  const add = (t, node, ms) => {
    const put = (map, n) => { map.set(key(n), (map.get(key(n)) ?? 0) + ms); t.at.set(key(n), n) }
    put(t.self, node)
    const seen = new Set()
    for (let n = node; n; n = nodes.get(parent.get(n.id))) if (!seen.has(key(n)) && !skip(n)) { seen.add(key(n)); put(t.total, n) }
  }
  const print = async (t, which, count) => {
    for (const [k, ms] of [...t[which]].sort((a, b) => b[1] - a[1]).slice(0, count)) console.log(`${ms.toFixed(0).padStart(6)}  ${await say(t.at.get(k))}`)
  }

  // A task here is a run of samples with no idle moment in it.
  const all = tally()
  const tasks = []
  let now = 0
  let task = null
  profile.samples.forEach((id, i) => {
    const ms = (profile.timeDeltas[i] ?? 0) / 1000
    now += ms
    const node = nodes.get(id)
    if (skip(node)) { if (node.callFrame.functionName !== '(program)') task = null; return }
    if (!task) tasks.push((task = { start: now, ms: 0, ...tally() }))
    task.ms += ms
    add(task, node, ms)
    add(all, node, ms)
  })
  console.log(`# ${path}\n\nself`)
  await print(all, 'self', 20)
  console.log('\nwith what it calls')
  await print(all, 'total', 40)
  for (const t of tasks.filter((x) => x.ms > 50).sort((a, b) => b.ms - a.ms).slice(0, 6)) {
    console.log(`\ntask of ${t.ms.toFixed(0)} ms at ${t.start.toFixed(0)}`)
    await print(t, 'total', 22)
    console.log('   self')
    await print(t, 'self', 8)
  }
  await browser.close()
})()
