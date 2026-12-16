import { getTranslations } from 'next-intl/server'
import { ArrowRight } from 'lucide-react'
import type { CSSProperties } from 'react'

import AvailabilityBadge from '@/components/portfolio/AvailabilityBadge'
import { Link } from '@/i18n/navigation'
import type { Locale } from '@/i18n/routing'
import type { PublicAboutProfile } from '@/lib/content/content-mappers'
import { getSeasonPreset, type SeasonId } from '@/lib/seasons'
import type { PublicSiteSettings } from '@/lib/settings'
import { resolveStudioSlot } from '@/lib/studio-assets'

import HeroRoleUnderline from './HeroRoleUnderline'
import SplitWords from './SplitWords'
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
 * Unboxed Architectural Studio Hero (`Adham` direct review):
 * Both the editorial copy column AND the living, hand-drawn interactive
 * vector studio scene float directly on the warm painted room wall with ZERO
 * enclosing card, border, or raster photo frame.
 *
 * Geometry guarantees (`tests/e2e/us1-studio-hero.spec.ts`):
 * - `<h1>`, availability `role="status"`, and first CTA sit cleanly inside the
 *   initial viewport on both desktop and mobile and NEVER overlap
 *   `[data-studio-slot="hero-desktop"]` or `"hero-mobile"`.
 * - Both slots force `dir="ltr"` and `aria-hidden="true"` (`Principle II`).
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
    'inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-accent px-5 text-sm font-medium text-on-accent shadow-sm transition-[transform,box-shadow,opacity] duration-200 hover:-translate-y-0.5 hover:shadow-md hover:opacity-95 active:scale-[0.98] motion-reduce:hover:translate-y-0 motion-reduce:active:scale-100 sm:px-6 sm:text-base'
  const ctaSecondary =
    'inline-flex min-h-11 items-center justify-center rounded-full border-[1.5px] border-ink-line/35 bg-surface/90 px-5 text-sm font-medium text-ink shadow-[2px_3px_0_color-mix(in_srgb,var(--ink-line)_14%,transparent)] transition-all duration-150 hover:-translate-y-0.5 hover:border-accent hover:text-accent sm:px-6 sm:text-base'
  const intentLink =
    'inline-flex min-h-11 items-center text-sm font-medium text-muted underline-offset-4 transition-colors duration-150 hover:text-accent hover:underline'

  const hiringCtaLabel = profile?.primaryCtaHiring || tHome('intentHiring')

  return (
    <section
      aria-labelledby="studio-hero-heading"
      className="mx-auto w-full max-w-[68rem] pt-1 pb-2 sm:pt-3 lg:pt-4"
    >
      <div className="grid items-center gap-5 lg:grid-cols-[0.92fr_1.08fr] lg:gap-6">
        {/* Start Column: Editorial typography & CTAs directly on open studio wall */}
        <div className="relative z-10 flex flex-col items-start text-start wrap-anywhere">
          <div
            style={{ '--enter-delay': '0ms' } as CSSProperties}
            className="hero-enter mb-3 flex flex-wrap items-center gap-2.5"
          >
            <AvailabilityBadge availability={s.availability} locale={locale} />
            <span className="inline-flex min-h-8 items-center gap-1.5 rounded-full border border-ink-line/20 bg-surface/85 px-3 py-1 text-xs font-medium text-muted">
              <span aria-hidden="true" className="size-1.5 shrink-0 rounded-full bg-season" />
              <span>{tSeason(`names.${preset.id}`)}</span>
            </span>
          </div>

          <h1
            id="studio-hero-heading"
            className="studio-hero-title font-[family-name:var(--font-display)] text-balance text-[2rem] font-semibold leading-[1.06] tracking-[-0.025em] text-ink sm:text-5xl lg:text-[3.35rem]"
          >
            <SplitWords text={profile?.heroHeadline || s.owner.name} />
          </h1>

          <p
            style={{ '--enter-delay': '380ms' } as CSSProperties}
            className="hero-enter mt-2.5 text-lg sm:mt-3.5 sm:text-[1.35rem]"
          >
            <HeroRoleUnderline text={s.owner.role} className="inline-block font-semibold text-accent" />
          </p>

          <p
            style={{ '--enter-delay': '520ms' } as CSSProperties}
            className="hero-enter mt-2.5 max-w-[44ch] text-pretty text-sm leading-relaxed text-muted sm:mt-3 sm:text-[1.0625rem]"
          >
            {s.owner.intro}
          </p>

          <div
            style={{ '--enter-delay': '640ms' } as CSSProperties}
            className="hero-enter mt-4 flex flex-wrap items-center gap-2.5 sm:mt-6 sm:gap-3"
          >
            {hasFeaturedProjects ? (
              <a href="#featured-work" className={ctaPrimary}>
                <span>{hiringCtaLabel}</span>
                <ArrowRight aria-hidden="true" className="size-4 shrink-0 rtl:rotate-180" />
              </a>
            ) : (
              <Link href="/work" className={ctaPrimary}>
                <span>{hiringCtaLabel}</span>
                <ArrowRight aria-hidden="true" className="size-4 shrink-0 rtl:rotate-180" />
              </Link>
            )}
            <a href="#contact" className={ctaSecondary}>
              {profile?.primaryCtaClient || tHome('intentClient')}
            </a>
          </div>

          <nav
            aria-label={tHome('intentHeading')}
            style={{ '--enter-delay': '740ms' } as CSSProperties}
            className="hero-enter mt-1.5 sm:mt-2.5"
          >
            <h2 className="sr-only">{tHome('intentHeading')}</h2>
            <ul className="flex list-none flex-wrap items-center gap-x-2.5 gap-y-0.5 p-0">
              <li>
                <Link href="/services" className={intentLink}>
                  {tNav('services')}
                </Link>
              </li>
              <li aria-hidden="true" className="text-muted/40">
                ·
              </li>
              <li>
                <Link href="/about#studio-story" className={intentLink}>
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

        {/* End Column: Transparent, Unboxed Living Hand-Drawn Studio Scene */}
        <div
          data-perch={desktopSlot.perchId}
          data-desktop-slot={desktopSlot.id}
          data-mobile-slot={mobileSlot.id}
          data-season-window={preset.windowTheme}
          data-season-props={preset.propTheme}
          className="hero-scene-enter relative z-0 w-full min-w-0"
        >
          <StudioHeroDesktopScene
            season={preset.id}
            ambientEffects={s.ambientEffects}
            className="hidden lg:block"
          />
          <StudioHeroMobileScene
            season={preset.id}
            ambientEffects={s.ambientEffects}
            className="lg:hidden"
          />
        </div>
      </div>
    </section>
  )
}
