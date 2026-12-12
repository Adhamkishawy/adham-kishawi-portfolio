import { describe, expect, it } from 'vitest'

import {
  gateTestimonials,
  mapAboutProfile,
  mapTestimonials,
  selectHomeServices,
  type PublicTestimonial,
} from '@/lib/content/content-mappers'
import { mapCaseStudy, mapProjectCard, selectFeaturedProjects } from '@/lib/content/projects-mapper'
import type { AboutProfile, Project, Testimonial } from '@/payload-types'

/**
 * T059 (US4, Principle VIII / FR-021 / Q5): the honesty rules as PURE unit
 * tests — no `next/cache`, no `@payload-config`, no request context. Everything
 * the public site may show (and everything it must silently omit) is decided
 * by these mappers before any cached reader or server component runs:
 *
 * - the `>= 2` published testimonials gate (0, 1 or drafts-only → NOTHING),
 * - the optional published-only `relatedProject` join (never a link to a 404),
 * - blank optional fields omitted rather than rendered empty,
 * - NDA projects without dead external links,
 * - missing CV PDF links omitted,
 * - empty Home bands producing zero eligible items (so the pages render no
 *   empty `<section>` / `<h2>`).
 */

const UPDATED_AT = '2026-12-11T00:00:00Z'

function makeTestimonial(id: number, overrides: Partial<Testimonial> = {}): Testimonial {
  return {
    id,
    authorName: { en: `Author ${id} EN`, ar: `الكاتب ${id}` },
    authorRole: { en: `Role ${id} EN`, ar: `الدور ${id}` },
    companyOrContext: { en: `Company ${id}`, ar: `الشركة ${id}` },
    quote: { en: `Quote ${id} EN`, ar: `الاقتباس ${id}` },
    resultHighlight: { en: `Result ${id}`, ar: `النتيجة ${id}` },
    relatedProject: null,
    sortOrder: 0,
    status: 'published',
    updatedAt: UPDATED_AT,
    createdAt: UPDATED_AT,
    ...overrides,
  }
}

function makeProject(id: number, overrides: Partial<Project> = {}): Project {
  return {
    id,
    category: 'client',
    featured: false,
    sortOrder: 0,
    status: 'published',
    title: { en: `Project ${id} EN`, ar: `المشروع ${id}` },
    slug: `project-${id}`,
    updatedAt: UPDATED_AT,
    createdAt: UPDATED_AT,
    ...overrides,
  }
}

// ---------------------------------------------------------------------------
// 1. The testimonials gate (FR-021): fewer than 2 PUBLISHED entries means NO
//    testimonial anywhere — one quote reads as cherry-picking.
// ---------------------------------------------------------------------------
describe('gateTestimonials (>= 2 published threshold)', () => {
  it('returns [] with zero published testimonials', () => {
    expect(gateTestimonials([])).toEqual([])
  })

  it('returns [] with exactly one published testimonial', () => {
    const one = mapTestimonials([makeTestimonial(1)], [], 'en')
    expect(one).toHaveLength(1)
    expect(gateTestimonials(one)).toEqual([])
  })

  it('returns the mapped items once two published testimonials exist', () => {
    const two = mapTestimonials([makeTestimonial(1), makeTestimonial(2)], [], 'en')
    expect(two).toHaveLength(2)
    expect(gateTestimonials(two)).toEqual(two)
  })

  it('never lets draft testimonials count toward the threshold', () => {
    // 1 published + 1 draft: the mapper drops the draft, so the gate sees 1.
    const docs = [
      makeTestimonial(1),
      makeTestimonial(2, { status: 'draft', sortOrder: 1 }),
    ]
    expect(gateTestimonials(mapTestimonials(docs, [], 'en'))).toEqual([])

    // 1 published + 2 drafts is still below the threshold.
    const worse = [
      makeTestimonial(1),
      makeTestimonial(2, { status: 'draft' }),
      makeTestimonial(3, { status: 'draft' }),
    ]
    expect(gateTestimonials(mapTestimonials(worse, [], 'en'))).toEqual([])
  })
})

// ---------------------------------------------------------------------------
// 2. mapTestimonials: drafts filtered, order, locale, optional-field honesty
//    and the published-only relatedProject join.
// ---------------------------------------------------------------------------
describe('mapTestimonials', () => {
  it('keeps only published entries, ordered by ascending sortOrder', () => {
    const docs = [
      makeTestimonial(3, { sortOrder: 2 }),
      makeTestimonial(1, { sortOrder: 0, status: 'draft' }),
      makeTestimonial(2, { sortOrder: 1 }),
    ]
    const mapped = mapTestimonials(docs, [], 'en')
    expect(mapped.map((item) => item.authorName)).toEqual(['Author 2 EN', 'Author 3 EN'])
  })

  it('resolves the locale text for both languages', () => {
    const mapped = mapTestimonials([makeTestimonial(1)], [], 'ar')
    expect(mapped[0]?.authorName).toBe('الكاتب 1')
    expect(mapped[0]?.quote).toBe('الاقتباس 1')
  })

  it('omits blank companyOrContext and resultHighlight entirely', () => {
    const doc = makeTestimonial(1, {
      companyOrContext: { en: '   ', ar: '' },
      resultHighlight: { en: '', ar: null },
    })
    const item = mapTestimonials([doc], [], 'en')[0] as PublicTestimonial
    expect('companyOrContext' in item).toBe(false)
    expect('resultHighlight' in item).toBe(false)
    expect(item.companyOrContext).toBeUndefined()
    expect(item.resultHighlight).toBeUndefined()
  })

  it('joins relatedProject only when the related project is published', () => {
    const published = makeProject(10, { slug: 'live-project' })
    const draft = makeProject(11, { slug: 'draft-project', status: 'draft' })

    const joined = mapTestimonials(
      [makeTestimonial(1, { relatedProject: 10 })],
      [published],
      'en',
    )[0]
    expect(joined?.relatedProject).toEqual({ slug: 'live-project', title: 'Project 10 EN' })

    // A draft related project must not leave a public link to a 404.
    const draftJoin = mapTestimonials(
      [makeTestimonial(1, { relatedProject: 11 })],
      [draft],
      'en',
    )[0]
    expect('relatedProject' in (draftJoin as PublicTestimonial)).toBe(false)

    // A missing relationship resolves to no link, cleanly.
    const missing = mapTestimonials([makeTestimonial(1)], [published], 'en')[0]
    expect('relatedProject' in (missing as PublicTestimonial)).toBe(false)
  })
})

