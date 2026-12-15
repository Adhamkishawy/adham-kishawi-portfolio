import { describe, expect, it } from 'vitest'

import {
  filterProjects,
  mapCaseStudy,
  mapProjectCard,
  mapSkillGroupsAndSkills,
  selectFeaturedProjects,
  type PublicProjectCard,
} from '@/lib/content/projects-mapper'
import type { Project, Skill, SkillGroup } from '@/payload-types'

/**
 * T027 (US1, contracts/public-content.md §2): the pure mappers turning depth-0
 * Payload docs into the public view models. Pure by design — no `next/cache`,
 * no `@payload-config` — so these tests stay fast and node-only.
 */

const UPDATED_AT = '2026-12-10T00:00:00Z'

function makeGroup(
  id: number,
  slug: string,
  overrides: Partial<SkillGroup> = {},
): SkillGroup {
  return {
    id,
    slug,
    name: { en: `${slug} EN`, ar: `${slug} AR` },
    sortOrder: 0,
    status: 'published',
    updatedAt: UPDATED_AT,
    createdAt: UPDATED_AT,
    ...overrides,
  }
}

function makeSkill(
  id: number,
  slug: string,
  group: number,
  sortOrder = 0,
  overrides: Partial<Skill> = {},
): Skill {
  return {
    id,
    slug,
    name: { en: `${slug} EN`, ar: `${slug} AR` },
    group,
    sortOrder,
    status: 'published',
    updatedAt: UPDATED_AT,
    createdAt: UPDATED_AT,
    ...overrides,
  }
}

function makeProject(id: number, slug: string, overrides: Partial<Project> = {}): Project {
  return {
    id,
    slug,
    category: 'client',
    sortOrder: 0,
    status: 'published',
    featured: false,
    title: { en: `${slug} title EN`, ar: `${slug} title AR` },
    summary: { en: 'Summary EN', ar: 'Summary AR' },
    outcomeHeadline: { en: 'Outcome headline EN', ar: 'Outcome headline AR' },
    isNda: false,
    clientOrContext: { en: 'Client EN', ar: 'Client AR' },
    year: '2026',
    duration: { en: '6 weeks', ar: '٦ أسابيع' },
    role: { en: 'Solo developer', ar: 'مطور مستقل' },
    teamSize: { en: '1', ar: '١' },
    contextProblem: { en: 'Problem EN', ar: 'Problem AR' },
    roleAndAi: { en: 'Role EN', ar: 'Role AR' },
    outcome: { en: 'Outcome text EN', ar: 'Outcome text AR' },
    updatedAt: UPDATED_AT,
    createdAt: UPDATED_AT,
    ...overrides,
  }
}

describe('mapSkillGroupsAndSkills (depth-0 in-memory join)', () => {
  it('groups published skills under their group and resolves the locale', () => {
    const groups = [makeGroup(1, 'frontend'), makeGroup(2, 'backend')]
    const skills = [makeSkill(10, 'nextjs', 1), makeSkill(11, 'typescript', 1), makeSkill(12, 'cloudflare', 2)]

    const en = mapSkillGroupsAndSkills(groups, skills, 'en')
    expect(en.groups).toEqual([
      { slug: 'frontend', name: 'frontend EN', skills: [{ slug: 'nextjs', name: 'nextjs EN' }, { slug: 'typescript', name: 'typescript EN' }] },
      { slug: 'backend', name: 'backend EN', skills: [{ slug: 'cloudflare', name: 'cloudflare EN' }] },
    ])

    const ar = mapSkillGroupsAndSkills(groups, skills, 'ar')
    expect(ar.groups[0]?.name).toBe('frontend AR')
    expect(ar.groups[0]?.skills[0]?.name).toBe('nextjs AR')
  })

  it('sorts groups and skills by sortOrder ascending', () => {
    const groups = [makeGroup(2, 'backend', { sortOrder: 10 }), makeGroup(1, 'frontend', { sortOrder: 1 })]
    const skills = [
      makeSkill(11, 'typescript', 1, 5),
      makeSkill(10, 'nextjs', 1, 1),
      makeSkill(12, 'cloudflare', 2, 2),
    ]

    const { groups: mapped } = mapSkillGroupsAndSkills(groups, skills, 'en')
    expect(mapped.map((group) => group.slug)).toEqual(['frontend', 'backend'])
    expect(mapped[0]?.skills.map((skill) => skill.slug)).toEqual(['nextjs', 'typescript'])
  })

  it('omits groups with zero published skills (FR-021 clean omission)', () => {
    const groups = [makeGroup(1, 'frontend'), makeGroup(2, 'empty-group')]
    const { groups: mapped } = mapSkillGroupsAndSkills(groups, [makeSkill(10, 'nextjs', 1)], 'en')
    expect(mapped.map((group) => group.slug)).toEqual(['frontend'])
  })

  it('drops draft groups and draft skills from both views', () => {
    const groups = [makeGroup(1, 'frontend'), makeGroup(2, 'draft-group', { status: 'draft' })]
    const skills = [
      makeSkill(10, 'nextjs', 1),
      makeSkill(11, 'draft-skill', 1, 0, { status: 'draft' }),
      makeSkill(12, 'orphan-skill', 2),
    ]

    const { groups: mapped, skillsById } = mapSkillGroupsAndSkills(groups, skills, 'en')
    expect(mapped).toHaveLength(1)
    expect(mapped[0]?.skills.map((skill) => skill.slug)).toEqual(['nextjs'])
    expect(skillsById.has(10)).toBe(true)
    expect(skillsById.has(11)).toBe(false)
    expect(skillsById.has(12)).toBe(false)
  })

  it('exposes a public skillsById lookup for the project join', () => {
    const { skillsById } = mapSkillGroupsAndSkills([makeGroup(1, 'frontend')], [makeSkill(10, 'nextjs', 1)], 'ar')
    expect(skillsById.get(10)).toEqual({ slug: 'nextjs', name: 'nextjs AR' })
  })
})

