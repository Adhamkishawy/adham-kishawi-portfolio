import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'

import { getPayload, type Payload, type PayloadRequest } from 'payload'

import config from '@payload-config'

// T055 (US3): the dashboard publish gate across ALL 8 Feature 002 collections
// and BOTH globals, on this file's own fresh Miniflare D1 (tests/int/setup.ts).
// next/cache is mocked (same as site-settings.int.spec.ts) so the revalidation
// assertions target the revalidateTag call itself, and PUBLIC_SITE_URL /
// REVALIDATE_SECRET are unset so a save can never POST to any live site.
const { revalidateTagMock } = vi.hoisted(() => ({ revalidateTagMock: vi.fn() }))
vi.mock('next/cache', () => ({
  revalidateTag: revalidateTagMock,
  unstable_cache: (fn: unknown) => fn,
  cacheTag: vi.fn(),
  cacheLife: vi.fn(),
}))

/** A filled EN + AR pair; per-test mutations then break one side on purpose. */
const both = (text: string) => ({ en: `EN ${text}`, ar: `عربي ${text}` })

/** Unique per call: the D1 is fresh per run, but slugs collide inside the file. */
let seq = 0
const uniqueSlug = (prefix: string) => `${prefix}-${Date.now().toString(36)}-${(seq++).toString(36)}`

let payload: Payload
let originalSiteUrl: string | undefined
let originalRevalidateSecret: string | undefined

/**
 * Runs the operation and returns the rejection text (message + serialized error
 * data) — Payload collects per-field validator messages in `data.errors`.
 */
async function rejectionText(operation: Promise<unknown>): Promise<string> {
  try {
    await operation
  } catch (error) {
    const err = error as { message?: unknown; data?: unknown }
    let details = ''
    try {
      details = JSON.stringify(err.data ?? {})
    } catch {
      details = '[unserializable]'
    }
    return `${String(err.message ?? '')} ${details}`
  }
  throw new Error('Expected the operation to be rejected, but Payload accepted it')
}

// --- Valid record builders (data-model.md §2): publish-ready, then broken ---

const validProject = () => ({
  slug: uniqueSlug('proj'),
  category: 'client' as const,
  featured: false,
  sortOrder: 0,
  status: 'published' as const,
  title: both('Title'),
  summary: both('Summary'),
  outcomeHeadline: both('Outcome headline'),
  clientOrContext: both('Client'),
  year: '2026',
  duration: both('6 weeks'),
  role: both('Solo developer'),
  teamSize: both('1 developer'),
  contextProblem: both('Context and problem'),
  roleAndAi: both('My role and the AI part'),
  outcome: both('Outcome'),
})

const validService = () => ({
  title: both('Landing page'),
  idealFor: both('Founders'),
  summary: both('A fast landing page.'),
  sortOrder: 0,
  status: 'published' as const,
})

const validAboutProfile = () => ({
  heroHeadline: both('Hero headline'),
  primaryCtaHiring: both('For hiring teams'),
  primaryCtaClient: both('Start a project'),
  story: both('Story'),
  resumeSummary: both('Resume summary'),
})

const validPrivacy = () => ({
  lastUpdated: '2026-12-10',
  intro: both('Intro'),
  sections: [{ heading: both('Heading'), body: both('Body') }],
})

