import { hasLocale } from 'next-intl'
import { getTranslations, setRequestLocale } from 'next-intl/server'
import { notFound } from 'next/navigation'
import { ArrowRight, Mail } from 'lucide-react'

import SiteFooter from '@/components/SiteFooter'
import SiteHeader from '@/components/SiteHeader'
import ServiceCard from '@/components/portfolio/ServiceCard'
import SkillBadgeList from '@/components/portfolio/SkillBadgeList'
import FeaturedWorkCarousel from '@/components/studio/FeaturedWorkCarousel'
import RouteViewTransition from '@/components/studio/RouteViewTransition'
import SeasonalFrostFrame from '@/components/studio/SeasonalFrostFrame'
import StoryTeaserBand from '@/components/studio/StoryTeaserBand'
import SplitWords from '@/components/studio/SplitWords'
import StationVista from '@/components/studio/StationVista'
import StudioDayLoader from '@/components/studio/StudioDayLoader'
import StudioHero from '@/components/studio/StudioHero'
import { routing } from '@/i18n/routing'
import { Link } from '@/i18n/navigation'
import CairoClock from '@/components/CairoClock'
import CopyEmailButton from '@/components/contact/CopyEmailButton'
import FramesExperience from '@/components/studio/FramesExperience'
import HomeProcessRow from '@/components/studio/HomeProcessRow'
import { getPublicAboutProfileSafe } from '@/lib/content/about'
import { selectHomeExperience } from '@/lib/content/content-mappers'
import { getFeaturedProjectsSafe, getPublishedProjectsSafe } from '@/lib/content/projects'
import { getHomeServicesSafe, getPublishedProcessStepsSafe } from '@/lib/content/services'
import { getPublishedSkillGroupsSafe } from '@/lib/content/skills'
import { getPublishedTimelineSafe } from '@/lib/content/timeline'
import { formatLocaleCount } from '@/lib/locale-format'
import { getPublicSettingsSafe } from '@/lib/settings'
import { siteOrigin } from '@/lib/site-origin'
import { buildHomeJsonLd, jsonLdScript } from '@/lib/structured-data'
import type { StationId } from '@/lib/studio-day'

type HomePageProps = {
  params: Promise<{ locale: string }>
}

/**
 * Clean Editorial & Living Studio Home Page (`Adham /grill-me` redesign):
 * 1. StudioHero — "the studio wakes up": the full-bleed painted room, the opening shot
 * 2. 3D Perspective Fanned Featured Projects Carousel (`#featured-work`)
 * 3. Behind-the-Code Interactive Story Teaser (`#studio-story-teaser` -> `/about#studio-story`)
 * 4. Clean Open-Wall Services Strip (`#services`)
 * (No testimonials section: Adham decided on 2026-12-16 the site does not show one.)
 * 6. Bento Skill Groups (`#skills`)
 * 7. Compact Frosted Contact Spotlight (`#contact`) framed beside Bookcase + Door
 * 8. Open Wooden Floor Footer (`SiteFooter`)
 *
 * "A Day in the Studio" (specs/005-studio-immersion/studio-day.md §2): every
 * section after the hero is a station of the room (`data-station`) opened by
 * its painted vista. Mapping, in page order: featured work → monitor, skills →
 * shelf, services + process → board, experience + story teaser → frames (the
 * story teaser alone while no experience is published), contact → door.
 * Sections without content are left out of the route, so the camera goes
 * straight to the next station.
 */
