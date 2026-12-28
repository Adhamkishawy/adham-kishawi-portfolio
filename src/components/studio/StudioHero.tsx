import { getTranslations } from 'next-intl/server'
import { ArrowRight, ChevronDown } from 'lucide-react'
import type { CSSProperties } from 'react'

import AvailabilityBadge from '@/components/portfolio/AvailabilityBadge'
import { Link } from '@/i18n/navigation'
import type { Locale } from '@/i18n/routing'
import type { PublicAboutProfile } from '@/lib/content/content-mappers'
import { getSeasonPreset } from '@/lib/seasons'
import type { PublicSiteSettings } from '@/lib/settings'

import InkFilters, { InkFiltersLater } from './InkFilters'
import InkPointer from './InkPointer'
import InkWords from './InkWords'

interface StudioHeroProps {
  s: PublicSiteSettings
  profile: PublicAboutProfile | null
  locale: Locale
  hasFeaturedProjects: boolean
}

/**
 * The opening of Home (specs/010-into-the-painting US1), in front of
 * StudioScene:
 *
 * 1. His name in ink on the house wall beside the lit window, with what he
 *    does, his availability and the two ways in. Real HTML, complete and
 *    clickable from the first paint. The house wall is a flat plane, so the
 *    runtime moves this copy with the camera by a plain shift and scale.
 * 2. The travel: empty scroll in which the camera goes through the window
 *    (only with full motion; globals.css).
 * 3. The welcome, inside: who he is, and the other places to start.
 */
export default async function StudioHero({ s, profile, locale, hasFeaturedProjects }: StudioHeroProps) {
  const [t, tSeason] = await Promise.all([
    getTranslations({ locale, namespace: 'home' }),
    getTranslations({ locale, namespace: 'season' }),
  ])
  const enter = (ms: number) => ({ '--enter-delay': `${ms}ms` }) as CSSProperties
  const hiringLabel = profile?.primaryCtaHiring || t('intentHiring')
  const placeLink =
    'font-medium text-ink underline decoration-accent/50 underline-offset-4 transition-colors duration-150 hover:text-accent hover:decoration-accent'

  return (
    <section aria-labelledby="studio-hero-heading" data-studio-hero="" className="studio-hero">
      {/* React puts it in the head: the wall waits for the name, so both come with the first paint. */}
      <link rel="expect" href="#studio-hero-heading" blocking="render" />
      <InkFilters opening="name" />
      <div data-hero-copy="" className="hero-wall">
        <div className="hero-wall-copy wrap-anywhere">
          <h1 id="studio-hero-heading" className="hero-name">
            <InkWords opening text={s.owner.name} />
          </h1>
          <InkFiltersLater />
          <p style={enter(900)} className="hero-enter hero-does">
            {profile?.heroHeadline || s.owner.role}
          </p>
          <div style={enter(1050)} className="hero-enter hero-actions">
            {hasFeaturedProjects ? (
              <a href="#featured-work" className="hero-cta hero-cta-main">
                <span>{hiringLabel}</span>
                <ArrowRight aria-hidden="true" className="size-4 shrink-0 rtl:rotate-180" />
              </a>
            ) : (
              <Link href="/work" className="hero-cta hero-cta-main">
                <span>{hiringLabel}</span>
                <ArrowRight aria-hidden="true" className="size-4 shrink-0 rtl:rotate-180" />
              </Link>
            )}
            <a href="#contact" className="hero-cta">
              {profile?.primaryCtaClient || t('intentClient')}
            </a>
          </div>
          <div style={enter(1200)} className="hero-enter hero-status">
            <AvailabilityBadge availability={s.availability} locale={locale} />
            <span data-hero-season="">{tSeason(`inTown.${getSeasonPreset(s.activeSeason).id}`)}</span>
          </div>
        </div>
        <p style={enter(1500)} className="hero-enter hero-inside">
          {t('stepInside')}
          <ChevronDown aria-hidden="true" className="size-5 shrink-0" />
        </p>
      </div>

      <div aria-hidden="true" className="hero-travel" />

      <div data-hero-welcome="" className="hero-welcome px-4 sm:px-6">
        <section aria-labelledby="welcome-heading" data-reveal className="station-section">
          <h2 id="welcome-heading" className="station-heading">
            <InkWords text={t('welcomeHeading')} />
          </h2>
          <p data-reveal-lead className="mt-6 max-w-[42ch] text-pretty text-lg leading-relaxed text-ink/90 sm:text-xl">
            {s.owner.intro}
          </p>
          <nav aria-label={t('intentHeading')} data-reveal-item className="mt-6">
            <p className="text-lg leading-10 text-ink/80">
              {t.rich('intentLine', {
                services: (chunks) => (
                  <Link href="/services" className={placeLink}>
                    {chunks}
                  </Link>
                ),
                story: (chunks) => (
                  <Link href="/about#studio-story" className={placeLink}>
                    {chunks}
                  </Link>
                ),
                resume: (chunks) => (
                  <Link href="/resume" className={placeLink}>
                    {chunks}
                  </Link>
                ),
              })}
            </p>
          </nav>
        </section>
      </div>
      <InkPointer />
    </section>
  )
}
