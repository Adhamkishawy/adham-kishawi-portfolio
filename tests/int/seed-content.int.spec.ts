import { beforeAll, describe, expect, it } from 'vitest'

import { getPayload, type Payload } from 'payload'

import config from '@payload-config'

import { runSeed, type SeedSettingsJson } from '../../src/seed/run-seed'

import seedSettingsJson from '../../content/seed/site-settings.json'
import contentJson from '../../content/seed/portfolio-content.json'
import type { SeedContentJson } from '../../src/seed/seed-content'

/**
 * T065 (US5): the baseline content seed against a fresh isolated Miniflare D1
 * (tests/int/setup.ts gives every int file its own temp state dir).
 *
 * Contracts under test (data-model.md §6, FR-021, Principle VIII):
 * - a fresh seed creates about-profile, privacy-policy, starter skill-groups +
 *   skills, process-steps and EXACTLY ONE clearly-marked draft template
 *   project — while seeding ZERO testimonials and ZERO published projects;
 * - the public projects reader path stays empty (no draft template leaks);
 * - a re-run after owner edits keeps EVERYTHING (kept) — no overwrites, no
 *   duplicates.
 */

// Fake credentials: never the real owner's (tests only).
const OWNER_EMAIL = 'owner@example.test'
const OWNER_PASSWORD = 'not-a-real-password'

const settings = seedSettingsJson as SeedSettingsJson
const content = contentJson as SeedContentJson