describe('mapProjectCard (PublicProjectCard contract)', () => {
  const { skillsById } = mapSkillGroupsAndSkills(
    [makeGroup(1, 'frontend'), makeGroup(2, 'backend')],
    [makeSkill(10, 'nextjs', 1), makeSkill(12, 'cloudflare', 2)],
    'en',
  )

  it('maps the card fields and joins skills through the lookup', () => {
    const doc = makeProject(1, 'case-one', { skills: [10, 12, 999] })
    const card = mapProjectCard(doc, skillsById, 'en')

    expect(card).toEqual({
      slug: 'case-one',
      category: 'client',
      featured: false,
      title: 'case-one title EN',
      summary: 'Summary EN',
      outcomeHeadline: 'Outcome headline EN',
      year: '2026',
      skills: [
        { slug: 'nextjs', name: 'nextjs EN' },
        { slug: 'cloudflare', name: 'cloudflare EN' },
      ],
    })
    // Unknown relationship ids (999) are skipped, not rendered broken.
    expect(card.skills).toHaveLength(2)
  })

  it('resolves the Arabic locale and maps featured/category', () => {
    const doc = makeProject(1, 'case-one', { category: 'open-source', featured: true })
    const card = mapProjectCard(doc, skillsById, 'ar')
    expect(card.title).toBe('case-one title AR')
    expect(card.category).toBe('open-source')
    expect(card.featured).toBe(true)
  })

  it('exposes the first complete metric as primaryMetric', () => {
    const doc = makeProject(1, 'case-one', {
      metrics: [
        { value: { en: '', ar: '' }, label: { en: 'Broken', ar: 'Broken AR' } },
        { value: { en: '4.1s → 1.3s', ar: '4.1s → 1.3s' }, label: { en: 'Mobile LCP', ar: 'LCP على الموبايل' } },
      ],
    })
    const card = mapProjectCard(doc, skillsById, 'en')
    expect(card.primaryMetric).toEqual({ value: '4.1s → 1.3s', label: 'Mobile LCP' })
  })

  it('omits primaryMetric when there are no usable metrics', () => {
    const card = mapProjectCard(makeProject(1, 'case-one'), skillsById, 'en')
    expect(card.primaryMetric).toBeUndefined()
  })

  it('reads an empty year as an empty string, never undefined', () => {
    const card = mapProjectCard(makeProject(1, 'case-one', { year: null }), skillsById, 'en')
    expect(card.year).toBe('')
  })
})

describe('selectFeaturedProjects (Home featured cap)', () => {
  const card = (slug: string, featured: boolean): PublicProjectCard => ({
    slug,
    category: 'client',
    featured,
    title: slug,
    summary: 's',
    outcomeHeadline: 'o',
    year: '2026',
    skills: [],
  })

  it('caps the featured selection at 3, preserving the incoming order', () => {
    const selected = selectFeaturedProjects([
      card('one', true),
      card('two', false),
      card('three', true),
      card('four', true),
      card('five', true),
    ])
    expect(selected.map((c) => c.slug)).toEqual(['one', 'three', 'four'])
  })

  it('returns an empty list when nothing is featured', () => {
    expect(selectFeaturedProjects([card('one', false)])).toEqual([])
  })
})

