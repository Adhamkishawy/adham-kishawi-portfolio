import { describe, expect, it } from 'vitest'

import {
  FAQ_TOPICS_ORDER,
  groupFaqByTopic,
  mapFaqEntries,
  mapPrivacyPolicy,
  mapProcessSteps,
  mapServices,
  mapTimelineEntries,
  selectHomeExperience,
  selectHomeServices,
  selectServicesFaqEntries,
  visibleStartingPrice,
  type PublicServiceOffer,
  type PublicTimelineEntry,
} from '@/lib/content/content-mappers'
import type { FaqEntry, PrivacyPolicy, ProcessStep, Service, TimelineEntry } from '@/payload-types'

/**
 * T041 (US2, contracts/public-content.md §2): the pure mappers turning depth-0
 * Payload docs into the public view models for Timeline, Services, Process
 * steps, FAQ and the Privacy policy. Pure by design — no `next/cache`, no
 * `@payload-config` — so these tests stay fast and node-only.
 */

const UPDATED_AT = '2026-12-10T00:00:00Z'

function makeTimeline(id: number, overrides: Partial<TimelineEntry> = {}): TimelineEntry {
  return {
    id,
    entryType: 'experience',
    organization: { en: `Org ${id} EN`, ar: `الجهة ${id}` },
    title: { en: `Role ${id} EN`, ar: `الدور ${id}` },
    timeframe: { en: '2024 – Present', ar: '٢٠٢٤ – الآن' },
    location: { en: 'Cairo, Egypt', ar: 'القاهرة، مصر' },
    highlights: [{ text: { en: 'Highlight EN', ar: 'نقطة بارزة' } }],
    sortOrder: 0,
    status: 'published',
    updatedAt: UPDATED_AT,
    createdAt: UPDATED_AT,
    ...overrides,
  }
}

function makeService(id: number, overrides: Partial<Service> = {}): Service {
  return {
    id,
    title: { en: `Service ${id} EN`, ar: `الخدمة ${id}` },
    idealFor: { en: 'Teams and founders', ar: 'الفرق وأصحاب المشاريع' },
    summary: { en: 'Summary EN', ar: 'الملخص' },
    deliverables: [{ item: { en: 'Deliverable EN', ar: 'مخرج' } }],
    startingPrice: { en: 'Starting at $500', ar: 'يبدأ من ١٥٬٠٠٠ جنيه' },
    timelineEstimate: { en: '2–4 weeks', ar: '٢–٤ أسابيع' },
    featuredOnHome: true,
    sortOrder: 0,
    status: 'published',
    updatedAt: UPDATED_AT,
    createdAt: UPDATED_AT,
    ...overrides,
  }
}

function makeStep(id: number, stepNumber: number, overrides: Partial<ProcessStep> = {}): ProcessStep {
  return {
    id,
    stepNumber,
    title: { en: `Step ${stepNumber} EN`, ar: `الخطوة ${stepNumber}` },
    description: { en: `Step ${stepNumber} description EN`, ar: `وصف الخطوة ${stepNumber}` },
    sortOrder: 0,
    status: 'published',
    updatedAt: UPDATED_AT,
    createdAt: UPDATED_AT,
    ...overrides,
  }
}

function makeFaq(id: number, topic: FaqEntry['topic'], overrides: Partial<FaqEntry> = {}): FaqEntry {
  return {
    id,
    topic,
    question: { en: `Question ${id} EN`, ar: `السؤال ${id}` },
    answer: { en: `Answer ${id} EN`, ar: `الإجابة ${id}` },
    featuredOnServices: false,
    sortOrder: 0,
    status: 'published',
    updatedAt: UPDATED_AT,
    createdAt: UPDATED_AT,
    ...overrides,
  }
}

