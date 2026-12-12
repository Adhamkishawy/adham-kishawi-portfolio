import { readFile } from 'node:fs/promises'
import path from 'node:path'
import { beforeAll, describe, expect, it } from 'vitest'

/**
 * FR-007 / SC-002 / research.md §1: the blueberry primary must clear WCAG 2.2
 * AA (4.5:1) on every pair, and the primary pairs must clear the AAA bar for
 * normal text (7:1) — the same rigor the old lens teal was held to
 * (7.58:1 day / 9.79:1 night).
 *
 * Ratios are recomputed FROM tokens.css so refactors cannot silently lose the
 * guarantee.
 */

/** WCAG 2.x relative luminance + contrast ratio (https://www.w3.org/TR/WCAG22/#dfn-contrast-ratio). */
function luminance(hex: string): number {
  const [r, g, b] = hex
    .slice(1)
    .match(/\w\w/g)!
    .map((channel) => parseInt(channel, 16) / 255)
    .map((value) => (value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4))
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

function contrast(a: string, b: string): number {
  const [l1, l2] = [luminance(a), luminance(b)].sort((x, y) => y - x)
  return (l1 + 0.05) / (l2 + 0.05)
}

type TokenBlock = Record<string, string>

function parseBlocks(css: string): { day: TokenBlock; night: TokenBlock; darkFallback: TokenBlock } {
  const block = (selector: RegExp): TokenBlock => {
    const match = css.match(selector)
    const tokens: TokenBlock = {}
    if (match) {
      for (const line of match[1].split('\n')) {
        const token = line.match(/--([a-z-]+):\s*(#[0-9A-Fa-f]{6})/)
        if (token) {
          tokens[token[1]] = token[2]
        }
      }
    }
    return tokens
  }
  return {
    day: block(/:root, \[data-appearance="day"\]\s*\{([\s\S]*?)\n\}/),
    night: block(/\[data-appearance="night"\]\s*\{([\s\S]*?)\n\}/),
    darkFallback: block(/:root:not\(\[data-appearance\]\)\s*\{([\s\S]*?)\n\}/),
  }
}

let css: string
let blocks: ReturnType<typeof parseBlocks>

beforeAll(async () => {
  css = await readFile(path.resolve(process.cwd(), 'src/styles/tokens.css'), 'utf8')
  blocks = parseBlocks(css)
})

describe('blueberry primary palette (research.md §1 table)', () => {
  it('Daylight accent is the verified blueberry #3A4A9F with white on-accent', () => {
    expect(blocks.day.accent!.toUpperCase()).toBe('#3A4A9F')
    expect(blocks.day['on-accent']!.toUpperCase()).toBe('#FFFFFF')
  })

  it('Lamp-on accent is the verified blueberry #93A7F7 with dark on-accent', () => {
    expect(blocks.night.accent!.toUpperCase()).toBe('#93A7F7')
    expect(blocks.night['on-accent']!.toUpperCase()).toBe('#121921')
  })

  it('no-JS dark fallback carries the same night pair', () => {
    expect(blocks.darkFallback.accent!.toUpperCase()).toBe('#93A7F7')
    expect(blocks.darkFallback['on-accent']!.toUpperCase()).toBe('#121921')
  })

  it('primary pairs clear WCAG AAA (≥ 7:1) for normal text', () => {
    expect(contrast(blocks.day.accent!, blocks.day['on-accent']!)).toBeGreaterThanOrEqual(7)
    expect(contrast(blocks.night.accent!, blocks.night['on-accent']!)).toBeGreaterThanOrEqual(7)
  })

  it('accent-as-text clears AA (≥ 4.5:1) on bg and surface in both moods', () => {
    for (const [name, tokens] of [
      ['day', blocks.day],
      ['night', blocks.night],
    ] as const) {
      expect(contrast(tokens.accent!, tokens.bg!), `${name} bg`).toBeGreaterThanOrEqual(4.5)
      expect(contrast(tokens.accent!, tokens.surface!), `${name} surface`).toBeGreaterThanOrEqual(
        4.5,
      )
    }
  })

  it('the lamp token stays amber — diegetic light, not the brand accent', () => {
    expect(blocks.night.lamp!.toUpperCase()).toBe('#F2B65A')
    expect(blocks.day.lamp!.toUpperCase()).toBe('#B26B12')
  })

  it('documented research ratios still hold (guards accidental value drift)', () => {
    expect(contrast('#3A4A9F', '#FFFFFF')).toBeCloseTo(7.89, 1)
    expect(contrast('#3A4A9F', '#E9EEEC')).toBeCloseTo(6.73, 1)
    expect(contrast('#93A7F7', '#121921')).toBeCloseTo(7.68, 1)
  })
})