describe('seedContent via runSeed (US5: honest baseline, idempotent)', () => {
  let payload: Payload

  beforeAll(async () => {
    // The D1 adapter pushes the schema itself during getPayload init (see
    // tests/int/seed.int.spec.ts), so only the connectivity check is needed.
    payload = await getPayload({ config })
    await payload.count({ collection: 'users', overrideAccess: true })
  })

  it('seeds the honest baseline on a fresh database', async () => {
    const result = await runSeed(payload, {
      ownerEmail: OWNER_EMAIL,
      ownerPassword: OWNER_PASSWORD,
      settings,
      content,
    })

    expect(result).toEqual({
      settings: 'created',
      owner: 'created',
      content: {
        aboutProfile: 'created',
        privacyPolicy: 'created',
        skillGroups: 'created',
        skills: 'created',
        processSteps: 'created',
        projects: 'created',
      },
    })

    // Globals carry the bilingual baseline.
    const profile = await payload.findGlobal({ slug: 'about-profile', overrideAccess: true })
    expect(profile?.heroHeadline?.en).toBe(content.aboutProfile.heroHeadline.en)
    expect(profile?.heroHeadline?.ar).toBe(content.aboutProfile.heroHeadline.ar)
    expect(profile?.resumeSummary?.en).toBeTruthy()
    expect(profile?.spokenLanguages?.length).toBe(content.aboutProfile.spokenLanguages?.length)

    const privacy = await payload.findGlobal({ slug: 'privacy-policy', overrideAccess: true })
    expect(privacy?.lastUpdated).toBe(content.privacyPolicy.lastUpdated)
    expect(privacy?.sections?.length).toBe(content.privacyPolicy.sections.length)

    // Collections: starter sets exactly, no more.
    const [groups, skills, steps, projects, testimonials] = await Promise.all([
      payload.count({ collection: 'skill-groups', overrideAccess: true }),
      payload.count({ collection: 'skills', overrideAccess: true }),
      payload.count({ collection: 'process-steps', overrideAccess: true }),
      payload.count({ collection: 'projects', overrideAccess: true }),
      payload.count({ collection: 'testimonials', overrideAccess: true }),
    ])
    expect(groups.totalDocs).toBe(content.skillGroups.length)
    expect(skills.totalDocs).toBe(content.skills.length)
    expect(steps.totalDocs).toBe(content.processSteps.length)
    expect(projects.totalDocs).toBe(content.projects.length)
    // Principle VIII: the baseline ships ZERO testimonials, ever.
    expect(testimonials.totalDocs).toBe(0)

    // Every seeded skill resolved its group relationship to a real id
    // (`depth: 0`, exactly how the public readers query skills).
    const skillDocs = await payload.find({
      collection: 'skills',
      depth: 0,
      overrideAccess: true,
      limit: 200,
    })
    for (const skill of skillDocs.docs) {
      expect(typeof skill.group, `skill "${skill.slug}" has no group`).toBe('number')
    }

    // The single project is the clearly-marked DRAFT template.
    const projectDocs = await payload.find({
      collection: 'projects',
      overrideAccess: true,
      limit: 10,
    })
    const template = projectDocs.docs[0]
    expect(template?.status).toBe('draft')
    expect(template?.slug).toBe(content.projects[0]?.slug)
    expect(template?.title?.en).toContain('TEMPLATE')
    expect(template?.title?.ar).toContain('قالب')
  })

  it('publishes nothing: the public projects reader path returns [] (no draft leak)', async () => {
    // getPublishedProjects is a 'use cache' function that needs Next's runtime,
    // so this checks its EXACT data path instead (src/lib/content/projects.ts):
    // depth 0, overrideAccess, status=published — FR-018's reader contract.
    const published = await payload.find({
      collection: 'projects',
      depth: 0,
      overrideAccess: true,
      limit: 200,
      where: { status: { equals: 'published' } },
    })
    expect(published.totalDocs).toBe(0)
    expect(published.docs).toHaveLength(0)
  })

  it('keeps owner edits and never duplicates on re-run (FR-021)', async () => {
    // Owner edits: a custom hero headline, a renamed skill, and one extra
    // custom skill group of the owner's own.
    await payload.updateGlobal({
      slug: 'about-profile',
      overrideAccess: true,
      data: { heroHeadline: { en: 'My custom headline', ar: 'عنواني المخصص' } },
    })

    const starterSkill = await payload.find({
      collection: 'skills',
      overrideAccess: true,
      limit: 1,
      where: { slug: { equals: 'nextjs' } },
    })
    expect(starterSkill.docs).toHaveLength(1)
    const skillId = starterSkill.docs[0]?.id
    expect(typeof skillId).toBe('number')
    if (typeof skillId === 'number') {
      await payload.update({
        collection: 'skills',
        id: skillId,
        overrideAccess: true,
        data: { name: { en: 'My custom Next.js', ar: 'Next.js بتاعي' } },
      })
    }

    await payload.create({
      collection: 'skill-groups',
      overrideAccess: true,
      data: {
        slug: 'my-extra-group',
        name: { en: 'My extra group', ar: 'مجموعتي الإضافية' },
        sortOrder: 50,
        status: 'draft',
      },
    })

    // Re-run — no owner credentials needed once the user exists.
    const result = await runSeed(payload, { settings, content })
    expect(result).toEqual({
      settings: 'kept',
      owner: 'kept',
      content: {
        aboutProfile: 'kept',
        privacyPolicy: 'kept',
        skillGroups: 'kept',
        skills: 'kept',
        processSteps: 'kept',
        projects: 'kept',
      },
    })

    // Every owner edit survived untouched...
    const profile = await payload.findGlobal({ slug: 'about-profile', overrideAccess: true })
    expect(profile?.heroHeadline?.en).toBe('My custom headline')
    expect(profile?.heroHeadline?.ar).toBe('عنواني المخصص')

    const renamed = await payload.find({
      collection: 'skills',
      overrideAccess: true,
      limit: 1,
      where: { slug: { equals: 'nextjs' } },
    })
    expect(renamed.docs[0]?.name?.en).toBe('My custom Next.js')

    // ...and nothing was duplicated (the extra group is still exactly one more).
    const [groups, skills, steps, projects, testimonials] = await Promise.all([
      payload.count({ collection: 'skill-groups', overrideAccess: true }),
      payload.count({ collection: 'skills', overrideAccess: true }),
      payload.count({ collection: 'process-steps', overrideAccess: true }),
      payload.count({ collection: 'projects', overrideAccess: true }),
      payload.count({ collection: 'testimonials', overrideAccess: true }),
    ])
    expect(groups.totalDocs).toBe(content.skillGroups.length + 1)
    expect(skills.totalDocs).toBe(content.skills.length)
    expect(steps.totalDocs).toBe(content.processSteps.length)
    expect(projects.totalDocs).toBe(content.projects.length)
    expect(testimonials.totalDocs).toBe(0)
  })
})
