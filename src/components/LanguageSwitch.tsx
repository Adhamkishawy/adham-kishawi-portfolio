import { getTranslations } from 'next-intl/server'

import type { Locale } from '@/i18n/routing'
import { routing } from '@/i18n/routing'

type LanguageSwitchProps = {
  /** Active locale, passed down from the page. */
  locale: Locale
  /** In-locale path to keep when switching. */
  path?: string
}

/**
 * Icon-only illustrated globe language switch (`EN` ↔ `AR`) inside the
 * floating navbar (`44×44` touch target matching Lamp & Menu controls). Keeps
 * `<a hreflang>` and `<span className="sr-only">` + `title` so switching works
 * without JS and passes WCAG link-name checks.
 */
export default async function LanguageSwitch({ locale, path = '/' }: LanguageSwitchProps) {
  const t = await getTranslations({ locale, namespace: 'common.switchLanguage' })
  const targetLocale = routing.locales.find((candidate) => candidate !== locale) ?? routing.defaultLocale
  const href = `/${targetLocale}${path === '/' ? '' : path}`

  return (
    <a
      href={href}
      lang={targetLocale}
      hrefLang={targetLocale}
      title={t('aria')}
      aria-label={t('aria')}
      className="studio-nav-icon-btn inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-full text-ink"
    >
      <svg
        aria-hidden="true"
        focusable="false"
        width="20"
        height="20"
        viewBox="0 0 22 22"
        shapeRendering="geometricPrecision"
        className="shrink-0"
        fill="none"
        stroke="var(--ink)"
        strokeWidth="1.85"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <circle cx="11" cy="11" r="8" fill="color-mix(in srgb, var(--season-soft) 50%, transparent)" />
        <ellipse cx="11" cy="11" rx="3.8" ry="8" />
        <path d="M3.4 8.5 H18.6 M3.4 13.5 H18.6" />
        <line x1="11" y1="3" x2="11" y2="19" strokeWidth="1.4" opacity="0.55" />
      </svg>
      <span className="sr-only">{t('aria')}</span>
    </a>
  )
}