export default async function HomePage({ params }: HomePageProps) {
  const { locale } = await params

  if (!hasLocale(routing.locales, locale)) {
    notFound()
  }

  setRequestLocale(locale)

  const s = await getPublicSettingsSafe(locale)

  if (!s) {
    const tUnavailable = await getTranslations('unavailable')
    return (
      <main id="main" className="px-6 py-16 sm:py-24">
        <div className="mx-auto max-w-[40rem] wrap-anywhere">
          <h1 className="font-[family-name:var(--font-display)] text-balance text-4xl font-medium sm:text-5xl">
            {tUnavailable('title')}
          </h1>
          <p className="mt-4 text-xl text-muted">{tUnavailable('body')}</p>
        </div>
      </main>
    )
  }

  const [
    profile,
    featuredProjects,
    allProjects,
    homeServices,
    processSteps,
    skillGroups,
    timeline,
  ] = await Promise.all([
    getPublicAboutProfileSafe(locale),
    getFeaturedProjectsSafe(locale),
    getPublishedProjectsSafe(locale),
    getHomeServicesSafe(locale),
    getPublishedProcessStepsSafe(locale),
    getPublishedSkillGroupsSafe(locale),
    getPublishedTimelineSafe(locale),
  ])
  // The frames station: the compact experience timeline when there is one,
  // otherwise the illustrated-story teaser alone.
  const homeExperience = selectHomeExperience(timeline.experience)

  const [t, tWork, tServices, tChannels] = await Promise.all([
    getTranslations('home'),
    getTranslations('work'),
    getTranslations('services'),
    getTranslations('contact.channels'),
  ])

  // The stations on this page, in page order (empty sections are skipped).
  // Page order follows the room left to right (monitor → shelf → board →
  // frames → door), so the camera only ever travels one way.
  const route: StationId[] = [
    ...(featuredProjects.length > 0 ? (['monitor'] as const) : []),
    ...(skillGroups.length > 0 ? (['shelf'] as const) : []),
    ...(homeServices.length > 0 ? (['board'] as const) : []),
    'frames',
    'door',
  ]
  const vista = (station: StationId) => (
    <StationVista station={station} index={route.indexOf(station)} route={route} />
  )

  const projectCategories: Record<string, string> = Object.fromEntries(
    Array.from(new Set(featuredProjects.map((p) => p.category))).map((cat) => [
      cat,
      tWork(`categories.${cat}`),
    ]),
  )

  const jsonLd = buildHomeJsonLd(s, siteOrigin(), locale)

  return (
    <>
      {jsonLd && (
        <script
          type="application/ld+json"
          // Server-built from public settings; `<` is escaped by jsonLdScript.
          dangerouslySetInnerHTML={{ __html: jsonLdScript(jsonLd) }}
        />
      )}
      <SiteHeader locale={locale} name={s.owner.name} ambientEffects={s.ambientEffects} />
      <RouteViewTransition>
        <main id="main">
          <StudioHero
            s={s}
            profile={profile}
            activeSeason={s.activeSeason}
            locale={locale}
            hasFeaturedProjects={featuredProjects.length > 0}
          />

          {/* The stations: the desktop stage lives behind them (StudioDayLoader).
              On the cinematic layout they start flush under the hero, so the
              hero's camera hands off straight into the stage. */}
          <div className="studio-home-flow px-4 pb-6 sm:px-6 sm:pb-8">
          <div data-studio-day className="studio-day">
            <StudioDayLoader route={route} />

            {/* 3D Perspective Fanned Featured Projects Slider */}
            {featuredProjects.length > 0 ? (
              <div className="station-group">
                {vista('monitor')}
                <section
                  id="featured-work"
                  aria-labelledby="featured-work-heading"
                  data-reveal
                  data-station="monitor"
                  className="mx-auto w-full max-w-[60rem]"
                >
                  <div className="flex flex-wrap items-end justify-between gap-4">
                    <div>
                      <h2
                        id="featured-work-heading"
                        className="font-[family-name:var(--font-display)] text-2xl font-semibold tracking-[-0.015em] text-ink sm:text-3xl"
                      >
                        <SplitWords text={t('featuredProjectsHeading')} />
                      </h2>
                      <p data-reveal-lead className="mt-1.5 text-sm text-muted sm:text-base">
                        {t('featuredProjectsSubtitle')}
                      </p>
                    </div>
                    <Link
                      href="/work"
                      data-reveal-lead
                      className="inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-accent underline-offset-4 hover:underline"
                    >
                      <span>
                        {t('viewAllWork', {
                          count: formatLocaleCount(allProjects.length, locale),
                        })}
                      </span>
                      <ArrowRight aria-hidden="true" className="size-4 rtl:rotate-180" />
                    </Link>
                  </div>

                  <div data-reveal-stage className="mt-6 sm:mt-8">
                    <FeaturedWorkCarousel
                      projects={featuredProjects}
                      exploreLabel={t('exploreProject')}
                      prevLabel={t('prevProject')}
                      nextLabel={t('nextProject')}
                      categories={projectCategories}
                      isRtl={locale === 'ar'}
                    />
                  </div>
                </section>
              </div>
            ) : null}

            {/* Clean Bento Skills Section */}
            {skillGroups.length > 0 ? (
              <div className="station-group">
                {vista('shelf')}
                <section
                  id="skills"
                  aria-labelledby="skills-heading"
                  data-reveal
                  data-station="shelf"
                  className="mx-auto w-full max-w-[60rem]"
                >
                  <h2
                    id="skills-heading"
                    className="font-[family-name:var(--font-display)] text-2xl font-semibold tracking-[-0.015em] text-ink sm:text-3xl"
                  >
                    <SplitWords text={t('skillsHeading')} />
                  </h2>
                  <div className="mt-6">
                    <SkillBadgeList groups={skillGroups} />
                  </div>
                </section>
              </div>
            ) : null}

            {/* Clean Open-Wall Services Strip */}
            {homeServices.length > 0 ? (
              <div className="station-group">
                {vista('board')}
                <section
                  id="services"
                  aria-labelledby="services-heading"
                  data-reveal
                  data-station="board"
                  className="mx-auto w-full max-w-[60rem]"
                >
                  <div className="flex flex-wrap items-end justify-between gap-4">
                    <h2
                      id="services-heading"
                      className="font-[family-name:var(--font-display)] text-2xl font-semibold tracking-[-0.015em] text-ink sm:text-3xl"
                    >
                      <SplitWords text={t('servicesHeading')} />
                    </h2>
                    <Link
                      href="/services"
                      data-reveal-lead
                      className="inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-accent underline-offset-4 hover:underline"
                    >
                      <span>{t('viewAllServices')}</span>
                      <ArrowRight aria-hidden="true" className="size-4 rtl:rotate-180" />
                    </Link>
                  </div>

                  <ul className="mt-6 grid list-none items-stretch gap-5 p-0 sm:grid-cols-2 lg:grid-cols-3">
                    {homeServices.map((service, index) => (
                      <li key={service.id} data-reveal-item className="h-full">
                        <ServiceCard
                          service={service}
                          locale={locale}
                          season={s.activeSeason}
                          ambientEffects={s.ambientEffects}
                          showPrice={s.showServicePrices}
                          index={index}
                        />
                      </li>
                    ))}
                  </ul>

                  {/* How we'll work: the dashboard's process steps (omitted when empty). */}
                  <HomeProcessRow
                    steps={processSteps}
                    heading={tServices('processHeading')}
                    locale={locale}
                  />
                </section>
              </div>
            ) : null}

            {/* The frames station: the experience timeline + a slim teaser for
                the illustrated story (`InkwellScrollComic` on /about); with no
                published experience, the full story teaser alone. */}
            <div className="station-group">
              {vista('frames')}
              {homeExperience.length > 0 ? (
                <FramesExperience
                  entries={homeExperience}
                  heading={t('experienceHeading')}
                  fullStoryLabel={t('experienceFullStory')}
                  story={{
                    kicker: t('storyKicker'),
                    heading: t('storyHeading'),
                    ctaLabel: t('storyCta'),
                  }}
                />
              ) : (
                <StoryTeaserBand
                  station="frames"
                  kicker={t('storyKicker')}
                  heading={t('storyHeading')}
                  body={t('storyBody')}
                  ctaLabel={t('storyCta')}
                />
              )}
            </div>

            {/* Compact Frosted Closing Contact Invitation Card beside Bookcase & Studio Door */}
            <div className="station-group">
              {vista('door')}
              <section
                id="contact"
                aria-labelledby="contact-heading"
                data-choreo
                data-station="door"
                className="mx-auto w-full max-w-[44rem]"
              >
                <div data-reveal-item>
                  <SeasonalFrostFrame
                    season={s.activeSeason}
                    ambientEffects={s.ambientEffects}
                    coverage={0.16}
                    blur={0}
                    seed={29}
                    sparkle={0.4}
                    snowCap
                    className="studio-card rounded-[1.25rem] px-6 py-6 sm:px-8 sm:py-7"
                  >
                    <div className="flex items-center gap-3">
                      <span
                        aria-hidden="true"
                        className="inline-flex size-10 shrink-0 items-center justify-center rounded-2xl border border-ink-line/20 bg-bg text-accent"
                      >
                        <Mail className="size-5" />
                      </span>
                      <h2
                        id="contact-heading"
                        className="font-[family-name:var(--font-display)] text-2xl font-semibold tracking-[-0.015em] text-ink"
                      >
                        <SplitWords text={t('contactHeading')} />
                      </h2>
                    </div>

                    <div className="mt-2.5 flex flex-wrap items-baseline gap-x-4 gap-y-1">
                      <p className="leading-relaxed text-muted">
                        {s.contact.responseTimePromise}
                      </p>
                      <CairoClock
                        locale={locale}
                        label={t('localTimeLabel')}
                        className="text-sm text-muted"
                      />
                    </div>

                    <div className="mt-5 flex flex-wrap items-center gap-3">
                      <Link
                        href="/contact"
                        className="inline-flex min-h-11 items-center gap-2 rounded-full bg-accent px-5 text-sm font-medium text-on-accent shadow-sm transition-transform duration-150 hover:-translate-y-0.5 hover:opacity-95"
                      >
                        <span>{t('contactFormLink')}</span>
                        <ArrowRight aria-hidden="true" className="size-4 rtl:rotate-180" />
                      </Link>
                      {s.contact.email ? (
                        // The address and its copy pill travel together: when the
                        // row runs out of room they drop to the next line as one
                        // unit instead of leaving the pill stranded (T043).
                        <span className="inline-flex flex-wrap items-center gap-3">
                          <a
                            href={`mailto:${s.contact.email}`}
                            className="inline-flex min-h-11 items-center rounded-full border border-ink-line/30 bg-surface px-4 text-sm font-medium text-ink transition-colors hover:border-accent hover:text-accent"
                          >
                            <bdi dir="ltr">{s.contact.email}</bdi>
                          </a>
                          <CopyEmailButton
                            email={s.contact.email}
                            label={tChannels('copyEmail')}
                            copiedLabel={tChannels('copied')}
                            variant="pill"
                          />
                        </span>
                      ) : null}
                    </div>
                  </SeasonalFrostFrame>
                </div>
              </section>
            </div>
          </div>
          </div>
        </main>
      </RouteViewTransition>
      <SiteFooter contact={s.contact} social={s.social} />
    </>
  )
}