describe('mapTimelineEntries (experience / education split)', () => {
  it('splits published entries by entryType and resolves the locale', () => {
    const { experience, education } = mapTimelineEntries(
      [
        makeTimeline(1, { entryType: 'experience' }),
        makeTimeline(2, { entryType: 'education' }),
        makeTimeline(3, { entryType: 'experience' }),
      ],
      'en',
    )

    expect(experience.map((entry) => entry.id)).toEqual(['1', '3'])
    expect(education.map((entry) => entry.id)).toEqual(['2'])
    expect(experience[0]).toEqual({
      id: '1',
      entryType: 'experience',
      organization: 'Org 1 EN',
      title: 'Role 1 EN',
      timeframe: '2024 – Present',
      location: 'Cairo, Egypt',
      highlights: ['Highlight EN'],
    })

    const arabic = mapTimelineEntries([makeTimeline(1, { entryType: 'experience' })], 'ar')
    expect(arabic.experience[0]?.organization).toBe('الجهة 1')
    expect(arabic.experience[0]?.timeframe).toBe('٢٠٢٤ – الآن')
  })

  it('sorts by sortOrder ascending (0 = newest / top of timeline)', () => {
    const { experience } = mapTimelineEntries(
      [
        makeTimeline(1, { sortOrder: 10 }),
        makeTimeline(2, { sortOrder: 0 }),
        makeTimeline(3, { sortOrder: 5 }),
      ],
      'en',
    )
    expect(experience.map((entry) => entry.id)).toEqual(['2', '3', '1'])
  })

  it('never returns drafts in either list (FR-018)', () => {
    const { experience, education } = mapTimelineEntries(
      [
        makeTimeline(1, { status: 'draft' }),
        makeTimeline(2, { entryType: 'education' }),
      ],
      'en',
    )
    expect(experience).toEqual([])
    expect(education.map((entry) => entry.id)).toEqual(['2'])
  })

  it('omits a blank location instead of shipping whitespace (FR-021)', () => {
    const { experience } = mapTimelineEntries(
      [
        makeTimeline(1, { location: { en: '   ', ar: '   ' } }),
        makeTimeline(2, { location: undefined }),
        makeTimeline(3),
      ],
      'en',
    )
    expect(experience[0]).not.toHaveProperty('location')
    expect(experience[1]).not.toHaveProperty('location')
    expect(experience[2]?.location).toBe('Cairo, Egypt')
  })

  it('trims highlights and skips blank rows', () => {
    const { experience } = mapTimelineEntries(
      [
        makeTimeline(1, {
          highlights: [
            { text: { en: '  Kept highlight  ', ar: 'محفوظة' } },
            { text: { en: '   ', ar: '' } },
            { text: { en: 'Also kept', ar: 'كذلك' } },
          ],
        }),
      ],
      'en',
    )
    expect(experience[0]?.highlights).toEqual(['Kept highlight', 'Also kept'])
  })
})

describe('mapServices (PublicServiceOffer contract)', () => {
  it('maps the full offer with both optional pricing labels present', () => {
    const [offer] = mapServices([makeService(1)], 'en')
    expect(offer).toEqual({
      id: '1',
      title: 'Service 1 EN',
      idealFor: 'Teams and founders',
      summary: 'Summary EN',
      deliverables: ['Deliverable EN'],
      startingPrice: 'Starting at $500',
      timelineEstimate: '2–4 weeks',
      featuredOnHome: true,
    })
  })

  it('resolves the Arabic locale', () => {
    const [offer] = mapServices([makeService(1)], 'ar')
    expect(offer?.title).toBe('الخدمة 1')
    expect(offer?.startingPrice).toBe('يبدأ من ١٥٬٠٠٠ جنيه')
  })

  it('omits startingPrice and timelineEstimate when blank (Q2, FR-021)', () => {
    const [offer] = mapServices(
      [
        makeService(1, {
          startingPrice: { en: '   ', ar: ' ' },
          timelineEstimate: { en: '', ar: null },
        }),
      ],
      'en',
    )
    expect(offer).not.toHaveProperty('startingPrice')
    expect(offer).not.toHaveProperty('timelineEstimate')
  })

  it('keeps one optional label when only the other is blank', () => {
    const [offer] = mapServices(
      [makeService(1, { startingPrice: undefined })],
      'en',
    )
    expect(offer).not.toHaveProperty('startingPrice')
    expect(offer?.timelineEstimate).toBe('2–4 weeks')
  })

  it('skips blank deliverables rows and drafts, sorts by sortOrder', () => {
    const offers = mapServices(
      [
        makeService(1, {
          sortOrder: 5,
          deliverables: [
            { item: { en: '  Kept  ', ar: 'x' } },
            { item: { en: ' ', ar: '' } },
          ],
        }),
        makeService(2, { sortOrder: 0 }),
        makeService(3, { status: 'draft' }),
      ],
      'en',
    )
    expect(offers.map((offer) => offer.id)).toEqual(['2', '1'])
    expect(offers[1]?.deliverables).toEqual(['Kept'])
  })

  it('defaults featuredOnHome to false when the checkbox is unset', () => {
    const [offer] = mapServices([makeService(1, { featuredOnHome: null })], 'en')
    expect(offer?.featuredOnHome).toBe(false)
  })
})

