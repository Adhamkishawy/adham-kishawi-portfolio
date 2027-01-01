import type { Metadata } from 'next'
import { hasLocale } from 'next-intl'
import { getTranslations, setRequestLocale } from 'next-intl/server'
import { notFound } from 'next/navigation'

import SiteFooter from '@/components/SiteFooter'
import SiteHeader from '@/components/SiteHeader'
import EmptyCollectionNotice from '@/components/portfolio/EmptyCollectionNotice'
import FaqList from '@/components/portfolio/FaqList'
import ProcessList from '@/components/portfolio/ProcessList'
import ServiceCard from '@/components/portfolio/ServiceCard'
import RouteViewTransition from '@/components/studio/RouteViewTransition'
import PageFinale from '@/components/studio/PageFinale'
import InkWords from '@/components/studio/InkWords'
import PageIntro from '@/components/studio/PageIntro'
import { routing } from '@/i18n/routing'
import { selectServicesFaqEntries } from '@/lib/content/content-mappers'
import { getPublishedFaqGroupsSafe } from '@/lib/content/faq'
import { getPublishedProcessStepsSafe, getPublishedServicesSafe } from '@/lib/content/services'
import { buildPageMetadata } from '@/lib/metadata'
import { getPublicSettingsSafe } from '@/lib/settings'

type ServicesPageProps = {
  params: Promise<{ locale: string }>
}

export async function generateMetadata({ params }: ServicesPageProps): Promise<Metadata> {
  const { locale } = await params
  if (!hasLocale(routing.locales, locale)) return {}

  const t = await getTranslations({ locale, namespace: 'services' })
  return buildPageMetadata({
    locale,
    path: '/services',
    title: t('title'),
    description: t('description'),
  })
}

// T050 (US2, FR-011): the Services page — offers (with optional bilingual
// starting prices), the numbered process, service-featured FAQs and a closing
// contact CTA. Every block comes from the cached readers and omits itself
// cleanly when empty (FR-021); zero offers gets the honest bilingual notice.
// Zero client JS.
export default async function ServicesPage({ params }: ServicesPageProps) {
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

  const [t, services, steps, faqGroups] = await Promise.all([
    getTranslations({ locale, namespace: 'services' }),
    getPublishedServicesSafe(locale),
    getPublishedProcessStepsSafe(locale),
    getPublishedFaqGroupsSafe(locale),
  ])
  const questions = selectServicesFaqEntries(faqGroups.flatMap((group) => group.entries))

  return (
    <>
      <SiteHeader
        locale={locale}
        name={s.owner.name}
        path="/services"
        ambientEffects={s.ambientEffects}
      />
      <RouteViewTransition>
        <main id="main" className="page-main">
        <div className="page-flow">
          <PageIntro station="board" title={t('title')} lead={t('lead')} />

          {services.length === 0 ? (
            /* Zero published offers (FR-021 / T063): the honest bilingual
               notice — no invented services, no placeholder pricing. */
            <EmptyCollectionNotice
              locale={locale}
              collection="services"
              github={s.social.github}
              email={s.contact.email}
            />
          ) : (
            <section aria-labelledby="offers-heading">
              <h2 id="offers-heading" className="sr-only">
                {t('offersHeading')}
              </h2>
              <ul className="paper-stack">
                {services.map((service) => (
                  <li key={service.id}>
                    <ServiceCard service={service} locale={locale} showPrice={s.showServicePrices} />
                  </li>
                ))}
              </ul>
            </section>
          )}

          {steps.length > 0 ? (
            <section aria-labelledby="process-heading" className="cork">
              <div className="cork-inside">
                <h2 id="process-heading" className="cork-heading">
                  {t('processHeading')}
                </h2>
                <ProcessList steps={steps} locale={locale} />
              </div>
            </section>
          ) : null}

          {/* FR-011: the questions marked "show on Services" in the dashboard. */}
          {questions.length > 0 ? (
            <section aria-labelledby="services-faq-heading" className="ledger">
              <h2 id="services-faq-heading" className="ledger-heading">
                <InkWords text={t('faqHeading')} />
              </h2>
              <FaqList entries={questions} />
            </section>
          ) : null}

          <PageFinale
            id="contact"
            heading={t('ctaHeading')}
            promise={s.contact.responseTimePromise}
            email={s.contact.email}
            whatsappUrl={s.contact.whatsappUrl}
            locale={locale}
          />
        </div>
      </main>
      </RouteViewTransition>
      <SiteFooter contact={s.contact} social={s.social} />
    </>
  )
}
