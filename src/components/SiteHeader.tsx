import { getTranslations } from 'next-intl/server'

import AmbientEffectsToggle from '@/components/AmbientEffectsToggle'
import LampSwitch from '@/components/LampSwitch'
import LanguageSwitch from '@/components/LanguageSwitch'
import {
  FloatingDesktopNav,
  FloatingMobileDrawer,
  FloatingMobileMenuButton,
  FloatingNavProvider,
  NavLinkIcon,
  type FloatingNavLinkItem,
} from '@/components/header/FloatingNavClient'
import HomeLink from '@/components/HomeLink'
import ScrolledHeaderIsland from '@/components/header/ScrolledHeaderIsland'
import SeasonalFrostFrame from '@/components/studio/SeasonalFrostFrame'
import type { Locale } from '@/i18n/routing'
import { Link } from '@/i18n/navigation'
import type { AmbientEffectsLevel, SeasonId } from '@/lib/seasons'
import { getPublicSettingsSafe } from '@/lib/settings'

type SiteHeaderProps = {
  locale: Locale
  name: string
  /** Current in-locale path, kept when switching language. */
  path?: string
  /** Dashboard ambient particle level. */
  ambientEffects?: AmbientEffectsLevel
  /** Active seasonal mood (defaults cleanly from cached settings if omitted). */
  season?: SeasonId
}

/**
 * Hand-inked calligraphic `AK` studio monogram — clean brush/ink lettering with
 * a delicate studio lamp nib dangling off the K that tilts softly on hover.
 */
function AkMonogram() {
  return (
    <svg
      viewBox="0 0 68 40"
      width="52"
      height="31"
      aria-hidden="true"
      focusable="false"
      shapeRendering="geometricPrecision"
      className="shrink-0 select-none overflow-visible"
    >
      {/* Subtle hand-drawn brush swash baseline */}
      <path
        d="M4 34 Q 28 31, 52 34.5"
        fill="none"
        stroke="var(--accent)"
        strokeWidth="2.4"
        strokeLinecap="round"
        opacity="0.72"
      />
      {/* Hand-inked AK studio mark */}
      <text
        x="26"
        y="28"
        textAnchor="middle"
        fontFamily="var(--font-display)"
        fontSize="26"
        fontWeight="400"
        letterSpacing="0.4"
        fill="var(--ink)"
      >
        AK
      </text>
      {/* Delicate swinging studio nib-lamp on the K's arm */}
      <g className="ak-lamp">
        <line x1="56" y1="6" x2="56" y2="14.5" stroke="var(--ink)" strokeWidth="1.8" strokeLinecap="round" />
        <path
          d="M50.5 23.5 H61.5 L59 14.5 H53 Z"
          fill="var(--khaki)"
          stroke="var(--ink)"
          strokeWidth="1.7"
          strokeLinejoin="round"
        />
        <circle cx="56" cy="25.8" r="2.6" fill="var(--lamp)" stroke="var(--ink)" strokeWidth="1.5" />
      </g>
    </svg>
  )
}

/** Identical 4 navigation routes on both Desktop and Mobile + Contact CTA. */
const SHARED_NAV_ITEMS = [
  { href: '/work', labelKey: 'work', icon: 'work' },
  { href: '/about', labelKey: 'about', icon: 'about' },
  { href: '/services', labelKey: 'services', icon: 'services' },
  { href: '/resume', labelKey: 'resume', icon: 'resume' },
] as const

