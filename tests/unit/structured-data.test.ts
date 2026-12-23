import { describe, expect, it } from 'vitest'

import { buildHomeJsonLd, jsonLdScript } from '@/lib/structured-data'

const settings = {
  owner: { name: 'Adham Kishawi', role: 'Full-stack developer', intro: '' },
  contact: { email: 'hello@example.com', phone: '', whatsappUrl: '', responseTimePromise: '' },
  social: {
    linkedin: 'https://www.linkedin.com/in/example',
    github: 'https://github.com/example',
    instagram: 'not-a-url',
  },
}

describe('buildHomeJsonLd', () => {
  it('returns null without an absolute origin', () => {
    expect(buildHomeJsonLd(settings, undefined, 'en')).toBeNull()
  })

  it('links a Person and a WebSite with absolute URLs', () => {
    const data = buildHomeJsonLd(settings, 'https://adham.example', 'ar')!
    const [person, site] = data['@graph'] as Array<Record<string, unknown>>
    expect(data['@context']).toBe('https://schema.org')
    expect(person).toMatchObject({
      '@type': 'Person',
      '@id': 'https://adham.example/#person',
      name: 'Adham Kishawi',
      jobTitle: 'Full-stack developer',
      email: 'mailto:hello@example.com',
      url: 'https://adham.example/ar',
      image: 'https://adham.example/images/adham-portrait.webp',
    })
    // Only real http(s) profiles.
    expect(person!.sameAs).toEqual([
      'https://www.linkedin.com/in/example',
      'https://github.com/example',
    ])
    expect(site).toMatchObject({
      '@type': 'WebSite',
      inLanguage: 'ar-EG',
      publisher: { '@id': 'https://adham.example/#person' },
    })
  })

  it('leaves out empty optional facts', () => {
    const data = buildHomeJsonLd(
      { ...settings, owner: { ...settings.owner, role: '' }, contact: { ...settings.contact, email: '' }, social: {} },
      'https://adham.example',
      'en',
    )!
    const [person] = data['@graph'] as Array<Record<string, unknown>>
    expect(person).not.toHaveProperty('jobTitle')
    expect(person).not.toHaveProperty('email')
    expect(person).not.toHaveProperty('sameAs')
  })
})

describe('jsonLdScript', () => {
  it('escapes < so a value cannot close the script tag', () => {
    const out = jsonLdScript({ name: '</script><script>alert(1)</script>' })
    expect(out).not.toContain('<')
    expect(JSON.parse(out)).toEqual({ name: '</script><script>alert(1)</script>' })
  })
})
