import type { PublicSiteSettings } from '@/lib/settings'

/**
 * schema.org JSON-LD for the home page (feature 010, SEO): one `Person` (the
 * site owner) and one `WebSite`, linked by `@id`. Only facts the site already
 * shows publicly: name, role, public email, social profiles and the portrait.
 * Pure, so it is unit-tested; the page serializes it with `jsonLdScript`.
 *
 * Without a known absolute origin (see `siteOrigin`) it returns `null`:
 * schema.org URLs must be absolute, and a wrong host is worse than none.
 */
export function buildHomeJsonLd(
  settings: Pick<PublicSiteSettings, 'owner' | 'contact' | 'social'>,
  origin: string | undefined,
  locale: 'en' | 'ar',
): Record<string, unknown> | null {
  if (!origin) return null
  const home = `${origin}/${locale}`
  const personId = `${origin}/#person`
  const sameAs = Object.values(settings.social).filter(
    (url): url is string => typeof url === 'string' && /^https?:\/\//.test(url),
  )

  const person: Record<string, unknown> = {
    '@type': 'Person',
    '@id': personId,
    name: settings.owner.name,
    url: home,
    image: `${origin}/images/adham-portrait.webp`,
  }
  if (settings.owner.role) person.jobTitle = settings.owner.role
  if (settings.contact.email) person.email = `mailto:${settings.contact.email}`
  if (sameAs.length > 0) person.sameAs = sameAs

  return {
    '@context': 'https://schema.org',
    '@graph': [
      person,
      {
        '@type': 'WebSite',
        '@id': `${origin}/#website`,
        url: home,
        name: settings.owner.name,
        inLanguage: locale === 'ar' ? 'ar-EG' : 'en',
        publisher: { '@id': personId },
      },
    ],
  }
}

/**
 * JSON for a `<script type="application/ld+json">`: `<` is escaped so a value
 * containing `</script>` can never close the tag early.
 */
export function jsonLdScript(data: Record<string, unknown>): string {
  return JSON.stringify(data).replace(/</g, '\\u003c')
}
