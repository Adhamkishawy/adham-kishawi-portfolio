import { getTranslations } from 'next-intl/server'
import { ArrowRight } from 'lucide-react'
import { preload } from 'react-dom'
import type { CSSProperties } from 'react'

import AvailabilityBadge from '@/components/portfolio/AvailabilityBadge'
import { Link } from '@/i18n/navigation'
import type { Locale } from '@/i18n/routing'
import type { PublicAboutProfile } from '@/lib/content/content-mappers'
import { getSeasonPreset, type SeasonId } from '@/lib/seasons'
import type { PublicSiteSettings } from '@/lib/settings'
import { PLATES, PLATE_SIZES, plateSrcSet, type PlateId } from '@/lib/studio-day'

import HeroRoleUnderline from './HeroRoleUnderline'
import SplitWords from './SplitWords'
import StudioHeroArt from './StudioHeroArt'
import StudioHeroLive from './StudioHeroLive'

interface StudioHeroProps {
  s: PublicSiteSettings
  profile: PublicAboutProfile | null
  activeSeason: SeasonId
  locale: Locale
  hasFeaturedProjects: boolean
}

/**
 * The Home hero — "the studio wakes up": the opening shot of the "A Day in
 * the Studio" film (docs/rnd/05-studio-day-direction.md §2 station 1).
 *
 * A full-bleed painted room (StudioHeroArt) with Adham standing by his desk;
 * the copy sits on calm paper on the inline-start side (the camera, never
 * the art, moves for Arabic). Everything is server-rendered: the first
 * painted frame is complete without JS, and the heading, status and CTAs are
 * real HTML, readable and clickable from the first frame (the intro never
 * blocks input). The intro is a CSS timeline that starts with the first
 * paint (globals.css → "The studio wakes up"); StudioHeroLive only marks its
 * end, gates the ambient loops and runs the pointer depth; the stage runtime
 * takes the camera over on scroll (studio-day-runtime.ts).
 *
 * Contracts (tests/e2e/us1-studio-hero.spec.ts): the H1, the availability
 * `role="status"` and the first CTA sit inside the first viewport and never
 * under Adham; the art (`[data-perch="hero-stage"]`) is `dir="ltr"` and
 * `aria-hidden`, and its plate follows the visitor's Daylight/Lamp-on.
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

  // The hero plates are the LCP. Morning is Daylight's final frame, night is
  // Daylight's opening frame and Lamp-on's final frame; dusk is the intro's
  // middle step. Same srcset + sizes as the <img>s, so the preload and the
  // image always resolve to the same file (small plate on narrow screens).
  const preloadPlate = (id: PlateId, fetchPriority: 'high' | 'auto') =>
    preload(PLATES[id].src, {
      as: 'image',
      imageSrcSet: plateSrcSet(id),
      imageSizes: PLATE_SIZES,
      fetchPriority,
    })
  preloadPlate('morning', 'high')
  preloadPlate('night', 'high')
  preloadPlate('dusk', 'auto')

  const preset = getSeasonPreset(activeSeason)
  const ambient = s.ambientEffects === 'off' ? 'off' : 'on'

  const ctaPrimary =
    'inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-accent px-5 text-sm font-medium text-on-accent shadow-sm transition-[transform,box-shadow,opacity] duration-200 hover:-translate-y-0.5 hover:shadow-md hover:opacity-95 active:scale-[0.98] motion-reduce:hover:translate-y-0 motion-reduce:active:scale-100 sm:px-6 sm:text-base'
  const ctaSecondary =
    'inline-flex min-h-11 items-center justify-center rounded-full border-[1.5px] border-ink-line/35 bg-surface/90 px-5 text-sm font-medium text-ink shadow-[2px_3px_0_color-mix(in_srgb,var(--ink-line)_14%,transparent)] transition-all duration-150 hover:-translate-y-0.5 hover:border-accent hover:text-accent sm:px-6 sm:text-base'
  const intentLink =
    'inline-flex min-h-11 items-center text-sm font-medium text-muted underline-offset-4 transition-colors duration-150 hover:text-accent hover:underline'

  const hiringCtaLabel = profile?.primaryCtaHiring || tHome('intentHiring')
  const enter = (ms: number) => ({ '--enter-delay': `${ms}ms` }) as CSSProperties

  return (
    <section
      aria-labelledby="studio-hero-heading"
      data-studio-hero=""
      data-station="desk"
      className="studio-hero"
    >
      <StudioHeroArt ambient={ambient} />

      <div data-hero-copy="" className="studio-hero-copy">
        <div className="studio-hero-column wrap-anywhere">
          <div style={enter(150)} className="hero-enter flex flex-wrap items-center gap-2.5">
            <AvailabilityBadge availability={s.availability} locale={locale} />
            <span className="inline-flex min-h-8 items-center gap-1.5 rounded-full border border-ink-line/20 bg-surface/85 px-3 py-1 text-xs font-medium text-muted">
              <span aria-hidden="true" className="size-1.5 shrink-0 rounded-full bg-season" />
              <span>{tSeason(`names.${preset.id}`)}</span>
            </span>
          </div>

          <h1
            id="studio-hero-heading"
            className="studio-hero-title mt-4 font-[family-name:var(--font-display)] text-balance font-semibold text-ink lg:mt-6"
          >
            <SplitWords text={profile?.heroHeadline || s.owner.name} />
          </h1>

          <p style={enter(950)} className="hero-enter mt-3 text-lg sm:text-[1.35rem] lg:mt-5">
            {/* The headline already says what he does: under it, who he is. With no
                headline the H1 is his name, so this line carries the role. */}
            <HeroRoleUnderline
              text={profile?.heroHeadline ? s.owner.name : s.owner.role}
              className="inline-block font-semibold text-accent"
            />
          </p>

          <p
            style={enter(1050)}
            className="hero-enter mt-2.5 max-w-[40ch] text-pretty text-[0.9375rem] leading-relaxed text-muted sm:text-[1.0625rem] lg:mt-3"
          >
            {s.owner.intro}
          </p>

          <div
            style={enter(1150)}
            className="hero-enter mt-4 flex flex-wrap items-center gap-2.5 sm:gap-3 lg:mt-7"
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
            style={enter(1250)}
            className="hero-enter mt-1.5 lg:mt-2.5"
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
      </div>

      <StudioHeroLive />
    </section>
  )
}
