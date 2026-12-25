import type { Metadata } from 'next'
import { hasLocale } from 'next-intl'
import { getTranslations, setRequestLocale } from 'next-intl/server'
import { notFound } from 'next/navigation'

import SiteFooter from '@/components/SiteFooter'
import SiteHeader from '@/components/SiteHeader'
import EmptyCollectionNotice from '@/components/portfolio/EmptyCollectionNotice'
import FaqSearch, { type FaqSearchGroup, type FaqSearchLabels } from '@/components/portfolio/FaqSearch'
import RouteViewTransition from '@/components/studio/RouteViewTransition'
import StudioPropFrame from '@/components/studio/StudioPropFrame'
import PageIntro from '@/components/studio/PageIntro'
import { routing } from '@/i18n/routing'
import { getPublishedFaqGroupsSafe } from '@/lib/content/faq'
import { readFaqQuery } from '@/lib/faq-search'
import { buildPageMetadata } from '@/lib/metadata'
import { getPublicSettingsSafe } from '@/lib/settings'

type FaqPageProps = {
  params: Promise<{ locale: string }>
  /** 009 "Ask me": `?q=` comes from the companion's Ask box or a no-JS submit. */
  searchParams: Promise<{ q?: string | string[] }>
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
// notice. FaqSearch is progressive enhancement over the SSR
// `<details>/<summary>` disclosures: all content ships in the HTML, and the
// instant filtering only runs client-side.
export default async function FaqPage({ params, searchParams }: FaqPageProps) {
  const { locale } = await params
  const initialQuery = readFaqQuery((await searchParams).q)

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

  // Batch 7: search labels resolve on the server and travel as props, so the
  // client island loads no extra i18n namespaces. The match count is plural
  // (Arabic has six forms), so every possible count is formatted here once.
  const totalEntries = groups.reduce((total, group) => total + group.entries.length, 0)
  const searchLabels: FaqSearchLabels = {
    searchLabel: t('searchLabel'),
    placeholder: t('searchPlaceholder'),
    clearLabel: t('clearSearch'),
    submitLabel: t('searchSubmit'),
    resultsCount: Array.from({ length: totalEntries + 1 }, (_, count) =>
      t('resultsCount', { count }),
    ),
    noMatches: t('noMatches'),
    askDirectHint: t('askDirectHint'),
    askDirect: t('askDirect'),
    askWhatsApp: t('askWhatsApp'),
  }

  const searchGroups: FaqSearchGroup[] = groups.map((group) => ({
    topicKey: group.topic,
    heading: t(`topics.${group.topic}`),
    entries: group.entries,
  }))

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
          <PageIntro station="shelf" title={t('title')} lead={t('lead')} />

          {groups.length === 0 ? (
            /* Zero published FAQs (FR-021 / T063): the honest bilingual notice. */
            <EmptyCollectionNotice
              locale={locale}
              collection="faq"
              github={s.social.github}
              email={s.contact.email}
            />
          ) : (
            /* T025 (US2): the spiral-notebook prop frames the search bar and
               the WHOLE populated groups container (keeps the parent's
               vertical rhythm) — exactly one `faq-notebook` perch per page. */
            <StudioPropFrame
              as="div"
              slot="prop-faq-notebook"
              ornamentClassName="relative z-[1] -mb-8 ms-auto w-16 rotate-[-4deg]"
              className="flex flex-col gap-10"
            >
              <FaqSearch
                groups={searchGroups}
                labels={searchLabels}
                initialQuery={initialQuery}
                faqPath={`/${locale}/faq`}
                contactPath={`/${locale}/contact`}
                whatsappPhone={s.contact.phone}
              />
            </StudioPropFrame>
          )}
        </div>
      </main>
      </RouteViewTransition>
      <SiteFooter contact={s.contact} social={s.social} />
    </>
  )
}
