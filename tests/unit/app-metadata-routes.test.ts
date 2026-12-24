import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const state = vi.hoisted(() => ({
  host: 'site.example' as string | null,
  slugs: [] as string[],
  settings: null as null | { owner: { name: string; role: string; intro: string } },
}))

vi.mock('next/headers', () => ({
  headers: async () => new Headers(state.host === null ? {} : { host: state.host }),
}))
vi.mock('@/lib/content/projects', () => ({
  getPublishedProjectSlugsSafe: async () => state.slugs,
}))
vi.mock('@/lib/settings', () => ({ getPublicSettingsSafe: async () => state.settings }))

const { default: sitemap } = await import('@/app/sitemap')
const { default: robots } = await import('@/app/robots')
const { default: manifest } = await import('@/app/manifest')

beforeEach(() => {
  state.host = 'site.example'
  state.slugs = []
  state.settings = null
  vi.stubEnv('SITE_INDEXABLE', 'true')
  vi.stubEnv('CANONICAL_HOST', ' Site.Example ')
})
afterEach(() => vi.unstubAllEnvs())

describe('sitemap', () => {
  it.each([
    ['SITE_INDEXABLE', 'false'],
    ['CANONICAL_HOST', ''],
  ])('is empty when %s=%s', async (name, value) => {
    vi.stubEnv(name, value)
    expect(await sitemap()).toEqual([])
  })

  it('lists static routes and case studies in both locales with alternates', async () => {
    state.slugs = ['one']
    const entries = await sitemap()
    expect(entries).toHaveLength(18)
    expect(new Set(entries.map((entry) => entry.url)).size).toBe(18)
    expect(entries.map((entry) => entry.url)).toContain('https://site.example/ar/work/one')
    expect(entries.map((entry) => entry.url)).toContain('https://site.example/en/contact')
  })

  it('gives each entry alternates that point at its own path in each locale', async () => {
    state.slugs = ['one']
    const entries = await sitemap()
    for (const entry of entries) {
      const path = entry.url.replace(/^https:\/\/site\.example\/(en|ar)/, '')
      expect(entry.alternates?.languages).toEqual({
        en: `https://site.example/en${path}`,
        ar: `https://site.example/ar${path}`,
        'x-default': `https://site.example/en${path}`,
      })
    }
  })
})

describe('robots', () => {
  it('advertises the sitemap only on the canonical host', async () => {
    expect(await robots()).toEqual({
      rules: { userAgent: '*', allow: '/' },
      sitemap: 'https://site.example/sitemap.xml',
    })
  })

  it.each([
    ['a preview host', 'preview.example', 'true'],
    ['a missing host', null, 'true'],
    ['before launch', 'site.example', 'false'],
  ])('omits it for %s', async (_name, host, indexable) => {
    state.host = host
    vi.stubEnv('SITE_INDEXABLE', indexable)
    expect(await robots()).toEqual({ rules: { userAgent: '*', allow: '/' } })
  })
})

describe('manifest', () => {
  it('uses settings when available', async () => {
    state.settings = { owner: { name: 'A', role: 'Dev', intro: 'Hi' } }
    expect(await manifest()).toMatchObject({ name: 'A — Dev', short_name: 'A', description: 'Hi' })
  })

  it('falls back during an outage and ships a maskable icon', async () => {
    const result = await manifest()
    expect(result.name).toBe('Adham Kishawi')
    expect(result.description).toBeUndefined()
    expect(result.icons?.map((icon) => icon.purpose)).toContain('maskable')
  })
})
