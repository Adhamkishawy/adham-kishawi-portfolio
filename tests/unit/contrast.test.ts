import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

// T066 (US5, acceptance scenario 5): WCAG contrast over the REAL design
// tokens — this parses src/styles/tokens.css instead of re-declaring colors,
// so a token change that breaks contrast fails here and must be fixed in
// tokens.css (keeping the hue, adjusting lightness), never silenced.
//
// `--lamp` (both appearances) is decorative only — never text or a control
// boundary — so it is deliberately not part of any pair (see tokens.css).

const TOKENS_PATH = fileURLToPath(new URL('../../src/styles/tokens.css', import.meta.url))
const TOKENS_CSS = readFileSync(TOKENS_PATH, 'utf8')

type Tokens = Record<string, string>

function parseAppearanceTokens(appearance: 'day' | 'night'): Tokens {
  const block = TOKENS_CSS.match(new RegExp(`\\[data-appearance="${appearance}"\\][^{]*\\{([^}]*)\\}`))
  expect(block, `tokens.css: block [data-appearance="${appearance}"] not found`).toBeTruthy()

  const tokens: Tokens = {}
  // Strip comments first: an inline note after a declaration would otherwise
  // swallow the next declaration when splitting on ';'.
  const declarations = block![1].replace(/\/\*[\s\S]*?\*\//g, '').split(';')
  for (const declaration of declarations) {
    const match = declaration.trim().match(/^(--[\w-]+)\s*:\s*(#[0-9a-fA-F]{6})/)
    if (match) tokens[match[1]] = match[2].toLowerCase()
  }
  return tokens
}

/* WCAG 2.x relative luminance and contrast ratio. */
function luminance(hex: string): number {
  const channel = (value: number) => {
    const c = value / 255
    return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4)
  }
  return (
    0.2126 * channel(parseInt(hex.slice(1, 3), 16)) +
    0.7152 * channel(parseInt(hex.slice(3, 5), 16)) +
    0.0722 * channel(parseInt(hex.slice(5, 7), 16))
  )
}

function contrast(foreground: string, background: string): number {
  const [lighter, darker] = [luminance(foreground), luminance(background)].sort((a, b) => b - a)
  return (lighter + 0.05) / (darker + 0.05)
}

/* Text and meaningful graphics on their backgrounds: ≥ 4.5:1 (AA). */
const TEXT_PAIRS = [
  ['--ink', '--bg', 4.5], // body text on the page
  ['--ink', '--surface', 4.5], // text on cards/surfaces
  ['--muted', '--bg', 4.5], // secondary text
  ['--muted', '--surface', 4.5],
  ['--on-accent', '--accent', 4.5], // links/buttons on the accent
] as const

/* Focus ring and control boundaries: ≥ 3:1 (WCAG 1.4.11 non-text contrast). */
const NON_TEXT_PAIRS = [
  ['--accent', '--bg', 3], // :focus-visible outline (globals.css)
  ['--accent', '--surface', 3], // the same ring over surfaces
  ['--brown', '--bg', 3], // pull-string knob border (LampSwitch)
  ['--muted', '--bg', 3], // pull-string line
] as const

const SEASONS = ['default', 'winter', 'spring', 'summer', 'autumn'] as const

function parseDeclarations(body: string): Tokens {
  const tokens: Tokens = {}
  const declarations = body.replace(/\/\*[\s\S]*?\*\//g, '').split(';')
  for (const declaration of declarations) {
    const match = declaration.trim().match(/^(--[\w-]+)\s*:\s*(#[0-9a-fA-F]{6})/)
    if (match) tokens[match[1]] = match[2].toLowerCase()
  }
  return tokens
}

function parseSeasonalTokens(
  appearance: 'day' | 'night',
  season: (typeof SEASONS)[number],
): Tokens {
  const base = parseAppearanceTokens(appearance)
  if (season === 'default') return base

  const pattern =
    appearance === 'day'
      ? new RegExp(`\\[data-season="${season}"\\]\\s*\\{([^}]*)\\}`)
      : new RegExp(`\\[data-appearance="night"\\]\\[data-season="${season}"\\]\\s*\\{([^}]*)\\}`)

  const match = TOKENS_CSS.match(pattern)
  expect(match, `tokens.css: block for ${appearance} + ${season} not found`).toBeTruthy()
  return { ...base, ...parseDeclarations(match![1]) }
}

const SEASONAL_PAIRS = [
  ['--season', '--bg', 4.5],
  ['--season', '--surface', 4.5],
  ['--on-season', '--season', 4.5],
  ['--ink', '--season-soft', 4.5],
] as const

describe('token contrast (T066)', () => {
  describe.each(['day', 'night'] as const)('%s appearance', (appearance) => {
    const tokens = parseAppearanceTokens(appearance)

    it('defines every token the pairs rely on', () => {
      for (const name of ['--bg', '--surface', '--ink', '--muted', '--accent', '--on-accent', '--brown', '--ink-line', '--season', '--on-season', '--season-soft']) {
        expect(tokens[name], `${appearance}: ${name} missing or not a 6-digit hex`).toMatch(/^#[0-9a-f]{6}$/)
      }
    })

    it.each([...TEXT_PAIRS, ...NON_TEXT_PAIRS])('%s on %s ≥ %s:1', (foreground, background, minimum) => {
      const ratio = contrast(tokens[foreground], tokens[background])
      expect(ratio, `${appearance}: ${foreground} (${tokens[foreground]}) on ${background} (${tokens[background]})`).toBeGreaterThanOrEqual(minimum)
    })

    describe.each(SEASONS)('%s season highlights', (season) => {
      const seasonalTokens = parseSeasonalTokens(appearance, season)

      it.each(SEASONAL_PAIRS)('%s on %s ≥ %s:1', (foreground, background, minimum) => {
        const ratio = contrast(seasonalTokens[foreground], seasonalTokens[background])
        expect(
          ratio,
          `${appearance} / ${season}: ${foreground} (${seasonalTokens[foreground]}) on ${background} (${seasonalTokens[background]})`,
        ).toBeGreaterThanOrEqual(minimum)
      })
    })
  })

  it('keeps line ink un-inverted across appearances (Principle II)', () => {
    expect(parseAppearanceTokens('day')['--ink-line']).toBe('#3a2a20')
    expect(parseAppearanceTokens('night')['--ink-line']).toBe('#3a2a20')
  })

  it('keeps the light shift at or under 500 ms (FR-023a)', () => {
    const rule = TOKENS_CSS.match(/\.appearance-transition[^{]*\{([^}]*)\}/)
    expect(rule, 'tokens.css: .appearance-transition rule not found').toBeTruthy()

    const durations = [...rule![1].matchAll(/(\d+(?:\.\d+)?)ms/g)].map((m) => Number(m[1]))
    expect(durations.length, 'no transition durations found in .appearance-transition').toBeGreaterThan(0)
    for (const duration of durations) {
      expect(duration).toBeLessThanOrEqual(500)
    }
  })
})