describe('filterProjects (category + skill combination)', () => {
  const cards: PublicProjectCard[] = [
    { slug: 'alpha', category: 'client', featured: false, title: 'a', summary: 's', outcomeHeadline: 'o', year: '2026', skills: [{ slug: 'cloudflare', name: 'Cloudflare' }] },
    { slug: 'beta', category: 'product', featured: false, title: 'b', summary: 's', outcomeHeadline: 'o', year: '2026', skills: [{ slug: 'nextjs', name: 'Next.js' }, { slug: 'typescript', name: 'TypeScript' }] },
    { slug: 'gamma', category: 'open-source', featured: false, title: 'c', summary: 's', outcomeHeadline: 'o', year: '2025', skills: [] },
  ]

  it('returns everything without filters', () => {
    expect(filterProjects(cards, {})).toHaveLength(3)
  })

  it('filters by category only', () => {
    expect(filterProjects(cards, { category: 'product' }).map((c) => c.slug)).toEqual(['beta'])
  })

  it('filters by skill slug only', () => {
    expect(filterProjects(cards, { skill: 'nextjs' }).map((c) => c.slug)).toEqual(['beta'])
  })

  it('combines one category AND one skill', () => {
    expect(filterProjects(cards, { category: 'product', skill: 'nextjs' }).map((c) => c.slug)).toEqual(['beta'])
    expect(filterProjects(cards, { category: 'client', skill: 'nextjs' })).toEqual([])
  })
})

