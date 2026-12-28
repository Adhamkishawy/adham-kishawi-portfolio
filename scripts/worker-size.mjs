// What the Worker's server bundle is made of, largest first (after an OpenNext build).
import { readFileSync } from 'node:fs'
import { globSync } from 'node:fs'

const [meta] = globSync('.open-next/server-functions/default/**/handler.mjs.meta.json')
if (!meta) {
  console.error('worker-size: no .open-next build here')
  process.exit(1)
}
const sizes = new Map()
let total = 0
for (const output of Object.values(JSON.parse(readFileSync(meta, 'utf8')).outputs)) {
  for (const [file, { bytesInOutput }] of Object.entries(output.inputs)) {
    const name =
      file.match(/.*node_modules\/((?:@[^/]+\/)?[^/]+)/)?.[1] ??
      file.replace(/^.*\.next\/server\//, '.next/server/')
    sizes.set(name, (sizes.get(name) ?? 0) + bytesInOutput)
    total += bytesInOutput
  }
}
const mb = (bytes) => `${(bytes / 2 ** 20).toFixed(2)} MiB`
console.log(`server bundle ${mb(total)}`)
for (const [name, bytes] of [...sizes].sort((a, b) => b[1] - a[1]).slice(0, 35)) console.log(mb(bytes).padStart(10), name)
