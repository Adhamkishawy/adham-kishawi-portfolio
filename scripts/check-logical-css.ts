/**
 * Fails when layout code uses physical directions instead of CSS logical properties
 * (Constitution II, FR-004). Arabic pages are RTL, so `left`/`right` would break mirroring.
 *
 * Checks:
 *  - CSS files in src/: margin-left/right, padding-left/right, left:/right:, text-align left/right,
 *    border-left/right, float left/right.
 *  - TS/TSX files in src/: Tailwind physical utilities (ml-, mr-, pl-, pr-, left-, right-,
 *    text-left, text-right, border-l, border-r, rounded-l, rounded-r, float-left, float-right).
 *
 * Escape hatch for a deliberate exception (e.g. an illustration that must never mirror):
 * put `logical-css-ignore` in a comment on the same line.
 */
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative } from 'node:path'

const ROOT = join(import.meta.dirname, '..', 'src')
const SKIP_DIRS = new Set(['(payload)', 'migrations'])

const CSS_RULES: Array<[RegExp, string]> = [
  [/\b(margin|padding|border)-(left|right)\b/, 'use *-inline-start / *-inline-end'],
  [/(^|[\s;{])(left|right)\s*:/, 'use inset-inline-start / inset-inline-end'],
  [/text-align\s*:\s*(left|right)\b/, 'use text-align: start / end'],
  [/float\s*:\s*(left|right)\b/, 'use float: inline-start / inline-end'],
]
const TW_RULE =
  /(?<![\w-])(?:[a-z0-9]+:)*-?(ml|mr|pl|pr|left|right|border-l|border-r|rounded-l|rounded-r|rounded-tl|rounded-tr|rounded-bl|rounded-br|scroll-ml|scroll-mr)-[\w./[\]-]+|(?<![\w-])(?:[a-z0-9]+:)*(text-left|text-right|float-left|float-right)(?![\w-])/

function walk(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    const full = join(dir, name)
    if (statSync(full).isDirectory()) {
      if (!SKIP_DIRS.has(name)) walk(full, out)
    } else if (/\.(css|tsx?)$/.test(name)) {
      out.push(full)
    }
  }
  return out
}

const problems: string[] = []
for (const file of walk(ROOT)) {
  const isCss = file.endsWith('.css')
  readFileSync(file, 'utf8')
    .split(/\r?\n/)
    .forEach((line, i) => {
      if (line.includes('logical-css-ignore')) return
      if (isCss) {
        for (const [re, hint] of CSS_RULES) {
          if (re.test(line)) problems.push(`${relative(process.cwd(), file)}:${i + 1}  ${hint}`)
        }
      } else if (/class(Name)?=|cn\(|clsx\(/.test(line)) {
        const m = line.match(TW_RULE)
        if (m) {
          problems.push(
            `${relative(process.cwd(), file)}:${i + 1}  "${m[0]}" → use ms-/me-/ps-/pe-/start-/end-/text-start/text-end`,
          )
        }
      }
    })
}

if (problems.length) {
  console.error(`Physical direction found (use CSS logical properties):\n${problems.join('\n')}`)
  process.exit(1)
}
console.log('logical-css: ok')
