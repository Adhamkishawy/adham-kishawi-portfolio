import { getTranslations } from 'next-intl/server'

import AmbientEffectsToggle from '@/components/AmbientEffectsToggle'
import LampSwitch from '@/components/LampSwitch'
import LanguageSwitch from '@/components/LanguageSwitch'
import ScrolledHeaderIsland from '@/components/header/ScrolledHeaderIsland'
import type { Locale } from '@/i18n/routing'
import { Link } from '@/i18n/navigation'
import type { AmbientEffectsLevel } from '@/lib/seasons'

type SiteHeaderProps = {
  locale: Locale
  name: string
  /**
   * Current in-locale path, kept when switching language (defaults to the
   * locale root). Pages below the home page pass their own path — on `/work`
   * it includes the query string so filters survive the switch.
   */
  path?: string
  /**
   * Dashboard ambient particle level (T037, US4): `'off'` omits the visitor
   * pause control entirely. Defaults to the dashboard `'subtle'`.
   */
  ambientEffects?: AmbientEffectsLevel
}

/** Primary navigation (contracts/routes.md §3): order follows the nav contract. */
const NAV_ITEMS = [
  { href: '/', labelKey: 'home' },
  { href: '/work', labelKey: 'work' },
  { href: '/about', labelKey: 'about' },
  { href: '/services', labelKey: 'services' },
  { href: '/resume', labelKey: 'resume' },
  { href: '/faq', labelKey: 'faq' },
] as const

// Server component: both header controls and all nav links get their localized
// strings here, so the only client JS in the header is the lamp + ambient
// islands themselves (each receives its label as a plain prop).
export default async function SiteHeader({
  locale,
  name,
  path = '/',
  ambientEffects = 'subtle',
}: SiteHeaderProps) {
  const [t, tNav, tAppearance, tSeason] = await Promise.all([
    getTranslations({ locale, namespace: 'common' }),
    getTranslations({ locale, namespace: 'nav' }),
    getTranslations({ locale, namespace: 'appearance' }),
    getTranslations({ locale, namespace: 'season' }),
  ])

  // Active-route check (contracts/routes.md §3): the query string never
  // identifies a page, so only the clean path decides which link is current.
  const currentPath = path.split('?')[0] || '/'

  return (
    <header className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 px-4 py-3">
      {/* US3: the scrolled-state island (data-scrolled) — CSS does the look. */}
      <ScrolledHeaderIsland />
      {/* First focusable element: visually hidden until focused. */}
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:z-50 focus:top-3 focus:start-3 focus:inline-flex focus:min-h-11 focus:items-center focus:rounded-md focus:bg-surface focus:px-4 focus:py-2 focus:text-ink focus:shadow-sm"
      >
        {t('skipToContent')}
      </a>
      <Link
        href="/"
        className="inline-flex min-h-11 items-center font-[family-name:var(--font-display)] text-lg font-medium underline-offset-4 hover:underline"
      >
        {name}
      </Link>
      {/* Full-width row below the brand on narrow screens (clean 320 px wrap),
          back inline between brand and controls from `sm` up. */}
      <nav aria-label={tNav('label')} className="order-last w-full sm:order-none sm:w-auto">
        <ul className="flex list-none flex-wrap items-center gap-x-1 gap-y-1 p-0">
          {NAV_ITEMS.map(({ href, labelKey }) => (
            <li key={href}>
              <Link
                href={href}
                aria-current={currentPath === href ? 'page' : undefined}
                className={`inline-flex min-h-11 items-center rounded-md px-3 text-sm underline-offset-4 hover:underline ${
                  currentPath === href ? 'font-semibold' : 'font-medium'
                }`}
              >
                {tNav(labelKey)}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
      <div className="flex items-center gap-2">
        {/* T036/T037 (US4): the ambient-motion pause control, adjacent to the
            lamp. Server-passed constant label; hidden by the island itself
            when the dashboard level is 'off' or the environment suppresses. */}
        <AmbientEffectsToggle
          label={tSeason('ambientPauseLabel')}
          ambientEffects={ambientEffects}
        />
        {/* T071 (US5): the lamp pull-string — appearance toggle. */}
        <LampSwitch label={tAppearance('lamp')} />
        <LanguageSwitch locale={locale} path={path} />
      </div>
    </header>
  )
}
