import { readFileSync } from 'node:fs'
import { join } from 'node:path'

import { describe, expect, it } from 'vitest'

/**
 * Guards `content/seed/starter-content.json` (Feature 007, `pnpm seed:starter`):
 * - Principle II: every bilingual `{ en, ar }` pair has BOTH languages filled.
 * - Principle VII: no "DEMO" marker survives, and there is no `testimonials` key
 *   (no fabricated endorsements; the section hides itself with < 2 published).
 * - The publish gate would reject over-long values, so the collection max lengths
 *   are checked here too, and every project skill slug exists in the baseline seed.
 */
const root = process.cwd()
const starter = JSON.parse(
  readFileSync(join(root, 'content/seed/starter-content.json'), 'utf8'),
) as Record<string, unknown>
const baseline = JSON.parse(
  readFileSync(join(root, 'content/seed/portfolio-content.json'), 'utf8'),
) as { skills: Array<{ slug: string }> }

type Pair = { path: string; en: unknown; ar: unknown }

/** Every object with exactly the keys `en` + `ar` is a bilingual pair. */
function collectPairs(value: unknown, path: string, out: Pair[]): Pair[] {
  if (Array.isArray(value)) {
    value.forEach((item, index) => collectPairs(item, `${path}[${index}]`, out))
  } else if (value && typeof value === 'object') {
    const record = value as Record<string, unknown>
    const keys = Object.keys(record).sort()
    if (keys.length > 0 && keys.every((key) => key === 'en' || key === 'ar')) {
      out.push({ path, en: record.en, ar: record.ar })
    } else {
      for (const [key, child] of Object.entries(record)) collectPairs(child, `${path}.${key}`, out)
    }
  }
  return out
}

// Max lengths from src/collections/*.ts (bilingualText `maxLength`).
const MAX: Record<string, Record<string, number>> = {
  projects: {
    title: 100,
    summary: 240,
    outcomeHeadline: 140,
    clientOrContext: 80,
    duration: 60,
    role: 80,
    teamSize: 60,
    contextProblem: 2000,
    roleAndAi: 2000,
    outcome: 2000,
    hardPart: 2000,
    learnings: 1500,
  },
  services: { title: 100, idealFor: 180, summary: 500, timelineEstimate: 60 },
  timeline: { organization: 100, title: 100, timeframe: 60, location: 80 },
  faq: { question: 180, answer: 1500 },
}

type Bi = { en: string; ar: string }
const lengthOk = (pair: Bi | undefined, max: number) =>
  !pair || (pair.en.length <= max && pair.ar.length <= max)

describe('content/seed/starter-content.json', () => {
  const pairs = collectPairs({ ...starter, _note: undefined }, '$', [])

  it('fills both languages in every bilingual field (except the optional empty startingPrice)', () => {
    expect(pairs.length).toBeGreaterThan(50)
    const missing = pairs.filter(
      ({ en, ar }) => typeof en !== 'string' || typeof ar !== 'string' || !en.trim() || !ar.trim(),
    )
    expect(missing.map((pair) => pair.path)).toEqual([])
  })

  it('leaves startingPrice empty on every service (no invented prices)', () => {
    const services = starter.services as Array<{ startingPrice?: Partial<Bi> }>
    for (const service of services) {
      expect(service.startingPrice?.en ?? '').toBe('')
      expect(service.startingPrice?.ar ?? '').toBe('')
    }
  })

  it('contains no DEMO marker anywhere and no demo- slugs', () => {
    const text = JSON.stringify({ ...starter, _note: undefined })
    expect(text).not.toContain('DEMO')
    expect(text).not.toContain('تجريبي')
    for (const project of starter.projects as Array<{ slug: string }>) {
      expect(project.slug.startsWith('demo-')).toBe(false)
    }
  })

  it('has no testimonials key (Principle VII)', () => {
    expect(starter).not.toHaveProperty('testimonials')
  })

  it('uses Western digits only', () => {
    expect(JSON.stringify(starter)).not.toMatch(/[٠-٩۰-۹]/)
  })

  it('stays within the collection max lengths', () => {
    const tooLong: string[] = []
    const check = (group: string, items: unknown) => {
      for (const [index, item] of (items as Array<Record<string, Bi>>).entries()) {
        for (const [field, max] of Object.entries(MAX[group]!)) {
          if (!lengthOk(item[field], max)) tooLong.push(`${group}[${index}].${field}`)
        }
      }
    }
    check('projects', starter.projects)
    check('services', starter.services)
    check('timeline', starter.timeline)
    check('faq', starter.faq)
    for (const [index, service] of (
      starter.services as Array<{ deliverables: Array<{ item: Bi }> }>
    ).entries()) {
      service.deliverables.forEach((row, rowIndex) => {
        if (!lengthOk(row.item, 140)) tooLong.push(`services[${index}].deliverables[${rowIndex}]`)
      })
    }
    for (const [index, entry] of (
      starter.timeline as Array<{ highlights: Array<{ text: Bi }> }>
    ).entries()) {
      entry.highlights.forEach((row, rowIndex) => {
        if (!lengthOk(row.text, 220)) tooLong.push(`timeline[${index}].highlights[${rowIndex}]`)
      })
    }
    expect(tooLong).toEqual([])
  })

  it('only references skill slugs from the baseline skills seed', () => {
    const known = new Set(baseline.skills.map((skill) => skill.slug))
    const unknown = (starter.projects as Array<{ skills?: string[] }>)
      .flatMap((project) => project.skills ?? [])
      .filter((slug) => !known.has(slug))
    expect(unknown).toEqual([])
  })
})
