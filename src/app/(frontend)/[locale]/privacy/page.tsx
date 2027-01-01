import type { Metadata } from 'next'
import { hasLocale } from 'next-intl'
import { getTranslations, setRequestLocale } from 'next-intl/server'
import { notFound } from 'next/navigation'

import SiteFooter from '@/components/SiteFooter'
import SiteHeader from '@/components/SiteHeader'
import BidiText from '@/components/portfolio/BidiText'
import Paragraphs from '@/components/portfolio/Paragraphs'
import RouteViewTransition from '@/components/studio/RouteViewTransition'
import PageIntro from '@/components/studio/PageIntro'
import { routing } from '@/i18n/routing'
import { getPublicPrivacyPolicySafe } from '@/lib/content/privacy'
import { buildPageMetadata } from '@/lib/metadata'
import { getPublicSettingsSafe } from '@/lib/settings'

type PrivacyPageProps = {
  params: Promise<{ locale: string }>
}

export async function generateMetadata({ params }: PrivacyPageProps): Promise<Metadata> {
  const { locale } = await params
  if (!hasLocale(routing.locales, locale)) return {}

  const t = await getTranslations({ locale, namespace: 'privacy' })
  return buildPageMetadata({
    locale,
    path: '/privacy',
    title: t('title'),
    description: t('description'),
  })
}

// T053 (US2, FR-014): the dashboard-editable privacy disclosures. Everything
// comes from the `privacy-policy` global through the cached reader; while the
// global is not populated the page renders the localized fallback notice
// instead of crashing (FR-021). Zero client JS.
export default async function PrivacyPage({ params }: PrivacyPageProps) {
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
          <h1 className="font-[family-name:var(--font-display)] text-balance text-4xl font-normal leading-snug sm:text-5xl">
            {tUnavailable('title')}
          </h1>
          <p className="mt-4 text-xl text-muted">{tUnavailable('body')}</p>
        </div>
      </main>
    )
  }

  const [t, policy] = await Promise.all([
    getTranslations({ locale, namespace: 'privacy' }),
    getPublicPrivacyPolicySafe(locale),
  ])

  return (
    <>
      <SiteHeader
        locale={locale}
        name={s.owner.name}
        path="/privacy"
        ambientEffects={s.ambientEffects}
      />
      <RouteViewTransition>
        <main id="main" className="page-main">
        <div className="page-flow">
          <PageIntro station="door" title={t('title')} lead={t('lead')} />

          {policy ? (
            <>
              {/* ISO date (YYYY-MM-DD): an LTR run so it never reorders in RTL. */}
              <p className="text-sm text-muted">
                {t('lastUpdatedLabel')}: <BidiText text={policy.lastUpdated} />
              </p>
              <Paragraphs text={policy.intro} className="-mt-8 max-w-[60ch] text-lg leading-relaxed" />

              <ol className="flex list-none flex-col gap-14 p-0">
                {/* The last one states what the companion's code does (specs/014-companion-guide),
                    so it ships with that code and not from the dashboard. */}
                {[...policy.sections, { heading: t('companion.heading'), body: t('companion.body') }].map((section, index) => (
                  <li key={index} className="ledger print-avoid-break">
                    <h2 className="ledger-heading">
                      <BidiText text={`${index + 1}.`} /> {section.heading}
                    </h2>
                    <Paragraphs text={section.body} className="ledger-body" />
                  </li>
                ))}
              </ol>
            </>
          ) : (
            /* The global is not populated in this locale yet (FR-021): a clean
               localized notice, never a crash and never invented policy text. */
            <section>
              <p className="text-muted">{t('emptyBody')}</p>
            </section>
          )}
        </div>
      </main>
      </RouteViewTransition>
      <SiteFooter contact={s.contact} social={s.social} />
    </>
  )
}
