import { getTranslations } from 'next-intl/server'

import LampSwitch from '@/components/LampSwitch'
import LanguageSwitch from '@/components/LanguageSwitch'
import type { Locale } from '@/i18n/routing'
import { Link } from '@/i18n/navigation'

type SiteHeaderProps = {
  locale: Locale
  name: string
  /**
   * Current in-locale path, kept when switching language (defaults to the
   * locale root). Pages below the home page pass their own path.
   */
  path?: string
}

// Server component: both header controls get their localized strings here, so
// the only client JS in the header is the lamp island itself.
export default async function SiteHeader({ locale, name, path = '/' }: SiteHeaderProps) {
  const [t, tAppearance] = await Promise.all([
    getTranslations({ locale, namespace: 'common' }),
    getTranslations({ locale, namespace: 'appearance' }),
  ])

  return (
    <header className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 px-4 py-3">
      {/* First focusable element: visually hidden until focused. */}
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:z-50 focus:top-3 focus:start-3 focus:rounded-md focus:bg-surface focus:px-4 focus:py-2 focus:text-ink focus:shadow-sm"
      >
        {t('skipToContent')}
      </a>
      <Link
        href="/"
        className="font-[family-name:var(--font-display)] text-lg font-medium underline-offset-4 hover:underline"
      >
        {name}
      </Link>
      <div className="flex items-center gap-2">
        {/* T071 (US5): the lamp pull-string — appearance toggle. */}
        <LampSwitch label={tAppearance('lamp')} />
        <LanguageSwitch locale={locale} path={path} />
      </div>
    </header>
  )
}
