import { readFileSync } from 'node:fs'
import { join } from 'node:path'

import { describe, expect, it, vi } from 'vitest'

import { seedContent, type SeedContentJson } from '@/seed/seed-content'

const content = JSON.parse(
  readFileSync(join(process.cwd(), 'content/seed/portfolio-content.json'), 'utf8'),
) as SeedContentJson

type Doc = Record<string, unknown> & { id: number }

/** In-memory Payload: the globals and collections `seedContent` touches. */
function fakePayload(
  initial: Record<string, Doc[]> = {},
  globals: Record<string, Record<string, unknown>> = {},
) {
  const db: Record<string, Doc[]> = structuredClone(initial)
  const store = structuredClone(globals)
  let id = 100
  const rows = (collection: string) => (db[collection] ??= [])
  const mocks = {
    findGlobal: vi.fn(async ({ slug }) => store[slug] ?? {}),
    updateGlobal: vi.fn(async ({ slug, data }) => {
      store[slug] = data
    }),
    find: vi.fn(async ({ collection }) => ({ docs: [...rows(collection)] })),
    count: vi.fn(async ({ collection }) => ({ totalDocs: rows(collection).length })),
    create: vi.fn(async ({ collection, data }) => {
      const doc = { id: ++id, ...data }
      rows(collection).push(doc)
      return doc
    }),
  }
  return { payload: mocks as never, mocks, db, store }
}

const created = (fake: ReturnType<typeof fakePayload>, collection: string) =>
  fake.mocks.create.mock.calls.map(([call]) => call).filter((c) => c.collection === collection)

const allCreated = {
  aboutProfile: 'created',
  privacyPolicy: 'created',
  skillGroups: 'created',
  skills: 'created',
  processSteps: 'created',
  projects: 'created',
}
const allKept = Object.fromEntries(Object.keys(allCreated).map((key) => [key, 'kept']))

describe('seedContent on a fresh database', () => {
  it('writes both globals and every collection, and reports them created', async () => {
    const fake = fakePayload()
    await expect(seedContent(fake.payload, content)).resolves.toEqual(allCreated)

    expect(fake.store['about-profile']!.heroHeadline).toEqual(content.aboutProfile.heroHeadline)
    expect(fake.store['privacy-policy']).toEqual({
      lastUpdated: content.privacyPolicy.lastUpdated,
      intro: content.privacyPolicy.intro,
      sections: content.privacyPolicy.sections,
    })
    expect(fake.db['skill-groups']).toHaveLength(content.skillGroups.length)
    expect(fake.db.skills).toHaveLength(content.skills.length)
    expect(fake.db['process-steps']).toHaveLength(content.processSteps.length)
    expect(fake.db.projects).toHaveLength(content.projects.length)
    expect(fake.db.testimonials).toBeUndefined()
  })

  it('writes with overrideAccess and without revalidating the live site', async () => {
    const fake = fakePayload()
    await seedContent(fake.payload, content)
    const writes = [...fake.mocks.create.mock.calls, ...fake.mocks.updateGlobal.mock.calls]
    for (const [call] of writes) {
      expect(call).toMatchObject({ overrideAccess: true, context: { skipRevalidate: true } })
    }
  })

  it('links each skill to the id of its group', async () => {
    const fake = fakePayload()
    await seedContent(fake.payload, content)
    for (const skill of content.skills) {
      const group = fake.db['skill-groups']!.find((doc) => doc.slug === skill.group)!
      expect(fake.db.skills!.find((doc) => doc.slug === skill.slug)!.group).toBe(group.id)
    }
  })

  it('creates in sort order without reordering the input', async () => {
    const reversed = structuredClone(content)
    reversed.skillGroups.reverse()
    reversed.skills.reverse()
    reversed.processSteps.reverse()
    const snapshot = structuredClone(reversed)
    const fake = fakePayload()
    await seedContent(fake.payload, reversed)
    for (const [collection, key] of [
      ['skill-groups', 'sortOrder'],
      ['skills', 'sortOrder'],
      ['process-steps', 'stepNumber'],
    ] as const) {
      const order = created(fake, collection).map((call) => call.data[key] as number)
      expect(order).toEqual([...order].sort((a, b) => a - b))
    }
    expect(reversed).toEqual(snapshot)
  })

  it('forces projects to draft even when the JSON says published', async () => {
    const tampered = structuredClone(content)
    for (const project of tampered.projects) (project as { status: string }).status = 'published'
    const fake = fakePayload()
    await seedContent(fake.payload, tampered)
    expect(fake.db.projects!.map((doc) => doc.status)).toEqual(tampered.projects.map(() => 'draft'))
  })

  it('omits unknown project skill slugs, and the key when none resolve', async () => {
    const custom = structuredClone(content)
    const template = custom.projects[0]!
    custom.projects = [
      { ...template, slug: 'mixed', skills: [custom.skills[0]!.slug, 'ghost'] },
      { ...template, slug: 'none', skills: ['ghost'] },
      { ...template, slug: 'absent', skills: undefined },
    ]
    const fake = fakePayload()
    await seedContent(fake.payload, custom)
    const [mixed, none, absent] = created(fake, 'projects')
    const known = fake.db.skills!.find((doc) => doc.slug === custom.skills[0]!.slug)!
    expect(mixed!.data.skills).toEqual([known.id])
    expect(none!.data).not.toHaveProperty('skills')
    expect(absent!.data).not.toHaveProperty('skills')
  })

  it('defaults the optional profile arrays to empty', async () => {
    const custom = structuredClone(content)
    delete custom.aboutProfile.values
    delete custom.aboutProfile.spokenLanguages
    const fake = fakePayload()
    await seedContent(fake.payload, custom)
    expect(fake.store['about-profile']).toMatchObject({ values: [], spokenLanguages: [] })
  })
})

