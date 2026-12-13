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
      /* Round 2 (2026-12-13): the switch wears the same studio pill as the
         weather dial — one optical system in the control row — and carries a
         small globe. The target language's own name stays visible (it IS the
         affordance), keeping the accessible name containing the visible label. */
      className="studio-pill text-sm font-medium text-ink"
    >
      <svg
        aria-hidden="true"
        focusable="false"
        width="18"
        height="18"
        viewBox="0 0 18 18"
        shapeRendering="geometricPrecision"
        className="shrink-0 stroke-ink"
        fill="none"
        strokeWidth="1.6"
      >
        <circle cx="9" cy="9" r="7" />
        <ellipse cx="9" cy="9" rx="3.1" ry="7" />
        <path d="M2.4 6.6 L15.6 6.6 M2.4 11.4 L15.6 11.4" />
      </svg>
      {t('label')}
    </a>
  )
}
