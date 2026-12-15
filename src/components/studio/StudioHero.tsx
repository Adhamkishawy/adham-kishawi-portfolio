import { getTranslations } from 'next-intl/server'

import AvailabilityBadge from '@/components/portfolio/AvailabilityBadge'
import { Link } from '@/i18n/navigation'
import type { Locale } from '@/i18n/routing'
import type { PublicAboutProfile } from '@/lib/content/content-mappers'
import { getSeasonPreset, type SeasonId } from '@/lib/seasons'
import type { PublicSiteSettings } from '@/lib/settings'
import { resolveStudioSlot } from '@/lib/studio-assets'

import type { CSSProperties } from 'react'

import StudioHeroDesktopScene from './StudioHeroDesktopScene'
import StudioHeroInteractiveStage from './StudioHeroInteractiveStage'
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
  const [tHome, tSeason, tNav] = await Promise.all([
    getTranslations({ locale, namespace: 'home' }),
    getTranslations({ locale, namespace: 'season' }),
    getTranslations({ locale, namespace: 'nav' }),
  ])

  const preset = getSeasonPreset(activeSeason)
  const desktopSlot = resolveStudioSlot('hero-desktop')
  const mobileSlot = resolveStudioSlot('hero-mobile')

  const ctaPrimary =
    'inline-flex min-h-11 items-center justify-center rounded-lg bg-accent px-5 text-sm font-medium text-on-accent shadow-sm transition-[transform,box-shadow,opacity] duration-200 hover:-translate-y-0.5 hover:shadow-md hover:opacity-95 active:scale-[0.98] motion-reduce:hover:translate-y-0 motion-reduce:active:scale-100 sm:px-6 sm:text-base'
  const ctaSecondary =
    'inline-flex min-h-11 items-center justify-center rounded-lg border border-ink/20 bg-surface/80 px-5 text-sm font-medium text-ink transition-colors duration-150 hover:border-accent hover:text-accent sm:px-6 sm:text-base'
  const intentLink =
    'inline-flex min-h-11 items-center text-sm font-medium text-muted underline-offset-4 transition-colors duration-150 hover:text-accent hover:underline'

  const hiringCtaLabel = profile?.primaryCtaHiring || tHome('intentHiring')

  return (
    <section
      aria-labelledby="studio-hero-heading"
      className="mx-auto grid w-full max-w-[70rem] gap-8 sm:gap-10 lg:grid-cols-[minmax(0,0.92fr)_minmax(0,1.08fr)] lg:items-center lg:gap-12"
    >
      {/* Reading column: H1 is LCP; `wrap-anywhere` + `s.owner.role` as first <p>
          preserve multi-viewport wrapping guarantees at 320 px. */}
      <div className="min-w-0 wrap-anywhere">
        <div className="mb-4 flex flex-wrap items-center gap-x-3 gap-y-2">
          <AvailabilityBadge availability={s.availability} locale={locale} />
          <span aria-hidden="true" className="text-muted/50">
            ·
          </span>
          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-muted">
            <span aria-hidden="true" className="size-1.5 shrink-0 rounded-full bg-season" />
            <span>{tSeason(`names.${preset.id}`)}</span>
          </span>
        </div>

        <h1
          id="studio-hero-heading"
          style={{ '--enter-delay': '0ms' } as CSSProperties}
          className="studio-hero-enter font-[family-name:var(--font-display)] text-balance text-4xl font-semibold leading-[1.08] tracking-[-0.02em] sm:text-5xl lg:text-[3.35rem]"
        >
          {profile?.heroHeadline || s.owner.name}
        </h1>
        <p
          style={{ '--enter-delay': '50ms' } as CSSProperties}
          className="studio-hero-enter mt-3 text-lg font-medium text-accent sm:mt-4 sm:text-xl"
        >
          {s.owner.role}
        </p>
        <p
          style={{ '--enter-delay': '75ms' } as CSSProperties}
          className="studio-hero-enter mt-3 max-w-[44ch] text-pretty text-base leading-relaxed text-muted sm:mt-5 sm:text-[1.0625rem]"
        >
          {s.owner.intro}
        </p>

        {/* FR-002: two primary CTAs — hiring teams and freelance clients. */}
        <p
          style={{ '--enter-delay': '100ms' } as CSSProperties}
          className="studio-hero-enter mt-6 flex flex-wrap gap-3 sm:mt-8"
        >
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

        {/* Quiet inline secondary paths without stacked chip borders. */}
        <nav aria-label={tHome('intentHeading')} className="mt-4 sm:mt-6">
          <h2 className="sr-only">{tHome('intentHeading')}</h2>
          <ul className="flex list-none flex-wrap items-center gap-x-3 gap-y-1 p-0">
            <li>
              <Link href="/services" className={intentLink}>
                {tNav('services')}
              </Link>
            </li>
            <li aria-hidden="true" className="text-muted/40">
              ·
            </li>
            <li>
              <Link href="/about" className={intentLink}>
                {tHome('intentBrowsing')}
              </Link>
            </li>
            <li aria-hidden="true" className="text-muted/40">
              ·
            </li>
            <li>
              <Link href="/resume" className={intentLink}>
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
        style={{ '--enter-delay': '120ms' } as CSSProperties}
        className="studio-hero-enter w-full min-w-0"
      >
        <StudioHeroInteractiveStage>
          <StudioHeroDesktopScene
            season={preset.id}
            ambientEffects={s.ambientEffects}
            className="hidden lg:block"
          />
          <StudioHeroMobileScene
            season={preset.id}
            ambientEffects={s.ambientEffects}
            className="mx-auto max-w-[18.5rem] sm:max-w-[23rem] lg:hidden"
          />
        </StudioHeroInteractiveStage>
      </div>
    </section>
  )
}

