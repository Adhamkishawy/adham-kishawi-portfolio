import { hasLocale } from 'next-intl'
import { getTranslations, setRequestLocale } from 'next-intl/server'
import { notFound } from 'next/navigation'

import SiteFooter from '@/components/SiteFooter'
import SiteHeader from '@/components/SiteHeader'
import { routing } from '@/i18n/routing'
import { getPublicSettingsSafe } from '@/lib/settings'

type HomePageProps = {
  params: Promise<{ locale: string }>
}

export default async function HomePage({ params }: HomePageProps) {
  const { locale } = await params

  if (!hasLocale(routing.locales, locale)) {
    notFound()
  }

  setRequestLocale(locale)

  const s = await getPublicSettingsSafe(locale)

  // T045 (FR-022): data store unreachable on a cold miss. The page stays a real,
  // localized page (H1 + body from the message files — no D1, no placeholders, no
  // raw error) inside the normal layout shell. Nothing here is cached, so the next
  // request retries the database.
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

  const t = await getTranslations('home')

  return (
    <>
      <SiteHeader locale={locale} name={s.owner.name} />
      {/* The H1 is the LCP element: plain text, no image, no animation (T033).
          `wrap-anywhere` (overflow-wrap: anywhere) is inherited by the column, so a
          long name, role or URL wraps instead of clipping at 320 px. */}
      <main id="main" className="px-6 py-16 sm:py-24">
        <div className="mx-auto max-w-[40rem] wrap-anywhere">
          <h1 className="font-[family-name:var(--font-display)] text-balance text-4xl font-medium sm:text-5xl">
            {s.owner.name}
          </h1>
          <p className="mt-4 text-xl text-muted">{s.owner.role}</p>
          <p className="mt-6 text-lg leading-relaxed">{s.owner.intro}</p>
          <p className="mt-10 text-muted">
            {t(`availability.${s.availability.status}`)}
            {s.availability.note ? ` — ${s.availability.note}` : null}
          </p>
        </div>
      </main>
      <SiteFooter contact={s.contact} social={s.social} />
    </>
  )
}
