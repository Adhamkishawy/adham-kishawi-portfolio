import { getTranslations } from 'next-intl/server'

import AvailabilityBadge from '@/components/portfolio/AvailabilityBadge'
import { Link } from '@/i18n/navigation'
import type { Locale } from '@/i18n/routing'
import type { PublicAboutProfile } from '@/lib/content/content-mappers'
import { getSeasonPreset, type SeasonId } from '@/lib/seasons'
import type { PublicSiteSettings } from '@/lib/settings'
import { resolveStudioSlot } from '@/lib/studio-assets'

import StudioHeroDesktopScene from './StudioHeroDesktopScene'
import StudioHeroMobileScene from './StudioHeroMobileScene'

interface StudioHeroProps {
  s: PublicSiteSettings
  profile: PublicAboutProfile | null
  activeSeason: SeasonId
  locale: Locale
  hasFeaturedProjects: boolean
}

/**
 * T017 (US1): "The Studio, Unfolded" Server Component hero.
 * Zero client JS: `<h1>` remains the plain-text LCP element inside a
 * `wrap-anywhere` reading column, paired with dedicated responsive desktop (`lg+`)
 * and compact portrait mobile (`< lg`) cel-shaded scenes inside unmirrored
 * `dir="ltr"` containers anchored by `data-perch="hero-stage"`.
 *
 * T010 (feature 005): the hero now opens INTO the fixed studio room
 * (`StudioRoomStage`) — the scenes carry no card chrome, so the desk furniture
 * reads as standing inside the room behind the text. The reading column, the
 * `data-perch="hero-stage"` mascot zone and the first-paint text-first
 * behavior are unchanged (FR-003).
 */
export default async function StudioHero({
  s,
  profile,
  activeSeason,
  locale,
  hasFeaturedProjects,
}: StudioHeroProps) {
  const [tHome, tSeason] = await Promise.all([
    getTranslations({ locale, namespace: 'home' }),
    getTranslations({ locale, namespace: 'season' }),
  ])

  const preset = getSeasonPreset(activeSeason)
  const desktopSlot = resolveStudioSlot('hero-desktop')
  const mobileSlot = resolveStudioSlot('hero-mobile')

  const ctaPrimary =
    'inline-flex min-h-11 items-center justify-center rounded-md bg-accent px-5 font-medium text-on-accent underline-offset-4 hover:underline'
  const ctaSecondary =
    'inline-flex min-h-11 items-center justify-center rounded-md border border-accent px-5 font-medium text-accent underline-offset-4 hover:underline'
  const intentChip =
    'inline-flex min-h-11 items-center rounded-full border border-muted/50 bg-surface px-4 text-sm text-ink underline-offset-4 hover:border-season hover:underline'

  const hiringCtaLabel = profile?.primaryCtaHiring || tHome('intentHiring')

  return (
    <section
      aria-labelledby="studio-hero-heading"
      className="mx-auto grid w-full max-w-[68rem] gap-8 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)] lg:items-center lg:gap-10"
    >
      {/* Reading column: H1 is LCP; `wrap-anywhere` + `s.owner.role` as first <p>
          preserve multi-viewport wrapping guarantees at 320 px. */}
      <div className="min-w-0 wrap-anywhere">
        <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-season/40 bg-season-soft px-3 py-1 text-xs font-medium text-ink">
          <span aria-hidden="true" className="size-2 shrink-0 rounded-full bg-season" />
          <span>{tSeason(`names.${preset.id}`)}</span>
        </div>

        <h1
          id="studio-hero-heading"
          className="font-[family-name:var(--font-display)] text-balance text-3xl font-medium sm:text-5xl"
        >
          {profile?.heroHeadline || s.owner.name}
        </h1>
        <p className="mt-3 text-lg text-muted sm:mt-4 sm:text-xl">{s.owner.role}</p>
        <p className="mt-4 text-base leading-relaxed sm:mt-6 sm:text-lg">{s.owner.intro}</p>

        <div className="mt-5 sm:mt-6">
          <AvailabilityBadge availability={s.availability} locale={locale} />
        </div>

        {/* FR-002: two primary CTAs — hiring teams and freelance clients. */}
        <p className="mt-6 flex flex-wrap gap-3 sm:mt-8">
          {hasFeaturedProjects ? (
            <a href="#featured-work" className={ctaPrimary}>
              {hiringCtaLabel}
            </a>
          ) : (
            <Link href="/work" className={ctaPrimary}>
              {hiringCtaLabel}
            </Link>
          )}
          <a href="#contact" className={ctaSecondary}>
            {profile?.primaryCtaClient || tHome('intentClient')}
          </a>
        </p>

        {/* Plain intent navigation + localized Resume shortcut: zero client JS. */}
        <nav aria-label={tHome('intentHeading')} className="mt-6 sm:mt-8">
          <h2 className="text-sm font-semibold tracking-wide text-muted">
            {tHome('intentHeading')}
          </h2>
          <ul className="mt-3 flex list-none flex-wrap gap-2 p-0">
            <li>
              {hasFeaturedProjects ? (
                <a href="#featured-work" className={intentChip}>
                  {tHome('intentHiring')}
                </a>
              ) : (
                <Link href="/work" className={intentChip}>
                  {tHome('intentHiring')}
                </Link>
              )}
            </li>
            <li>
              <a href="#contact" className={intentChip}>
                {tHome('intentClient')}
              </a>
            </li>
            <li>
              <Link href="/about" className={intentChip}>
                {tHome('intentBrowsing')}
              </Link>
            </li>
            <li>
              <Link href="/resume" className={intentChip}>
                {tSeason('heroResumeCta')}
              </Link>
            </li>
          </ul>
        </nav>
      </div>

      {/* Studio illustration stage (`data-perch="hero-stage"`): dedicated portrait
          composition below `lg`, rich room studio scene at `lg+`. Both force `dir="ltr"`
          so furniture & lighting never mirror in Arabic RTL. */}
      <div
        data-perch={desktopSlot.perchId}
        data-desktop-slot={desktopSlot.id}
        data-mobile-slot={mobileSlot.id}
        data-season-window={preset.windowTheme}
        data-season-props={preset.propTheme}
        className="w-full min-w-0"
      >
        <StudioHeroDesktopScene
          season={preset.id}
          className="hidden lg:block"
        />
        <StudioHeroMobileScene
          season={preset.id}
          className="mx-auto max-w-[24rem] lg:hidden"
        />
      </div>
    </section>
  )
}

