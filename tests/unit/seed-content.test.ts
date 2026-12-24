import { readFileSync } from 'node:fs'
import { join } from 'node:path'

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import {
  createBooks,
  createContentEntries,
  isDemoEntry,
  removeDemoEntries,
  type ContentEntriesJson,
} from '@/seed/content-entries'

const load = (name: string) =>
  JSON.parse(
    readFileSync(join(process.cwd(), 'content/seed', `${name}.json`), 'utf8'),
  ) as ContentEntriesJson
const starter = load('starter-content')
const dummy = load('dummy-preview')

type Doc = Record<string, unknown> & { id: number }

/** An in-memory Payload: enough of find/create/update/delete/count for the seeders. */
function fakePayload(initial: Record<string, Doc[]> = {}) {
  const db: Record<string, Doc[]> = structuredClone(initial)
  let id = 100
  const rows = (collection: string) => (db[collection] ??= [])
  const payload = {
    find: vi.fn(async ({ collection, where }) => ({
      docs: rows(collection).filter((doc) => !where?.slug || doc.slug === where.slug.equals),
    })),
    count: vi.fn(async ({ collection }) => ({ totalDocs: rows(collection).length })),
    create: vi.fn(async ({ collection, data }) => {
      rows(collection).push({ id: ++id, ...data })
      return { id }
    }),
    update: vi.fn(async ({ collection, id: target, data }) => {
      Object.assign(rows(collection).find((doc) => doc.id === target)!, data)
    }),
    delete: vi.fn(async ({ collection, where }) => {
      db[collection] = rows(collection).filter((doc) => !where.id.in.includes(doc.id))
    }),
  }
  return { payload: payload as never, mocks: payload, db }
}

beforeEach(() => {
  vi.spyOn(console, 'log').mockImplementation(() => {})
  vi.spyOn(console, 'warn').mockImplementation(() => {})
})
afterEach(() => vi.restoreAllMocks())

describe('seed data shapes', () => {
  it.each([
    ['starter', starter],
    ['dummy', dummy],
  ])('%s: unique slugs, valid enums, bilingual titles', (_name, content) => {
    const slugs = content.projects.map((project) => project.slug)
    expect(new Set(slugs).size).toBe(slugs.length)
    for (const slug of slugs) expect(slug).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/)
    for (const project of content.projects) {
      expect(['client', 'product', 'open-source']).toContain(project.category)
    }
    for (const entry of content.timeline) {
      expect(['experience', 'education']).toContain(entry.entryType)
    }
    for (const entry of content.faq) {
      expect(['hiring', 'freelance', 'pricing', 'technical', 'general']).toContain(entry.topic)
    }
    const titles = [
      ...content.projects.map((p) => p.title),
      ...content.services.map((s) => s.title),
      ...content.timeline.map((t) => t.organization),
      ...content.faq.map((f) => f.question),
      ...(content.books ?? []).map((b) => b.title),
    ]
    for (const title of titles) {
      expect(title.en.trim()).not.toBe('')
      expect(title.ar.trim()).not.toBe('')
    }
  })

  it('every dummy testimonial points at a dummy project', () => {
    const slugs = dummy.projects.map((project) => project.slug)
    for (const item of dummy.testimonials ?? []) expect(slugs).toContain(item.relatedProject)
  })
})

describe('createContentEntries', () => {
  it.each([
    ['starter', starter],
    ['dummy', dummy],
  ])('%s is idempotent: a re-run creates nothing', async (_name, content) => {
    const fake = fakePayload({ skills: [{ id: 1, slug: 'typescript' }] })
    await createContentEntries(fake.payload, content)
    const created = fake.mocks.create.mock.calls.length
    expect(fake.db.projects).toHaveLength(content.projects.length)
    for (const [call] of fake.mocks.create.mock.calls) {
      expect(call).toMatchObject({ overrideAccess: true, context: { skipRevalidate: true } })
      expect(call.data.status).toBe('published')
    }
    await createContentEntries(fake.payload, content)
    expect(fake.mocks.create).toHaveBeenCalledTimes(created)
    expect(fake.mocks.update).not.toHaveBeenCalled()
  })

  it('fills only an empty visuals array on an existing project', async () => {
    const project = {
      ...starter.projects[0]!,
      visuals: [{ kind: 'image' as const, layout: 'standard' as const, src: '/a.png' }],
    }
    const content = { projects: [project], services: [], timeline: [], faq: [] }
    const empty = fakePayload({ projects: [{ id: 1, slug: project.slug }] })
    await createContentEntries(empty.payload, content)
    expect(empty.mocks.update).toHaveBeenCalledOnce()
    const full = fakePayload({ projects: [{ id: 1, slug: project.slug, visuals: [{}] }] })
    await createContentEntries(full.payload, content)
    expect(full.mocks.update).not.toHaveBeenCalled()
  })

  it('links known skills and skips unknown ones with a warning', async () => {
    const project = { ...starter.projects[0]!, skills: ['known', 'ghost'] }
    const fake = fakePayload({ skills: [{ id: 5, slug: 'known' }] })
    await createContentEntries(fake.payload, {
      projects: [project],
      services: [],
      timeline: [],
      faq: [],
    })
    expect(fake.db.projects![0]!.skills).toEqual([5])
    expect(console.warn).toHaveBeenCalledWith(expect.stringContaining('ghost'))
  })

  it('seeds books only into an empty shelf', async () => {
    const owned = fakePayload({ books: [{ id: 1 }] })
    await createBooks(owned.payload, starter.books!)
    expect(owned.mocks.create).not.toHaveBeenCalled()
    const none = fakePayload()
    await createBooks(none.payload, [])
    expect(none.mocks.count).not.toHaveBeenCalled()
  })
})

describe('removeDemoEntries', () => {
  it('recognises the DEMO markers', () => {
    expect(isDemoEntry({ title: { en: ' DEMO — x' } }, 'title')).toBe(true)
    expect(isDemoEntry({ authorName: { en: 'Sample Client — Demo' } }, 'authorName')).toBe(true)
    expect(isDemoEntry({ title: { en: 'A demo day' } }, 'title')).toBe(false)
    expect(isDemoEntry(undefined, 'title')).toBe(false)
  })

  it('deletes only demo rows', async () => {
    const fake = fakePayload({
      services: [
        { id: 1, title: { en: 'DEMO a' } },
        { id: 2, title: { en: 'Real' } },
      ],
      projects: [
        { id: 3, slug: 'demo-x' },
        { id: 4, slug: 'real' },
      ],
    })
    await removeDemoEntries(fake.payload)
    expect(fake.db.services!.map((d) => d.id)).toEqual([2])
    expect(fake.db.projects!.map((d) => d.id)).toEqual([4])
    expect(fake.mocks.delete).toHaveBeenCalledTimes(2)
  })
})
