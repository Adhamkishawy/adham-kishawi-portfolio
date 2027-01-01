import type { Metadata } from 'next'
import { hasLocale } from 'next-intl'
import { getTranslations, setRequestLocale } from 'next-intl/server'
import { notFound } from 'next/navigation'

import ContactChannels from '@/components/contact/ContactChannels'
import ContactForm, { type ContactFormLabels } from '@/components/contact/ContactForm'
import SiteFooter from '@/components/SiteFooter'
import SiteHeader from '@/components/SiteHeader'
import RouteViewTransition from '@/components/studio/RouteViewTransition'
import PageIntro from '@/components/studio/PageIntro'
import { Link } from '@/i18n/navigation'
import { routing } from '@/i18n/routing'
import { clampPrefill, CONTACT_LIMITS, isContactIntent } from '@/lib/contact/schema'
import { buildPageMetadata } from '@/lib/metadata'
import { getPublicSettingsSafe } from '@/lib/settings'

/** The FR-015 prefill: /{locale}/contact?message=…&intent=… */
export type ContactPrefill = { message?: string; intent?: string }

// Shared by `/contact` (empty form, prerendered) and `/with-query/contact` (the
// same page with a prepared message, rendered per request; src/proxy.ts picks it).

export async function contactMetadata(locale: string): Promise<Metadata> {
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
//
// TURNSTILE_SITE_KEY is read when `/contact` is prerendered, so the build needs
// it too (.github/workflows/cloudflare.yml); scripts/check-prerendered.mjs stops
// a deploy whose contact page was built without it.
export default async function ContactView({
  locale,
  prefill: { message, intent },
}: {
  locale: string
  prefill: ContactPrefill
}) {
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
          <h1 className="font-[family-name:var(--font-display)] text-balance text-4xl font-normal leading-snug sm:text-5xl">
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
    errors: {
      name: tContact('errors.name'),
      email: tContact('errors.email'),
      company: tContact('errors.company'),
      intent: tContact('errors.intent'),
      message: tContact('errors.message'),
    },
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
        <main id="main" className="page-main">
          <section id="contact" className="page-flow">
            {/* The response promise: the same trust line the auto-reply carries. */}
            <PageIntro station="door" title={tContact('title')} lead={s.contact.responseTimePromise}>
              {/* The form and the other ways follow; on a phone they are a long way down. */}
              {s.contact.email ? (
                <p className="intro-email">
                  <a href={`mailto:${s.contact.email}`}>
                    <bdi dir="ltr">{s.contact.email}</bdi>
                  </a>
                </p>
              ) : null}
            </PageIntro>

            <div className="contact-columns">
              <div className="paper paper-card">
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
                <p className="mt-5">
                  <Link
                    href="/privacy"
                    className="inline-flex min-h-6 items-center text-muted underline decoration-1 underline-offset-4 hover:text-ink"
                  >
                    {t('privacy')}
                  </Link>
                </p>
              </div>

              <ContactChannels contact={s.contact} social={s.social} />
            </div>
          </section>
        </main>
      </RouteViewTransition>
      <SiteFooter contact={s.contact} social={s.social} />
    </>
  )
}