describe('mapCaseStudy (PublicCaseStudy contract, FR-007)', () => {
  const { skillsById } = mapSkillGroupsAndSkills(
    [makeGroup(1, 'frontend')],
    [makeSkill(10, 'nextjs', 1)],
    'en',
  )

  const alpha = makeProject(1, 'case-alpha', { sortOrder: 0 })
  const beta = makeProject(2, 'case-beta', {
    sortOrder: 1,
    category: 'product',
    featured: true,
    skills: [10],
    liveUrl: 'https://example.com/beta-live',
    repoUrl: 'https://github.com/example/beta-repo',
    metrics: [
      { value: { en: '4.1s → 1.3s', ar: '4.1s → 1.3s' }, label: { en: 'Mobile LCP', ar: 'LCP على الموبايل' }, source: { en: 'Lighthouse CI, Nov 2026', ar: 'Lighthouse CI، نوفمبر ٢٠٢٦' } },
      { value: { en: '0 JS', ar: '0 JS' }, label: { en: 'Client JS shipped', ar: 'جافاسكريبت للعميل' } },
    ],
    decisions: [
      { decision: { en: 'Server components only', ar: 'مكونات سيرفر بس' }, alternatives: { en: 'A client-side SPA', ar: 'تطبيق صفحة واحدة على العميل' }, rationale: { en: 'No-JS budget (FR-003)', ar: 'ميزانية بدون جافاسكريبت' } },
    ],
    diagramSrc: '/images/e2e/beta-diagram.svg',
    diagramAlt: { en: 'Architecture diagram', ar: 'مخطط البنية' },
    hardPart: { en: 'RTL metrics scramble.', ar: 'اتجاه الأرقام في العربي.' },
    hardPartSnippet: "const dir = locale === 'ar' ? 'rtl' : 'ltr'",
    hardPartSnippetCaption: { en: 'Direction resolution', ar: 'تحديد الاتجاه' },
    learnings: { en: 'Ship less JS.', ar: 'شحن جافاسكريبت أقل.' },
    visuals: [
      { kind: 'image', layout: 'standard', src: '/images/e2e/beta-home.png', alt: { en: 'Home page', ar: 'الصفحة الرئيسية' }, caption: { en: 'The home page', ar: 'الصفحة الرئيسية' } },
      { kind: 'video', layout: 'mobile', src: '/videos/e2e/beta-rtl.mp4' },
    ],
  })
  const gamma = makeProject(3, 'case-gamma', { sortOrder: 2 })

  it('maps the full study with every optional section present', () => {
    const study = mapCaseStudy(beta, [alpha, beta, gamma], skillsById, 'en')

    expect(study.slug).toBe('case-beta')
    expect(study.category).toBe('product')
    expect(study.isNda).toBe(false)
    expect(study.clientOrContext).toBe('Client EN')
    expect(study.duration).toBe('6 weeks')
    expect(study.role).toBe('Solo developer')
    expect(study.teamSize).toBe('1')
    expect(study.contextProblem).toBe('Problem EN')
    expect(study.roleAndAi).toBe('Role EN')
    expect(study.outcome).toBe('Outcome text EN')
    expect(study.liveUrl).toBe('https://example.com/beta-live')
    expect(study.repoUrl).toBe('https://github.com/example/beta-repo')
    expect(study.metrics).toEqual([
      { value: '4.1s → 1.3s', label: 'Mobile LCP', source: 'Lighthouse CI, Nov 2026' },
      { value: '0 JS', label: 'Client JS shipped' },
    ])
    expect(study.decisions).toEqual([
      { decision: 'Server components only', alternatives: 'A client-side SPA', rationale: 'No-JS budget (FR-003)' },
    ])
    expect(study.diagram).toEqual({ src: '/images/e2e/beta-diagram.svg', alt: 'Architecture diagram' })
    expect(study.hardPart).toBe('RTL metrics scramble.')
    expect(study.hardPartSnippet).toBe("const dir = locale === 'ar' ? 'rtl' : 'ltr'")
    expect(study.hardPartSnippetCaption).toBe('Direction resolution')
    expect(study.learnings).toBe('Ship less JS.')
    expect(study.visuals).toEqual([
      { kind: 'image', layout: 'standard', src: '/images/e2e/beta-home.png', alt: 'Home page', caption: 'The home page' },
      { kind: 'video', layout: 'mobile', src: '/videos/e2e/beta-rtl.mp4' },
    ])
    expect(study.skills).toEqual([{ slug: 'nextjs', name: 'nextjs EN' }])
  })

  it('computes prev/next across all published projects ordered by sortOrder', () => {
    const betaStudy = mapCaseStudy(beta, [alpha, beta, gamma], skillsById, 'en')
    expect(betaStudy.prev).toEqual({ slug: 'case-alpha', title: 'case-alpha title EN' })
    expect(betaStudy.next).toEqual({ slug: 'case-gamma', title: 'case-gamma title EN' })

    const first = mapCaseStudy(alpha, [alpha, beta, gamma], skillsById, 'en')
    expect(first.prev).toBeUndefined()
    expect(first.next).toEqual({ slug: 'case-beta', title: 'case-beta title EN' })

    const last = mapCaseStudy(gamma, [alpha, beta, gamma], skillsById, 'en')
    expect(last.prev).toEqual({ slug: 'case-beta', title: 'case-beta title EN' })
    expect(last.next).toBeUndefined()
  })

  it('omits empty optional sections cleanly (FR-021)', () => {
    const study = mapCaseStudy(gamma, [alpha, beta, gamma], skillsById, 'en')

    expect(study.liveUrl).toBeUndefined()
    expect(study.repoUrl).toBeUndefined()
    expect(study.metrics).toEqual([])
    expect(study.decisions).toEqual([])
    expect(study.diagram).toBeUndefined()
    expect(study.hardPart).toBeUndefined()
    expect(study.hardPartSnippet).toBeUndefined()
    expect(study.hardPartSnippetCaption).toBeUndefined()
    expect(study.learnings).toBeUndefined()
    expect(study.visuals).toEqual([])
    // Required core narrative is always present.
    expect(study.contextProblem).toBe('Problem EN')
    expect(study.outcome).toBe('Outcome text EN')
  })

  it('omits the diagram when the src is set but the alt is empty (alt always present)', () => {
    const doc = makeProject(4, 'case-delta', { diagramSrc: '/images/d.png', diagramAlt: { en: '', ar: '' } })
    expect(mapCaseStudy(doc, [doc], skillsById, 'en').diagram).toBeUndefined()
  })

  it('defaults visual kind/layout and drops empty alt/caption', () => {
    const doc = makeProject(4, 'case-delta', {
      visuals: [{ kind: null, layout: null, src: '/images/d.png' }],
    })
    expect(mapCaseStudy(doc, [doc], skillsById, 'en').visuals).toEqual([
      { kind: 'image', layout: 'standard', src: '/images/d.png' },
    ])
  })

  it('resolves the Arabic locale and keeps the NDA flag', () => {
    const doc = makeProject(5, 'case-epsilon', { isNda: true })
    const study = mapCaseStudy(doc, [doc], skillsById, 'ar')
    expect(study.title).toBe('case-epsilon title AR')
    expect(study.role).toBe('مطور مستقل')
    expect(study.isNda).toBe(true)
  })

  it('resolves coverImage on project cards only from image visuals with alt text', () => {
    const withImage = makeProject(6, 'with-img', {
      visuals: [
        { kind: 'video', layout: 'mobile', src: '/videos/demo.mp4' },
        {
          kind: 'image',
          layout: 'standard',
          src: '/demo/atelier-rosa-preview.jpg',
          alt: { en: 'Preview EN', ar: 'معاينة بالعربي' },
        },
      ],
    })
    expect(mapProjectCard(withImage, skillsById, 'en').coverImage).toEqual({
      src: '/demo/atelier-rosa-preview.jpg',
      alt: 'Preview EN',
    })
    expect(mapProjectCard(withImage, skillsById, 'ar').coverImage).toEqual({
      src: '/demo/atelier-rosa-preview.jpg',
      alt: 'معاينة بالعربي',
    })

    const missingAlt = makeProject(7, 'missing-alt', {
      visuals: [{ kind: 'image', layout: 'standard', src: '/demo/atelier-rosa-preview.jpg' }],
    })
    expect(mapProjectCard(missingAlt, skillsById, 'en').coverImage).toBeUndefined()
  })
})