describe('selectHomeServices (Home strip cap)', () => {
  const offer = (id: string, featuredOnHome: boolean): PublicServiceOffer => ({
    id,
    title: id,
    idealFor: 'whoever',
    summary: 's',
    deliverables: [],
    featuredOnHome,
  })

  it('returns featured offers capped at 3, preserving the incoming order', () => {
    const selected = selectHomeServices([
      offer('1', true),
      offer('2', false),
      offer('3', true),
      offer('4', true),
      offer('5', true),
    ])
    expect(selected.map((service) => service.id)).toEqual(['1', '3', '4'])
  })

  it('returns an empty list when nothing is featured', () => {
    expect(selectHomeServices([offer('1', false)])).toEqual([])
  })
})

describe('visibleStartingPrice (Site settings price gate)', () => {
  it('shows the price only when the toggle is on AND the offer has one', () => {
    expect(visibleStartingPrice({ startingPrice: 'From $1,500' }, true)).toBe('From $1,500')
    expect(visibleStartingPrice({ startingPrice: 'يبدأ من ١٥٠٠ دولار' }, true)).toBe(
      'يبدأ من ١٥٠٠ دولار',
    )
  })

  it('hides the price while the toggle is off, even when the offer has one', () => {
    expect(visibleStartingPrice({ startingPrice: 'From $1,500' }, false)).toBeUndefined()
  })

  it('never renders a blank or missing price', () => {
    expect(visibleStartingPrice({}, true)).toBeUndefined()
    expect(visibleStartingPrice({ startingPrice: '   ' }, true)).toBeUndefined()
    expect(visibleStartingPrice({ startingPrice: '' }, false)).toBeUndefined()
  })
})

describe('selectHomeExperience (frames station rows)', () => {
  const entry = (
    id: string,
    overrides: Partial<PublicTimelineEntry> = {},
  ): PublicTimelineEntry => ({
    id,
    entryType: 'experience',
    organization: `Org ${id}`,
    title: `Role ${id}`,
    timeframe: '2026 – Present',
    highlights: [],
    ...overrides,
  })

  it('keeps role, organization, timeframe and every line of what he does there', () => {
    const [row] = selectHomeExperience([
      entry('1', { highlights: ['First line', '  ', ' Second line '] }),
    ])
    expect(row).toEqual({
      id: '1',
      title: 'Role 1',
      organization: 'Org 1',
      timeframe: '2026 – Present',
      works: ['First line', 'Second line'],
    })
  })

  it('has no works when the entry has no highlights', () => {
    expect(selectHomeExperience([entry('1')])[0].works).toEqual([])
  })

  it('caps the rows (default 3) and keeps the incoming sortOrder', () => {
    const rows = selectHomeExperience(['1', '2', '3', '4'].map((id) => entry(id)))
    expect(rows.map((row) => row.id)).toEqual(['1', '2', '3'])
    expect(selectHomeExperience(['1', '2'].map((id) => entry(id)), 1)).toHaveLength(1)
  })

  it('skips entries missing a role or an organization, and is empty for no entries', () => {
    expect(
      selectHomeExperience([entry('1', { title: ' ' }), entry('2', { organization: '' })]),
    ).toEqual([])
    expect(selectHomeExperience([])).toEqual([])
  })
})

describe('mapProcessSteps (stepNumber ordering)', () => {
  it('orders by stepNumber ascending, then by sortOrder', () => {
    const steps = mapProcessSteps(
      [
        makeStep(1, 2, { sortOrder: 5 }),
        makeStep(2, 1, { sortOrder: 10 }),
        makeStep(3, 2, { sortOrder: 6 }),
      ],
      'en',
    )
    expect(steps.map((step) => step.stepNumber)).toEqual([1, 2, 2])
    expect(steps.map((step) => step.title)).toEqual(['Step 1 EN', 'Step 2 EN', 'Step 2 EN'])
  })

  it('filters drafts and resolves the Arabic locale', () => {
    const steps = mapProcessSteps(
      [
        makeStep(1, 1),
        makeStep(2, 2, { status: 'draft' }),
      ],
      'ar',
    )
    expect(steps).toEqual([
      { stepNumber: 1, title: 'الخطوة 1', description: 'وصف الخطوة 1' },
    ])
  })
})

