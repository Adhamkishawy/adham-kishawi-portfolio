import { getLocale, getTranslations } from 'next-intl/server'
import { ArrowRight } from 'lucide-react'

import SiteFooter from '@/components/SiteFooter'
import SiteHeader from '@/components/SiteHeader'
import PageIntro from '@/components/studio/PageIntro'
import { Link } from '@/i18n/navigation'
import { routing, type Locale } from '@/i18n/routing'
import { getPublicSettingsSafe } from '@/lib/settings'

// Shared 404 UI. Used by the page-not-found route (server-rendered, HTTP 404 from
// src/proxy.ts) and by not-found.tsx for notFound() calls during client navigation.
// A server component: locale and messages resolve through the request config
// (i18n/request.ts reads the root [locale] param), adding no client JS. The
// <title> comes from each route's metadata, not from here. It carries the
// site's own header and footer, so a lost visitor can go anywhere from it, and
// opens on the studio door like every other page opens on its corner.
export default async function NotFoundContent() {
  const [t, requested] = await Promise.all([getTranslations('notFound'), getLocale()])
  const locale: Locale = (routing.locales as readonly string[]).includes(requested)
    ? (requested as Locale)
    : routing.defaultLocale
  const s = await getPublicSettingsSafe(locale)

  return (
    <>
      {s ? (
        <SiteHeader locale={locale} name={s.owner.name} ambientEffects={s.ambientEffects} />
      ) : null}
      <main id="main" className="flex min-h-[calc(100svh-12.75rem)] items-center px-6 py-12 sm:py-16">
        <div className="mx-auto w-full max-w-[60rem] wrap-anywhere">
          <PageIntro station="door" kicker="404" title={t('title')} lead={t('body')}>
            <Link
              href="/"
              className="mt-8 inline-flex min-h-11 items-center gap-2 rounded-full bg-accent px-5 text-sm font-semibold text-on-accent no-underline transition-opacity hover:opacity-90"
            >
              <span>{t('backHome')}</span>
              <ArrowRight aria-hidden="true" className="size-4 shrink-0 rtl:rotate-180" />
            </Link>
          </PageIntro>
        </div>
      </main>
      {s ? <SiteFooter contact={s.contact} social={s.social} /> : null}
    </>
  )
}
