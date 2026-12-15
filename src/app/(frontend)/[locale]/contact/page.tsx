import type { Metadata } from 'next'
import { hasLocale } from 'next-intl'
import { getTranslations, setRequestLocale } from 'next-intl/server'
import { notFound } from 'next/navigation'

import ContactChannels from '@/components/contact/ContactChannels'
import ContactForm, { type ContactFormLabels } from '@/components/contact/ContactForm'
import SiteFooter from '@/components/SiteFooter'
import SiteHeader from '@/components/SiteHeader'
import RouteViewTransition from '@/components/studio/RouteViewTransition'
import StudioPropFrame from '@/components/studio/StudioPropFrame'
import { routing } from '@/i18n/routing'
import { clampPrefill, CONTACT_LIMITS, isContactIntent } from '@/lib/contact/schema'
import { buildPageMetadata } from '@/lib/metadata'
import { getPublicSettingsSafe } from '@/lib/settings'

type ContactPageProps = {
  params: Promise<{ locale: string }>
  /** The FR-015 prefill hook: /{locale}/contact?message=…&intent=… */
  searchParams: Promise<{ message?: string; intent?: string }>
}

export async function generateMetadata({ params }: ContactPageProps): Promise<Metadata> {
  const { locale } = await params
  if (!hasLocale(routing.locales, locale)) return {}

  const t = await getTranslations({ locale, namespace: 'contact' })
  return buildPageMetadata({
    locale,
    path: '/contact',
    title: t('title'),
    description: t('channels.title'),
  })
}

// US1 (T020, FR-016): the dedicated contact page — SSR promise + channels
// context around the one client island (ContactForm). The studio contact-desk
// prop zone from 003 frames it with zero new artwork (FR-012), and every
// label is server-passed so the island needs no next-intl on the client.
export default async function ContactPage({ params, searchParams }: ContactPageProps) {
  const { locale } = await params
  const { message, intent } = await searchParams

  if (!hasLocale(routing.locales, locale)) {
    notFound()
  }

  setRequestLocale(locale)

  const s = await getPublicSettingsSafe(locale)

  // Same honest fallback as every public page.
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

  const [tContact, t, tStates, tChannels] = await Promise.all([
    getTranslations({ locale, namespace: 'contact' }),
    getTranslations({ locale, namespace: 'contact.form' }),
    getTranslations({ locale, namespace: 'contact.states' }),
    getTranslations({ locale, namespace: 'contact.channels' }),
  ])

  const labels: ContactFormLabels = {
    name: t('name'),
    namePlaceholder: t('namePlaceholder'),
    email: t('email'),
    emailPlaceholder: t('emailPlaceholder'),
    company: t('company'),
    companyPlaceholder: t('companyPlaceholder'),
    intent: t('intent'),
    intentPlaceholder: t('intentPlaceholder'),
    intentOptions: [
      { value: 'hiring', label: t('intentHiring') },
      { value: 'freelance_project', label: t('intentFreelance') },
      { value: 'other', label: t('intentOther') },
    ],
    message: t('message'),
    messagePlaceholder: t('messagePlaceholder'),
    counterTemplate: t('counter'),
    submit: t('submit'),
    submitting: t('submitting'),
    states: {
      success: tStates('success'),
      successWhatsapp: tStates('successWhatsapp'),
      whatsappLabel: tChannels('whatsapp'),
      rateLimited: tStates('rateLimited'),
      verification: tStates('verification'),
      unavailable: tStates('unavailable'),
      noJs: tStates('noJs'),
    },
  }

  return (
    <>
      <SiteHeader
        locale={locale}
        name={s.owner.name}
        path="/contact"
        ambientEffects={s.ambientEffects}
      />
      <RouteViewTransition>
        <main id="main" className="px-4 py-7 sm:px-6 sm:py-12">
          <StudioPropFrame
            as="section"
            slot="prop-contact-desk"
            id="contact"
            className="mx-auto flex w-full max-w-[44rem] flex-col gap-6 wrap-anywhere"
          >
            <div className="flex flex-col gap-3">
              <h1 className="font-[family-name:var(--font-display)] text-3xl font-medium sm:text-4xl">
                {tContact('title')}
              </h1>
              {/* The response promise: the same trust line the auto-reply carries. */}
              <p className="text-lg text-muted">{s.contact.responseTimePromise}</p>
            </div>

            <ContactForm
              locale={locale}
              responsePromise={s.contact.responseTimePromise}
              labels={labels}
              siteKey={process.env.TURNSTILE_SITE_KEY ?? ''}
              initial={{
                message: clampPrefill(message, CONTACT_LIMITS.message),
                intent: isContactIntent(intent) ? intent : '',
              }}
            />

            <ContactChannels contact={s.contact} social={s.social} />
          </StudioPropFrame>
        </main>
      </RouteViewTransition>
      <SiteFooter contact={s.contact} social={s.social} />
    </>
  )
}
