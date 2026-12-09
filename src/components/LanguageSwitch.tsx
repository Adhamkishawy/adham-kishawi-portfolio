'use client'

import { useLocale, useTranslations } from 'next-intl'

import { Link, usePathname } from '@/i18n/navigation'
import { routing } from '@/i18n/routing'

// A real <a href> to the same path in the other locale, so it works without JS.
export default function LanguageSwitch() {
  const t = useTranslations('common.switchLanguage')
  const pathname = usePathname()
  const currentLocale = useLocale()
  const targetLocale =
    routing.locales.find((locale) => locale !== currentLocale) ?? routing.defaultLocale

  return (
    <Link
      href={pathname}
      locale={targetLocale}
      lang={targetLocale}
      hrefLang={targetLocale}
      // title, not aria-label: the accessible name must contain the visible label (WCAG 2.5.3).
      title={t('aria')}
      className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-md px-3 text-sm font-medium underline-offset-4 hover:underline"
    >
      {t('label')}
    </Link>
  )
}
