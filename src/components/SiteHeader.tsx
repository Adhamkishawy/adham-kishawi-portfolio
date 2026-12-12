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

/**
 * The AK monogram (Adham's 2026-12-12 round): his initials in the studio's cel
 * language — a book-cover frame in the blueberry primary, display-face letters
 * over a floor line, and a tiny hanging lamp swinging off the K's arm (the
 * site's light switch motif, and the favicon's source). Decorative: the
 * accessible name lives on the wrapping home link.
 */
function AkMonogram() {
  return (
    <svg
      viewBox="0 0 72 48"
      width="52"
      height="34"
      aria-hidden="true"
      focusable="false"
      shapeRendering="geometricPrecision"
      className="shrink-0 select-none"
    >
      {/* Book-cover frame */}
      <rect x="2" y="2" width="62" height="44" rx="9" fill="var(--accent)" stroke="var(--ink-line)" strokeWidth="2.8" />
      <rect x="2" y="2" width="8" height="44" rx="4" fill="var(--ink-line)" opacity="0.2" />
      {/* AK in the display face over a floor line */}
      <text
        x="33"
        y="31"
        textAnchor="middle"
        fontFamily="var(--font-display)"
        fontSize="20"
        fontWeight="700"
        letterSpacing="0.5"
        fill="var(--on-accent)"
      >
        AK
      </text>
      <path d="M13 37 L51 37" stroke="var(--on-accent)" strokeWidth="2" strokeLinecap="round" opacity="0.55" />
      {/* The little lamp hanging off the K's arm — swings on hover */}
      <g className="ak-lamp">
        <line x1="64" y1="6" x2="64" y2="16" stroke="var(--ink-line)" strokeWidth="1.8" />
        <path d="M59 24 L69 24 L66.5 16.5 L61.5 16.5 Z" fill="var(--khaki)" stroke="var(--ink-line)" strokeWidth="1.8" strokeLinejoin="round" />
        <circle cx="64" cy="26.5" r="2.6" fill="var(--lamp)" stroke="var(--ink-line)" strokeWidth="1.4" />
      </g>
    </svg>
  )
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
    <header className="grid grid-cols-[auto_1fr_auto] items-center gap-x-4 px-4 py-1.5 max-sm:grid-cols-[auto_1fr]">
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
        aria-label={`${name} — ${tNav('home')}`}
        className="group inline-flex min-h-11 items-center gap-2 rounded-md px-1"
      >
        <AkMonogram />
        <span className="sr-only">{name}</span>
      </Link>
      {/* Centered links (Adham's layout round): the nav owns the middle
          column on ≥sm; on 320px it wraps as a full-width second row. */}
      <nav
        aria-label={tNav('label')}
        className="order-last row-start-2 col-span-2 max-sm:col-span-2 sm:order-none sm:row-start-1 sm:col-start-2 sm:justify-self-center"
      >
        <ul className="flex list-none flex-wrap items-center justify-center gap-x-0.5 gap-y-0.5 p-0">
          {NAV_ITEMS.map(({ href, labelKey }) => (
            <li key={href}>
              <Link
                href={href}
                aria-current={currentPath === href ? 'page' : undefined}
                className={`inline-flex min-h-11 items-center rounded-lg px-3 text-sm underline-offset-4 transition-colors hover:bg-surface ${
                  currentPath === href ? 'font-semibold' : 'font-medium'
                }`}
              >
                {tNav(labelKey)}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
      <div className="flex items-center gap-1.5 sm:col-start-3 sm:justify-self-end">
        {/* The weather dial (ambient pause) — diegetic control. */}
        <AmbientEffectsToggle
          label={tSeason('ambientPauseLabel')}
          ambientEffects={ambientEffects}
        />
        {/* The hanging studio lamp — appearance toggle. */}
        <LampSwitch label={tAppearance('lamp')} />
        <LanguageSwitch locale={locale} path={path} />
      </div>
    </header>
  )
}