describe('content publish gate (US3: T055)', () => {
  beforeAll(async () => {
    // Keep the test hermetic (same contract as site-settings.int.spec.ts).
    originalSiteUrl = process.env.PUBLIC_SITE_URL
    originalRevalidateSecret = process.env.REVALIDATE_SECRET
    delete (process.env as Record<string, string | undefined>).PUBLIC_SITE_URL
    delete (process.env as Record<string, string | undefined>).REVALIDATE_SECRET

    payload = await getPayload({ config })
    // Canary: this file owns its own empty D1 and never touches users.
    const users = await payload.count({ collection: 'users', overrideAccess: true })
    expect(users.totalDocs).toBe(0)
  })

  afterAll(() => {
    if (originalSiteUrl !== undefined) {
      process.env.PUBLIC_SITE_URL = originalSiteUrl
    }
    if (originalRevalidateSecret !== undefined) {
      process.env.REVALIDATE_SECRET = originalRevalidateSecret
    }
  })

  /**
   * A PayloadRequest built from a real Request (headers behave like the REST
   * layer) extended with what access control reads — the same shape
   * auth.int.spec.ts builds for its endpoint handlers.
   */
  function makeReq(user?: Record<string, unknown>): PayloadRequest {
    const req = new Request('http://localhost/api/skills') as PayloadRequest
    Object.assign(req, {
      payload,
      user,
      context: {},
      transactionID: null,
      t: (key: string) => key,
      i18n: { language: 'en', t: (key: string) => key },
    })
    return req
  }

  // Loose Local-API wrappers so the data-driven tag table below stays untyped.
  const createAny = (collection: string, data: Record<string, unknown>) =>
    payload.create({
      collection: collection as 'projects',
      data: data as never,
      overrideAccess: true,
    })
  const deleteAny = (collection: string, id: number) =>
    payload.delete({ collection: collection as 'projects', id, overrideAccess: true })

  describe('draft partial saves vs publish blocking (all 8 collections)', () => {
    /** Minimal EN-only draft records: every plain-required field, no Arabic. */
    const draftCases = () => [
      {
        collection: 'skill-groups',
        data: { slug: uniqueSlug('group'), name: { en: 'Frontend', ar: '' }, sortOrder: 0, status: 'draft' },
      },
      {
        collection: 'skills',
        data: { slug: uniqueSlug('skill'), name: { en: 'Next.js', ar: '' }, sortOrder: 0, status: 'draft' },
      },
      {
        collection: 'projects',
        data: { slug: uniqueSlug('proj'), category: 'client', sortOrder: 0, status: 'draft', title: { en: 'EN only', ar: '' } },
      },
      {
        collection: 'timeline-entries',
        data: {
          entryType: 'experience',
          organization: { en: 'Studio', ar: '' },
          title: { en: 'Developer', ar: '' },
          timeframe: { en: '2024 – Present', ar: '' },
          sortOrder: 0,
          status: 'draft',
        },
      },
      {
        collection: 'services',
        data: {
          title: { en: 'Landing page', ar: '' },
          idealFor: { en: 'Founders', ar: '' },
          summary: { en: 'Fast page.', ar: '' },
          sortOrder: 0,
          status: 'draft',
        },
      },
      {
        collection: 'process-steps',
        data: {
          stepNumber: 1,
          title: { en: 'Scope call', ar: '' },
          description: { en: 'One call.', ar: '' },
          sortOrder: 0,
          status: 'draft',
        },
      },
      {
        collection: 'testimonials',
        data: {
          authorName: { en: 'Sara', ar: '' },
          authorRole: { en: 'Founder', ar: '' },
          quote: { en: 'Great work.', ar: '' },
          sortOrder: 0,
          status: 'draft',
        },
      },
      {
        collection: 'faq-entries',
        data: {
          topic: 'general',
          question: { en: 'How?', ar: '' },
          answer: { en: 'Like this.', ar: '' },
          sortOrder: 0,
          status: 'draft',
        },
      },
    ]

    it('saves every collection as a draft with English-only text (FR-018)', async () => {
      for (const { collection, data } of draftCases()) {
        const saved = await createAny(collection, data)
        expect(saved.id).toBeTruthy()
      }
    })

    it('rejects publishing each collection with Arabic missing and names Arabic (FR-011)', async () => {
      // A skill-group first so the skills case can carry a group and isolate
      // the bilingual error from the publish-required group error.
      const group = await payload.create({
        collection: 'skill-groups',
        overrideAccess: true,
        data: { slug: uniqueSlug('group'), name: both('Frontend'), sortOrder: 0, status: 'published' },
      })

      const cases = [
        {
          collection: 'skill-groups',
          data: { slug: uniqueSlug('group'), name: { en: 'Frontend', ar: '' }, sortOrder: 0, status: 'published' },
        },
        {
          collection: 'skills',
          data: { slug: uniqueSlug('skill'), name: { en: 'Next.js', ar: '' }, group: group.id, sortOrder: 0, status: 'published' },
        },
        {
          collection: 'projects',
          data: {
            ...validProject(),
            title: { en: 'EN only', ar: '' },
            summary: { en: 'EN only', ar: '' },
            outcomeHeadline: { en: 'EN only', ar: '' },
            clientOrContext: { en: 'EN only', ar: '' },
            duration: { en: 'EN only', ar: '' },
            role: { en: 'EN only', ar: '' },
            teamSize: { en: 'EN only', ar: '' },
            contextProblem: { en: 'EN only', ar: '' },
            roleAndAi: { en: 'EN only', ar: '' },
            outcome: { en: 'EN only', ar: '' },
          },
        },
        {
          collection: 'timeline-entries',
          data: {
            entryType: 'experience',
            organization: { en: 'Studio', ar: '' },
            title: { en: 'Developer', ar: '' },
            timeframe: { en: '2024', ar: '' },
            sortOrder: 0,
            status: 'published',
          },
        },
        {
          collection: 'services',
          data: {
            ...validService(),
            title: { en: 'Landing page', ar: '' },
            idealFor: { en: 'Founders', ar: '' },
            summary: { en: 'Fast page.', ar: '' },
          },
        },
        {
          collection: 'process-steps',
          data: {
            stepNumber: 2,
            title: { en: 'Scope call', ar: '' },
            description: { en: 'One call.', ar: '' },
            sortOrder: 0,
            status: 'published',
          },
        },
        {
          collection: 'testimonials',
          data: {
            authorName: { en: 'Sara', ar: '' },
            authorRole: { en: 'Founder', ar: '' },
            quote: { en: 'Great work.', ar: '' },
            sortOrder: 0,
            status: 'published',
          },
        },
        {
          collection: 'faq-entries',
          data: {
            topic: 'general',
            question: { en: 'How?', ar: '' },
            answer: { en: 'Like this.', ar: '' },
            sortOrder: 0,
            status: 'published',
          },
        },
      ]

      for (const { collection, data } of cases) {
        const text = await rejectionText(createAny(collection, data))
        expect(text, collection).toMatch(/Arabic|العربي/)
      }
    })

    it('rejects publishing with English missing and names English (both directions)', async () => {
      for (const data of [
        { slug: uniqueSlug('group'), name: { en: '', ar: 'الواجهة' }, sortOrder: 0, status: 'published' },
        { ...validService(), title: { en: '', ar: 'صفحة هبوط' } },
      ]) {
        const collection = 'slug' in data ? 'skill-groups' : 'services'
        const text = await rejectionText(createAny(collection, data))
        expect(text).toMatch(/English|الإنجليزي/)
      }
    })
  })

  describe('globals publish gate (about-profile, privacy-policy)', () => {
    it('rejects an about-profile save with Arabic missing and names Arabic', async () => {
      const data = validAboutProfile()
      data.story = { en: data.story.en, ar: '' }
      const text = await rejectionText(
        payload.updateGlobal({ slug: 'about-profile', overrideAccess: true, data }),
      )
      expect(text).toMatch(/Arabic|العربي/)
    })

    it('rejects an about-profile photo without paired bilingual alt (FR-025)', async () => {
      const text = await rejectionText(
        payload.updateGlobal({
          slug: 'about-profile',
          overrideAccess: true,
          data: { ...validAboutProfile(), photoSrc: '/images/adham.webp' },
        }),
      )
      expect(text).toMatch(/alt text|النص البديل/)
    })

    it('rejects unsafe about-profile photoSrc / cvPdfEn asset refs', async () => {
      const badPhoto = await rejectionText(
        payload.updateGlobal({
          slug: 'about-profile',
          overrideAccess: true,
          data: {
            ...validAboutProfile(),
            photoSrc: 'http://cdn.example.com/me.jpg',
            photoAlt: both('Photo'),
          },
        }),
      )
      expect(badPhoto).toContain('https://')

      const badCv = await rejectionText(
        payload.updateGlobal({
          slug: 'about-profile',
          overrideAccess: true,
          data: { ...validAboutProfile(), cvPdfEn: '../secret/cv.pdf' },
        }),
      )
      expect(badCv).toContain('https://')
    })

    it('rejects a privacy-policy save with Arabic missing and names Arabic', async () => {
      const text = await rejectionText(
        payload.updateGlobal({
          slug: 'privacy-policy',
          overrideAccess: true,
          data: { ...validPrivacy(), intro: { en: 'Intro', ar: '' } },
        }),
      )
      expect(text).toMatch(/Arabic|العربي/)
    })

    it('rejects a privacy-policy date that matches the shape but is not a calendar date', async () => {
      const text = await rejectionText(
        payload.updateGlobal({
          slug: 'privacy-policy',
          overrideAccess: true,
          data: { ...validPrivacy(), lastUpdated: '2026-02-30' },
        }),
      )
      expect(text).toMatch(/YYYY-MM-DD/)
    })
  })

  describe('cross-field & format validators', () => {
    it('Skills: publishing without a group is blocked (§2.2)', async () => {
      const text = await rejectionText(
        payload.create({
          collection: 'skills',
          overrideAccess: true,
          data: { slug: uniqueSlug('skill'), name: both('Next.js'), sortOrder: 0, status: 'published' },
        }),
      )
      expect(text).toMatch(/skill group|مجموعة للمهارة/)
    })

    it('Skills: slugs are trimmed + lowercased, and a slug with spaces is rejected', async () => {
      const normalized = await payload.create({
        collection: 'skills',
        overrideAccess: true,
        data: { slug: 'My-Slug', name: both('X'), sortOrder: 0, status: 'draft' },
      })
      expect(normalized.slug).toBe('my-slug')

      // ' Next Js ' normalizes to 'next js' — a space survives, so it is rejected.
      const text = await rejectionText(
        payload.create({
          collection: 'skills',
          overrideAccess: true,
          data: { slug: ' Next Js ', name: both('X'), sortOrder: 0, status: 'draft' },
        }),
      )
      expect(text).toMatch(/lowercase|حروف إنجليزية/)
    })

    it('Projects: liveUrl / repoUrl must be https:// links (http, javascript:, bare domain rejected)', async () => {
      for (const field of ['liveUrl', 'repoUrl']) {
        for (const bad of ['http://example.com/x', 'javascript:alert(1)', 'example.com/x']) {
          const text = await rejectionText(
            payload.create({
              collection: 'projects',
              overrideAccess: true,
              data: { ...validProject(), [field]: bad },
            }),
          )
          expect(text, `${field}: ${bad}`).toContain('https://')
        }
      }
      const ok = await payload.create({
        collection: 'projects',
        overrideAccess: true,
        data: { ...validProject(), liveUrl: 'https://example.com/live', repoUrl: 'https://github.com/x/y' },
      })
      expect(ok.liveUrl).toBe('https://example.com/live')
    })

    it('Projects: diagramSrc needs the paired bilingual diagramAlt on publish (FR-025)', async () => {
      const text = await rejectionText(
        payload.create({
          collection: 'projects',
          overrideAccess: true,
          data: { ...validProject(), diagramSrc: '/images/work/diagram.svg' },
        }),
      )
      expect(text).toMatch(/alt text|النص البديل/)
    })

    it('Projects: an image visual needs bilingual alt on publish, a video does not', async () => {
      const image = await rejectionText(
        payload.create({
          collection: 'projects',
          overrideAccess: true,
          data: {
            ...validProject(),
            visuals: [{ kind: 'image', layout: 'standard', src: '/images/work/shot.png' }],
          },
        }),
      )
      expect(image).toMatch(/alt text|النص البديل/)

      const video = await payload.create({
        collection: 'projects',
        overrideAccess: true,
        data: {
          ...validProject(),
          visuals: [{ kind: 'video', layout: 'standard', src: '/videos/work/flow.mp4' }],
        },
      })
      expect(video.visuals).toHaveLength(1)
    })

    it('Projects: diagramSrc / visuals src must be safe asset refs (../ and http:// rejected)', async () => {
      for (const bad of ['../etc/passwd', 'http://cdn.example.com/x.png']) {
        const diagram = await rejectionText(
          payload.create({
            collection: 'projects',
            overrideAccess: true,
            data: { ...validProject(), diagramSrc: bad, diagramAlt: both('Diagram') },
          }),
        )
        expect(diagram, bad).toContain('https://')

        const visual = await rejectionText(
          payload.create({
            collection: 'projects',
            overrideAccess: true,
            data: {
              ...validProject(),
              visuals: [{ kind: 'image', layout: 'standard', src: bad, alt: both('Shot') }],
            },
          }),
        )
        expect(visual, bad).toContain('https://')
      }
    })

    it('Projects: adding an image visual without alt to a PUBLISHED project is blocked on row updates too', async () => {
      // Payload merges doc + patch before validating, so the row validator sees
      // status 'published' and the merged row — the gate must fire on updates.
      const project = await payload.create({
        collection: 'projects',
        overrideAccess: true,
        data: validProject(),
      })
      const text = await rejectionText(
        payload.update({
          collection: 'projects',
          id: project.id,
          overrideAccess: true,
          data: { visuals: [{ kind: 'image', layout: 'standard', src: '/images/work/late.png' }] },
        }),
      )
      expect(text).toMatch(/alt text|النص البديل/)

      // The draft counterpart may finish its alt text later (FR-018).
      const draft = await payload.create({
        collection: 'projects',
        overrideAccess: true,
        data: { ...validProject(), status: 'draft' },
      })
      await expect(
        payload.update({
          collection: 'projects',
          id: draft.id,
          overrideAccess: true,
          data: { visuals: [{ kind: 'image', layout: 'standard', src: '/images/work/draft.png' }] },
        }),
      ).resolves.toBeTruthy()
    })

    it('Services: a one-sided startingPrice is blocked on publish and names Arabic', async () => {
      const text = await rejectionText(
        payload.create({
          collection: 'services',
          overrideAccess: true,
          data: { ...validService(), startingPrice: { en: 'Starting at $500', ar: '' } },
        }),
      )
      expect(text).toMatch(/Arabic|العربي/)
    })
  })

  describe('revalidation hooks (FR-019, data-model.md §1.4)', () => {
    it('drops the exact tag after every collection save and delete, and honours skipRevalidate', async () => {
      // Minimal DRAFT records (afterChange/afterDelete fire regardless of
      // status); each entry maps a collection to the tag its hooks drop.
      const cases: Array<{ collection: string; tag: string; data: () => Record<string, unknown> }> = [
        {
          collection: 'skill-groups',
          tag: 'skills',
          data: () => ({ slug: uniqueSlug('group'), name: both('G'), sortOrder: 0, status: 'draft' }),
        },
        {
          collection: 'skills',
          tag: 'skills',
          data: () => ({ slug: uniqueSlug('skill'), name: both('S'), sortOrder: 0, status: 'draft' }),
        },
        {
          collection: 'projects',
          tag: 'projects',
          data: () => ({ slug: uniqueSlug('proj'), category: 'client', sortOrder: 0, status: 'draft', title: both('T') }),
        },
        {
          collection: 'timeline-entries',
          tag: 'timeline',
          data: () => ({ entryType: 'experience', organization: both('O'), title: both('T'), timeframe: both('2024'), sortOrder: 0, status: 'draft' }),
        },
        {
          collection: 'services',
          tag: 'services',
          data: () => ({ title: both('T'), idealFor: both('F'), summary: both('S'), sortOrder: 0, status: 'draft' }),
        },
        {
          collection: 'process-steps',
          tag: 'services',
          data: () => ({ stepNumber: 3, title: both('T'), description: both('D'), sortOrder: 0, status: 'draft' }),
        },
        {
          collection: 'testimonials',
          tag: 'testimonials',
          data: () => ({ authorName: both('A'), authorRole: both('R'), quote: both('Q'), sortOrder: 0, status: 'draft' }),
        },
        {
          collection: 'faq-entries',
          tag: 'faq',
          data: () => ({ topic: 'general', question: both('Q'), answer: both('A'), sortOrder: 0, status: 'draft' }),
        },
      ]

      for (const { collection, tag, data } of cases) {
        revalidateTagMock.mockClear()
        const saved = await createAny(collection, data())
        expect(revalidateTagMock, `${collection} save`).toHaveBeenCalledWith(tag, { expire: 0 })

        revalidateTagMock.mockClear()
        await payload.create({
          collection: collection as 'projects',
          data: data() as never,
          overrideAccess: true,
          context: { skipRevalidate: true },
        })
        expect(revalidateTagMock, `${collection} skipRevalidate`).not.toHaveBeenCalled()

        revalidateTagMock.mockClear()
        await deleteAny(collection, saved.id)
        expect(revalidateTagMock, `${collection} delete`).toHaveBeenCalledWith(tag, { expire: 0 })
      }
    })

    it('drops about-profile / privacy-policy tags after global saves and honours skipRevalidate', async () => {
      revalidateTagMock.mockClear()
      await payload.updateGlobal({ slug: 'about-profile', overrideAccess: true, data: validAboutProfile() })
      expect(revalidateTagMock).toHaveBeenCalledWith('about-profile', { expire: 0 })

      revalidateTagMock.mockClear()
      await payload.updateGlobal({
        slug: 'privacy-policy',
        overrideAccess: true,
        data: validPrivacy(),
        context: { skipRevalidate: true },
      })
      expect(revalidateTagMock).not.toHaveBeenCalled()

      revalidateTagMock.mockClear()
      await payload.updateGlobal({ slug: 'privacy-policy', overrideAccess: true, data: validPrivacy() })
      expect(revalidateTagMock).toHaveBeenCalledWith('privacy-policy', { expire: 0 })
    })
  })

  describe('access control (FR-016a verifiedOnly)', () => {
    it('denies read/create/update/delete on collections and globals without a verified session', async () => {
      const target = await payload.create({
        collection: 'skills',
        overrideAccess: true,
        data: { slug: uniqueSlug('skill'), name: both('S'), sortOrder: 0, status: 'draft' },
      })

      // Anonymous, and logged-in-but-unverified (2FA on, no session cookie —
      // ownerVerified must fail closed). The fully verified pass is covered by
      // auth.int.spec.ts with the real cookie machinery.
      for (const req of [
        makeReq(),
        makeReq({ id: 1, email: 'x@example.test', collection: 'users', _sid: 'sid', twoFactor: { enabled: true } }),
      ]) {
        await expect(payload.find({ collection: 'skills', req, overrideAccess: false })).rejects.toThrow()
        await expect(
          payload.create({
            collection: 'skills',
            req,
            overrideAccess: false,
            data: { slug: uniqueSlug('skill'), name: both('S'), sortOrder: 0, status: 'draft' },
          }),
        ).rejects.toThrow()
        await expect(
          payload.update({
            collection: 'skills',
            id: target.id,
            req,
            overrideAccess: false,
            data: { sortOrder: 5 },
          }),
        ).rejects.toThrow()
        await expect(
          payload.delete({ collection: 'skills', id: target.id, req, overrideAccess: false }),
        ).rejects.toThrow()
        await expect(
          payload.findGlobal({ slug: 'about-profile', req, overrideAccess: false }),
        ).rejects.toThrow()
        await expect(
          payload.updateGlobal({
            slug: 'about-profile',
            req,
            overrideAccess: false,
            data: validAboutProfile(),
          }),
        ).rejects.toThrow()
        await expect(
          payload.findGlobal({ slug: 'privacy-policy', req, overrideAccess: false }),
        ).rejects.toThrow()
      }

      // The target survived every denied delete.
      await expect(
        payload.findByID({ collection: 'skills', id: target.id, overrideAccess: true }),
      ).resolves.toBeTruthy()
    })
  })
})