// ---------------------------------------------------------------------------
// 3. NDA honesty (FR-008): an NDA case study carries no external links at all,
//    so nothing dead and nothing identifying ships.
// ---------------------------------------------------------------------------
describe('mapCaseStudy NDA redaction', () => {
  const ndaProject = makeProject(1, {
    isNda: true,
    clientOrContext: { en: 'Confidential fintech client', ar: 'عميل سري في التقنية المالية' },
    // NDA projects normally leave liveUrl / repoUrl blank.
  })

  it('marks the study NDA with the anonymized label and no link keys', () => {
    const study = mapCaseStudy(ndaProject, [ndaProject], new Map(), 'en')
    expect(study.isNda).toBe(true)
    expect(study.clientOrContext).toBe('Confidential fintech client')
    expect('liveUrl' in study).toBe(false)
    expect('repoUrl' in study).toBe(false)
    expect(study.liveUrl).toBeUndefined()
    expect(study.repoUrl).toBeUndefined()
  })

  it('keeps the anonymized label in Arabic too', () => {
    const study = mapCaseStudy(ndaProject, [ndaProject], new Map(), 'ar')
    expect(study.clientOrContext).toBe('عميل سري في التقنية المالية')
  })
})

// ---------------------------------------------------------------------------
// 4. Missing CV PDF links (FR-021): blank download links never render as
//    dead anchors on the Resume page.
// ---------------------------------------------------------------------------
describe('mapAboutProfile CV links', () => {
  const base: AboutProfile = {
    id: 0,
    heroHeadline: { en: 'Headline EN', ar: 'العنوان' },
    primaryCtaHiring: { en: 'For hiring teams', ar: 'لفريق التوظيف' },
    primaryCtaClient: { en: 'Start a project', ar: 'ابدأ مشروعك' },
    story: { en: 'Story EN', ar: 'القصة' },
    resumeSummary: { en: 'Summary EN', ar: 'الملخص' },
    updatedAt: UPDATED_AT,
    createdAt: UPDATED_AT,
  }

  it('omits both CV PDF keys when neither is set', () => {
    const profile = mapAboutProfile(base, 'en')
    expect('cvPdfEn' in profile).toBe(false)
    expect('cvPdfAr' in profile).toBe(false)
    expect(profile.cvPdfEn).toBeUndefined()
    expect(profile.cvPdfAr).toBeUndefined()
  })

  it('keeps a set CV link and still omits the missing one', () => {
    const profile = mapAboutProfile(
      { ...base, cvPdfEn: '/cv/adham-kishawi-en.pdf' },
      'en',
    )
    expect(profile.cvPdfEn).toBe('/cv/adham-kishawi-en.pdf')
    expect(profile.cvPdfAr).toBeUndefined()
  })
})

// ---------------------------------------------------------------------------
// 5. Empty Home bands (Q5): with zero eligible published items every Home
//    selector returns [] — the pages render no empty <section> / <h2>.
// ---------------------------------------------------------------------------
describe('empty Home band omission', () => {
  it('selects zero featured projects, services and testimonials from empty input', () => {
    expect(selectFeaturedProjects([])).toEqual([])
    expect(selectHomeServices([])).toEqual([])
    expect(gateTestimonials([])).toEqual([])
  })

  it('never promotes an unfeatured project, and caps the band at three slots', () => {
    // Draft isolation is the reader's query contract (`where status published`,
    // FR-018 — covered by the int/e2e suites); the selector's own honesty rule
    // is that only `featured` cards enter, at most 3, in order.
    const cards = [
      mapProjectCard(makeProject(1, { featured: false }), new Map(), 'en'),
      mapProjectCard(makeProject(2, { featured: true, sortOrder: 1 }), new Map(), 'en'),
      mapProjectCard(makeProject(3, { featured: true, sortOrder: 2 }), new Map(), 'en'),
      mapProjectCard(makeProject(4, { featured: true, sortOrder: 3 }), new Map(), 'en'),
      mapProjectCard(makeProject(5, { featured: true, sortOrder: 4 }), new Map(), 'en'),
    ]
    expect(selectFeaturedProjects(cards).map((card) => card.slug)).toEqual([
      'project-2',
      'project-3',
      'project-4',
    ])
  })
})