describe('mapFaqEntries + grouping + services selection', () => {
  it('maps published entries, sorts by sortOrder and resolves the locale', () => {
    const entries = mapFaqEntries(
      [
        makeFaq(1, 'pricing', { sortOrder: 5 }),
        makeFaq(2, 'technical', { sortOrder: 0 }),
        makeFaq(3, 'general', { status: 'draft' }),
      ],
      'en',
    )
    expect(entries.map((entry) => entry.id)).toEqual(['2', '1'])
    expect(entries[0]).toEqual({
      id: '2',
      topic: 'technical',
      question: 'Question 2 EN',
      answer: 'Answer 2 EN',
      featuredOnServices: false,
    })

    const arabic = mapFaqEntries([makeFaq(1, 'pricing')], 'ar')
    expect(arabic[0]?.question).toBe('السؤال 1')
  })

  it('groups entries in FAQ_TOPICS_ORDER and omits empty topics (FR-021)', () => {
    const entries = mapFaqEntries(
      [
        makeFaq(1, 'general'),
        makeFaq(2, 'pricing'),
        makeFaq(3, 'technical'),
        makeFaq(4, 'pricing'),
      ],
      'en',
    )
    const groups = groupFaqByTopic(entries)
    expect(groups.map((group) => group.topic)).toEqual(['pricing', 'technical', 'general'])
    expect(groups[0]?.entries.map((entry) => entry.id)).toEqual(['2', '4'])
  })

  it('exposes the canonical topic order', () => {
    expect(FAQ_TOPICS_ORDER).toEqual(['hiring', 'freelance', 'pricing', 'technical', 'general'])
  })

  it('returns no groups when there are no entries at all', () => {
    expect(groupFaqByTopic([])).toEqual([])
  })

  it('selectServicesFaqEntries keeps only featuredOnServices === true', () => {
    const entries = mapFaqEntries(
      [
        makeFaq(1, 'pricing', { featuredOnServices: true }),
        makeFaq(2, 'technical', { featuredOnServices: false }),
        makeFaq(3, 'general', { featuredOnServices: null }),
      ],
      'en',
    )
    expect(selectServicesFaqEntries(entries).map((entry) => entry.id)).toEqual(['1'])
  })
})

describe('mapPrivacyPolicy (PublicPrivacyPolicy contract)', () => {
  const policy: PrivacyPolicy = {
    id: 1,
    lastUpdated: '2026-12-10',
    intro: { en: 'Intro EN', ar: 'المقدمة' },
    sections: [
      { heading: { en: 'What I store', ar: 'ماذا أخزن' }, body: { en: 'Body EN', ar: 'النص' } },
      { heading: { en: 'Contact', ar: 'التواصل' }, body: { en: 'Email me.', ar: 'راسلني.' } },
    ],
    updatedAt: UPDATED_AT,
    createdAt: UPDATED_AT,
  }

  it('maps the full policy in English', () => {
    expect(mapPrivacyPolicy(policy, 'en')).toEqual({
      lastUpdated: '2026-12-10',
      intro: 'Intro EN',
      sections: [
        { heading: 'What I store', body: 'Body EN' },
        { heading: 'Contact', body: 'Email me.' },
      ],
    })
  })

  it('resolves the Arabic locale', () => {
    const arabic = mapPrivacyPolicy(policy, 'ar')
    expect(arabic?.intro).toBe('المقدمة')
    expect(arabic?.sections[1]?.heading).toBe('التواصل')
  })

  it('returns null for a missing or undefined global', () => {
    expect(mapPrivacyPolicy(null, 'en')).toBeNull()
    expect(mapPrivacyPolicy(undefined, 'en')).toBeNull()
  })

  it('returns null when the intro is missing in the locale', () => {
    expect(mapPrivacyPolicy({ ...policy, intro: { en: 'Intro EN', ar: null } }, 'ar')).toBeNull()
    expect(mapPrivacyPolicy({ ...policy, intro: undefined }, 'en')).toBeNull()
  })

  it('returns null when lastUpdated is blank', () => {
    expect(mapPrivacyPolicy({ ...policy, lastUpdated: '   ' }, 'en')).toBeNull()
    expect(mapPrivacyPolicy({ ...policy, lastUpdated: '' }, 'en')).toBeNull()
  })

  it('drops incomplete sections and returns null when none survive (FR-021)', () => {
    const partial = mapPrivacyPolicy(
      {
        ...policy,
        sections: [
          { heading: { en: 'No body', ar: null }, body: { en: '', ar: '' } },
          { heading: { en: 'Kept', ar: 'محفوظ' }, body: { en: 'Body', ar: 'نص' } },
        ],
      },
      'en',
    )
    expect(partial?.sections).toEqual([{ heading: 'Kept', body: 'Body' }])

    expect(
      mapPrivacyPolicy({ ...policy, sections: [{ heading: { en: 'No body', ar: null }, body: { en: '', ar: '' } }] }, 'en'),
    ).toBeNull()
    expect(mapPrivacyPolicy({ ...policy, sections: [] }, 'en')).toBeNull()
  })
})