describe('seedContent never overwrites (FR-021)', () => {
  it('a second run writes nothing and reports everything kept', async () => {
    const fake = fakePayload()
    await seedContent(fake.payload, content)
    fake.mocks.create.mockClear()
    fake.mocks.updateGlobal.mockClear()
    await expect(seedContent(fake.payload, content)).resolves.toEqual(allKept)
    expect(fake.mocks.create).not.toHaveBeenCalled()
    expect(fake.mocks.updateGlobal).not.toHaveBeenCalled()
  })

  it("keeps the owner's existing globals and rows, seeding only what is empty", async () => {
    const fake = fakePayload(
      { 'skill-groups': [{ id: 1, slug: 'mine' }] },
      {
        'about-profile': { heroHeadline: { en: 'Mine' } },
        'privacy-policy': { sections: [{}] },
      },
    )
    await expect(seedContent(fake.payload, content)).resolves.toEqual({
      ...allKept,
      processSteps: 'created',
      projects: 'created',
    })
    expect(fake.mocks.updateGlobal).not.toHaveBeenCalled()
    expect(created(fake, 'skill-groups')).toHaveLength(0)
    expect(created(fake, 'skills')).toHaveLength(0)
  })

  it.each([
    [{ heroHeadline: null }, { sections: null }],
    [{ heroHeadline: { en: null } }, { sections: [] }],
  ])('treats %j / %j as never seeded', async (profile, privacy) => {
    const fake = fakePayload({}, { 'about-profile': profile, 'privacy-policy': privacy })
    await seedContent(fake.payload, content)
    expect(fake.mocks.updateGlobal).toHaveBeenCalledTimes(2)
  })
})

describe('seedContent failures', () => {
  it('names the skill and group when a group reference is missing', async () => {
    const broken = structuredClone(content)
    broken.skills[0]!.group = 'ghost'
    await expect(seedContent(fakePayload().payload, broken)).rejects.toThrow(
      `skill "${broken.skills[0]!.slug}" references missing skill group "ghost"`,
    )
  })

  it('propagates a write error', async () => {
    const fake = fakePayload()
    fake.mocks.create.mockRejectedValueOnce(new Error('D1 down'))
    await expect(seedContent(fake.payload, content)).rejects.toThrow('D1 down')
  })

  it('writes nothing when a skill points at a missing group', async () => {
    const broken = structuredClone(content)
    broken.skills[0]!.group = 'ghost'
    const fake = fakePayload()
    await expect(seedContent(fake.payload, broken)).rejects.toThrow('missing skill group "ghost"')
    expect(fake.mocks.create).not.toHaveBeenCalled()
  })

  it('a re-run after a failure part-way through skills creates the missing skills', async () => {
    const fake = fakePayload()
    // Groups land, then the first skill write fails.
    fake.mocks.create.mockImplementation(async ({ collection, data }) => {
      if (collection === 'skills') throw new Error('D1 down')
      const rows = (fake.db[collection] ??= [])
      const doc = { id: rows.length + 1, ...data }
      rows.push(doc)
      return doc
    })
    await expect(seedContent(fake.payload, content)).rejects.toThrow('D1 down')
    expect(fake.db['skill-groups']).toHaveLength(content.skillGroups.length)

    const retry = fakePayload({ 'skill-groups': fake.db['skill-groups']! })
    const result = await seedContent(retry.payload, content)
    expect(result.skills).toBe('created')
    expect(result.skillGroups).toBe('kept')
    expect(created(retry, 'skill-groups')).toHaveLength(0)
    expect(retry.db.skills).toHaveLength(content.skills.length)
  })

  it("never adds skills under an owner's own groups", async () => {
    const fake = fakePayload({ 'skill-groups': [{ id: 1, slug: 'mine' }] })
    const result = await seedContent(fake.payload, content)
    expect(result.skills).toBe('kept')
    expect(created(fake, 'skills')).toHaveLength(0)
  })
})
