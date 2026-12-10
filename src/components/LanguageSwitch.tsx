import { getTranslations } from 'next-intl/server'

import type { Locale } from '@/i18n/routing'
import { routing } from '@/i18n/routing'

type LanguageSwitchProps = {
  /** Active locale, passed down from the page (it already resolved the params). */
  locale: Locale
  /**
   * In-locale path to keep when switching (e.g. '/blog/post-1'). Defaults to
   * the locale root. Pages other than the home page pass their own path.
   */
  path?: string
}

// A real <a href> to the same path in the other locale, so it works without JS.
// Server-rendered (no client JS): the locale is known at render time and the
// next-intl middleware remembers the choice via the NEXT_LOCALE cookie on the
// navigation itself.
export default async function LanguageSwitch({ locale, path = '/' }: LanguageSwitchProps) {
  const t = await getTranslations({ locale, namespace: 'common.switchLanguage' })
  const targetLocale = routing.locales.find((candidate) => candidate !== locale) ?? routing.defaultLocale
  const href = `/${targetLocale}${path === '/' ? '' : path}`

  return (
    <a
      href={href}
      lang={targetLocale}
      hrefLang={targetLocale}
      // title, not aria-label: the accessible name must contain the visible label (WCAG 2.5.3).
      title={t('aria')}
      className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-md px-3 text-sm font-medium underline-offset-4 hover:underline"
    >
      {t('label')}
    </a>
  )
}