export default async function SiteHeader({
  locale,
  name,
  path = '/',
  ambientEffects = 'subtle',
  season,
}: SiteHeaderProps) {
  const resolvedSeason: SeasonId =
    season ?? (await getPublicSettingsSafe(locale))?.activeSeason ?? 'default'

  const [t, tNav, tAppearance, tSeason] = await Promise.all([
    getTranslations({ locale, namespace: 'common' }),
    getTranslations({ locale, namespace: 'nav' }),
    getTranslations({ locale, namespace: 'appearance' }),
    getTranslations({ locale, namespace: 'season' }),
  ])

  const currentPath = path.split('?')[0] || '/'

  const navItems: FloatingNavLinkItem[] = SHARED_NAV_ITEMS.map(({ href, labelKey, icon }) => ({
    href,
    label: tNav(labelKey),
    icon,
  }))

  const contactItem: FloatingNavLinkItem = {
    href: '/contact',
    label: tNav('contact'),
    icon: 'contact',
  }

  return (
    <header className="sticky top-2 z-40 mx-auto w-full max-w-[78rem] px-3 pt-1 sm:top-3 sm:px-6">
      <ScrolledHeaderIsland />

      {/* First focusable element: visually hidden until focused */}
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:top-3 focus:start-3 focus:z-50 focus:inline-flex focus:min-h-11 focus:items-center focus:rounded-full focus:border-2 focus:border-ink-line focus:bg-surface focus:px-4 focus:py-2 focus:text-ink focus:shadow-sm"
      >
        {t('skipToContent')}
      </a>

      <FloatingNavProvider currentPath={currentPath}>
        <SeasonalFrostFrame
          season={resolvedSeason}
          ambientEffects={ambientEffects}
          coverage={0.22}
          blur={1.1}
          seed={41}
          sparkle={0.4}
          snowCap
          snowCapVariant="wide"
          className="rounded-full"
        >
          <div className="studio-floating-nav relative flex items-center justify-between gap-1.5 rounded-full px-2 py-1 sm:gap-2 sm:px-4 sm:py-1.5">
            {/* Hand-inked AK brand mark (links to Home) */}
            <HomeLink
              aria-label={`AK — ${name} — ${tNav('home')}`}
              className="group relative z-10 inline-flex min-h-11 shrink-0 items-center rounded-full px-1.5"
            >
              <AkMonogram />
              <span className="sr-only">{name}</span>
            </HomeLink>

            {/* Hand-drawn animated desktop links (hidden on < lg) */}
            <div className="relative z-10 hidden items-center justify-center lg:flex">
              <FloatingDesktopNav
                navLabel={tNav('label')}
                currentPath={currentPath}
                items={navItems}
              />
            </div>

            {/* Single unified control cluster (NO duplicate weather dial) + Contact CTA */}
            <div className="relative z-10 flex items-center gap-1 sm:gap-1.5">
              <LampSwitch label={tAppearance('lamp')} />
              <LanguageSwitch locale={locale} path={path} />
              <AmbientEffectsToggle
                label={tSeason('ambientPauseLabel')}
                ambientEffects={ambientEffects}
              />
              {/* The way to him stays in sight on a phone, as its icon; the narrowest ones have it in the menu. */}
              <Link
                href={contactItem.href}
                aria-current={currentPath === contactItem.href ? 'page' : undefined}
                className="studio-nav-cta inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center gap-1.5 rounded-full text-sm font-semibold max-[374px]:hidden lg:ms-1 lg:px-4"
              >
                <NavLinkIcon icon={contactItem.icon} className="size-4 shrink-0 rtl:-scale-x-100" />
                <span className="sr-only lg:not-sr-only">{contactItem.label}</span>
              </Link>
              <FloatingMobileMenuButton
                menuOpenLabel={tNav('menuOpen')}
                menuCloseLabel={tNav('menuClose')}
              />
            </div>
          </div>
        </SeasonalFrostFrame>

        {/* Floating mobile drawer — exact 1:1 link parity with Desktop */}
        <FloatingMobileDrawer
          navLabel={tNav('label')}
          currentPath={currentPath}
          items={navItems}
          contactItem={contactItem}
        />
      </FloatingNavProvider>

      {/* Without JavaScript the menu button cannot open: the same links, plainly
          (spec 002 FR-003). From `lg` up the bar already shows them. */}
      <noscript>
        <nav aria-label={tNav('label')} className="nojs-nav">
          {[...navItems, contactItem].map(({ href, label }) => (
            <Link key={href} href={href} aria-current={currentPath === href ? 'page' : undefined}>
              {label}
            </Link>
          ))}
        </nav>
      </noscript>
    </header>
  )
}
