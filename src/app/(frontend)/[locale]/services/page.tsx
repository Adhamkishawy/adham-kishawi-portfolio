import type { Metadata } from 'next'
import { hasLocale } from 'next-intl'
import { getTranslations, setRequestLocale } from 'next-intl/server'
import { notFound } from 'next/navigation'

import ContactLinks from '@/components/ContactLinks'
import SiteFooter from '@/components/SiteFooter'
import SiteHeader from '@/components/SiteHeader'
import EmptyCollectionNotice from '@/components/portfolio/EmptyCollectionNotice'
import FaqList from '@/components/portfolio/FaqList'
import ProcessList from '@/components/portfolio/ProcessList'
import ServiceCard from '@/components/portfolio/ServiceCard'
import RouteViewTransition from '@/components/studio/RouteViewTransition'
import StudioPropFrame from '@/components/studio/StudioPropFrame'
import { routing } from '@/i18n/routing'
import { getServicesFaqEntriesSafe } from '@/lib/content/faq'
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
          <h1 className="font-[family-name:var(--font-display)] text-balance text-4xl font-medium sm:text-5xl">
            {tUnavailable('title')}
          </h1>
          <p className="mt-4 text-xl text-muted">{tUnavailable('body')}</p>
        </div>
      </main>
    )
  }

  const [t, services, steps, faqEntries] = await Promise.all([
    getTranslations({ locale, namespace: 'services' }),
    getPublishedServicesSafe(locale),
    getPublishedProcessStepsSafe(locale),
    getServicesFaqEntriesSafe(locale),
  ])

  return (
    <>
      <SiteHeader
        locale={locale}
        name={s.owner.name}
        path="/services"
        ambientEffects={s.ambientEffects}
      />
      <RouteViewTransition>
        <main id="main" className="px-6 py-12 sm:py-16">
        <div className="mx-auto flex w-full max-w-[60rem] flex-col gap-10 wrap-anywhere">
          <h1 className="font-[family-name:var(--font-display)] text-3xl font-medium sm:text-4xl">
            {t('title')}
          </h1>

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
              <h2
                id="offers-heading"
                className="font-[family-name:var(--font-display)] text-2xl font-medium"
              >
                {t('offersHeading')}
              </h2>
              <ul className="mt-6 grid list-none gap-5 p-0 sm:grid-cols-2">
                {services.map((service) => (
                  <li key={service.id}>
                    <ServiceCard service={service} locale={locale} />
                  </li>
                ))}
              </ul>
            </section>
          )}

          {/* T025 (US2): the cork-board process prop and the notebook FAQ prop —
              both framed only while their collections are populated. */}
          {steps.length > 0 ? (
            <StudioPropFrame as="section" slot="prop-process-board" aria-labelledby="process-heading">
              <h2
                id="process-heading"
                className="font-[family-name:var(--font-display)] text-2xl font-medium"
              >
                {t('processHeading')}
              </h2>
              <div className="mt-6">
                <ProcessList steps={steps} />
              </div>
            </StudioPropFrame>
          ) : null}

          {faqEntries.length > 0 ? (
            <StudioPropFrame as="section" slot="prop-faq-notebook" aria-labelledby="services-faq-heading">
              <h2
                id="services-faq-heading"
                className="font-[family-name:var(--font-display)] text-2xl font-medium"
              >
                {t('faqHeading')}
              </h2>
              <div className="mt-6">
                <FaqList entries={faqEntries} />
              </div>
            </StudioPropFrame>
          ) : null}

          <section
            aria-labelledby="contact-heading"
            className="rounded-lg border border-muted/30 bg-surface p-6"
          >
            <h2
              id="contact-heading"
              className="font-[family-name:var(--font-display)] text-2xl font-medium"
            >
              {t('ctaHeading')}
            </h2>
            <div className="mt-4">
              <ContactLinks contact={s.contact} social={s.social} />
            </div>
          </section>
        </div>
      </main>
      </RouteViewTransition>
      <SiteFooter contact={s.contact} social={s.social} />
    </>
  )
}
