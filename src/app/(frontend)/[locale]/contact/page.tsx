import type { Metadata } from 'next'
import { hasLocale } from 'next-intl'
import { getTranslations, setRequestLocale } from 'next-intl/server'
import { notFound, redirect } from 'next/navigation'

import SiteFooter from '@/components/SiteFooter'
import SiteHeader from '@/components/SiteHeader'
import { routing } from '@/i18n/routing'
import { buildPageMetadata } from '@/lib/metadata'
import { getPublicSettingsSafe } from '@/lib/settings'

type ContactPageProps = {
  params: Promise<{ locale: string }>
  searchParams: Promise<{ probe?: string }>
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

/**
 * T001 spike (research.md §1): prove a Server Action POST goes through the
 * deployed-Worker proxy parity — actions post to the PAGE route, which the
 * proxy already serves, unlike `/api/*` (fail-closed 404 without
 * DASHBOARD_ENABLED). The probe form posts the locale; the action redirects
 * back with `?probe=ok`. This stub page is replaced by the real form flow in
 * T019/T020 — only the transport lesson survives.
 */
async function probeAction(formData: FormData): Promise<void> {
  'use server'
  const locale = String(formData.get('locale') ?? 'en') === 'ar' ? 'ar' : 'en'
  redirect(`/${locale}/contact?probe=ok`)
}

export default async function ContactPage({ params, searchParams }: ContactPageProps) {
  const { locale } = await params
  const { probe } = await searchParams

  if (!hasLocale(routing.locales, locale)) {
    notFound()
  }

  setRequestLocale(locale)

  const s = await getPublicSettingsSafe(locale)

  // Same honest fallback as every public page (FR-016/002 convention).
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

  const t = await getTranslations({ locale, namespace: 'contact' })

  return (
    <>
      <SiteHeader
        locale={locale}
        name={s.owner.name}
        path="/contact"
        ambientEffects={s.ambientEffects}
      />
      <main id="main" className="px-6 py-12 sm:py-16">
        <div className="mx-auto flex w-full max-w-[40rem] flex-col gap-8 wrap-anywhere">
          <h1 className="font-[family-name:var(--font-display)] text-3xl font-medium sm:text-4xl">
            {t('title')}
          </h1>

          {/* T001 probe: replaced by the real ContactForm island (T019/T020). */}
          <form action={probeAction} className="flex flex-col gap-4">
            <input type="hidden" name="locale" value={locale} />
            <button
              type="submit"
              className="inline-flex min-h-11 w-fit items-center justify-center rounded-md bg-accent px-5 font-medium text-on-accent underline-offset-4 hover:underline"
            >
              probe: run server action
            </button>
          </form>
          {probe === 'ok' ? (
            <p role="status" className="rounded-lg border border-muted/30 bg-surface p-4">
              ✅ server action round-trip OK (spike T001)
            </p>
          ) : null}
        </div>
      </main>
      <SiteFooter contact={s.contact} social={s.social} />
    </>
  )
}
