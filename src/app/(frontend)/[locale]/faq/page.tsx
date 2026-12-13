import type { Metadata } from 'next'
import { hasLocale } from 'next-intl'
import { getTranslations, setRequestLocale } from 'next-intl/server'
import { notFound } from 'next/navigation'

import SiteFooter from '@/components/SiteFooter'
import SiteHeader from '@/components/SiteHeader'
import EmptyCollectionNotice from '@/components/portfolio/EmptyCollectionNotice'
import FaqList from '@/components/portfolio/FaqList'
import RouteViewTransition from '@/components/studio/RouteViewTransition'
import StudioPropFrame from '@/components/studio/StudioPropFrame'
import { routing } from '@/i18n/routing'
import { getPublishedFaqGroupsSafe } from '@/lib/content/faq'
import { buildPageMetadata } from '@/lib/metadata'
import { getPublicSettingsSafe } from '@/lib/settings'

type FaqPageProps = {
  params: Promise<{ locale: string }>
}

export async function generateMetadata({ params }: FaqPageProps): Promise<Metadata> {
  const { locale } = await params
  if (!hasLocale(routing.locales, locale)) return {}

  const t = await getTranslations({ locale, namespace: 'faq' })
  return buildPageMetadata({
    locale,
    path: '/faq',
    title: t('title'),
    description: t('description'),
  })
}

// T052 (US2, FR-013): published FAQs grouped by topic in the canonical order
// (hiring → freelance → pricing → technical → general). Empty topics omit
// themselves (FR-021); zero published entries gets the honest bilingual
// notice. Zero client JS.
export default async function FaqPage({ params }: FaqPageProps) {
  const { locale } = await params

  if (!hasLocale(routing.locales, locale)) {
    notFound()
  }

  setRequestLocale(locale)

  const s = await getPublicSettingsSafe(locale)

  // T045 (FR-022): data store unreachable on a cold miss — the localized
  // fallback page, never a raw error. Nothing here is cached.
  if (!s) {
    const tUnavailable = await getTranslations('unavailable')
    return (
      <main id="main" className="px-6 py-16 sm:py-24">
        <div className="mx-auto max-w-[40rem] wrap-anywhere">
          <h1 className="font-[family-name:var(--font-display)] text-balance text-4xl font-medium sm:text-5xl">
            {tUnavailable('title')}
          </h1>
          <p className="mt-4 text-xl text-muted">{tUnavailable('body')}</p>
        </div>
      </main>
    )
  }

  const [t, groups] = await Promise.all([
    getTranslations({ locale, namespace: 'faq' }),
    getPublishedFaqGroupsSafe(locale),
  ])

  return (
    <>
      <SiteHeader
        locale={locale}
        name={s.owner.name}
        path="/faq"
        ambientEffects={s.ambientEffects}
      />
      <RouteViewTransition>
        <main id="main" className="px-6 py-12 sm:py-16">
        <div className="mx-auto flex w-full max-w-[50rem] flex-col gap-10 wrap-anywhere">
          <h1 className="font-[family-name:var(--font-display)] text-3xl font-medium sm:text-4xl">
            {t('title')}
          </h1>

          {groups.length === 0 ? (
            /* Zero published FAQs (FR-021 / T063): the honest bilingual notice. */
            <EmptyCollectionNotice
              locale={locale}
              collection="faq"
              github={s.social.github}
              email={s.contact.email}
            />
          ) : (
            /* T025 (US2): the spiral-notebook prop frames the WHOLE populated
               groups container (keeps the parent's vertical rhythm) — exactly
               one `faq-notebook` perch per page. */
            <StudioPropFrame as="div" slot="prop-faq-notebook" className="flex flex-col gap-10">
              {groups.map((group) => (
                <section key={group.topic} aria-labelledby={`faq-topic-${group.topic}`}>
                  <h2
                    id={`faq-topic-${group.topic}`}
                    className="font-[family-name:var(--font-display)] text-2xl font-medium"
                  >
                    {t(`topics.${group.topic}`)}
                  </h2>
                  <div className="mt-6">
                    <FaqList entries={group.entries} />
                  </div>
                </section>
              ))}
            </StudioPropFrame>
          )}
        </div>
      </main>
      </RouteViewTransition>
      <SiteFooter contact={s.contact} social={s.social} />
    </>
  )
}
