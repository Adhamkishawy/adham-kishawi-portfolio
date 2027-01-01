import { hasLocale } from 'next-intl'
import { getTranslations, setRequestLocale } from 'next-intl/server'
import { notFound } from 'next/navigation'
import { Activity } from 'react'

import SiteFooter from '@/components/SiteFooter'
import SiteHeader from '@/components/SiteHeader'
import RouteViewTransition from '@/components/studio/RouteViewTransition'
import StoryTeaserBand from '@/components/studio/StoryTeaserBand'
import InkWords from '@/components/studio/InkWords'
import StationVista from '@/components/studio/StationVista'
import StudioDayLoader from '@/components/studio/StudioDayLoader'
import StudioHero from '@/components/studio/StudioHero'
import StudioScene from '@/components/studio/StudioScene'
import WallTitle from '@/components/studio/WallTitle'
import { routing } from '@/i18n/routing'
import { Link } from '@/i18n/navigation'
import CairoClock from '@/components/CairoClock'
import CopyEmailButton from '@/components/contact/CopyEmailButton'
import type { BookcaseTexts } from '@/components/studio/bookcase-texts'
import ExperienceFrames from '@/components/studio/ExperienceFrames'
import HomeBookcase from '@/components/studio/HomeBookcase'
import ProjectMonitor, { type MonitorTexts } from '@/components/studio/ProjectMonitor'
import ServiceBoard, { type BoardTexts } from '@/components/studio/ServiceBoard'
import { bookVolumes, shelfProjects, skillShelves } from '@/lib/bookcase'
import { getPublicAboutProfileSafe } from '@/lib/content/about'
import { getPublishedBooksSafe } from '@/lib/content/books'
import { selectHomeExperience, visibleStartingPrice } from '@/lib/content/content-mappers'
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
 * Home — "A Day in the Studio" (specs/005-studio-immersion/studio-day.md §2).
 *
 * One scene, carried from the street to the last line (specs/010): through
 * the snowy window into the studio, then the copy sits on calm paper on the
 * inline-start side while the room and Adham stand on the other. Every
 * section after the welcome is a station of the room
 * (`data-station`), opened by its painted vista. In page order: featured work
 * → monitor (his screen shows the project being read), his bookcase (skills and books) → shelf,
 * services + process → board, experience + story → frames (the story teaser
 * alone while no experience is published), contact → door. The footer's links
 * stand on the painted floor.
 *
 * Sections without content are left out of the route, so the camera goes
 * straight to the next station. No testimonials section (Adham, 2026-12-16).
 *
 * Every station stands in its own `<Activity>`: always visible, but React starts
 * them one by one, so the page can answer in between (specs/010 T019).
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
          <h1 className="font-[family-name:var(--font-display)] text-balance text-4xl font-normal leading-snug sm:text-5xl">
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
    books,
  ] = await Promise.all([
    getPublicAboutProfileSafe(locale),
    getFeaturedProjectsSafe(locale),
    getPublishedProjectsSafe(locale),
    getHomeServicesSafe(locale),
    getPublishedProcessStepsSafe(locale),
    getPublishedSkillGroupsSafe(locale),
    getPublishedTimelineSafe(locale),
    getPublishedBooksSafe(locale),
  ])
  // The frames station: the compact experience timeline when there is one,
  // otherwise the illustrated-story teaser alone.
  const homeExperience = selectHomeExperience(timeline.experience)

  const [t, tWork, tChannels] = await Promise.all([
    getTranslations('home'),
    getTranslations('work'),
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
          {/* One painted room behind the whole page, street to door (StudioScene). */}
          <div data-studio-film className="studio-film">
          <StudioScene />
          <StudioHero
            s={s}
            profile={profile}
            locale={locale}
            hasFeaturedProjects={featuredProjects.length > 0}
          />

          {/* The stations: the scene's camera travels behind them (StudioDayLoader). */}
          <div className="studio-home-flow px-4 sm:px-6">
          <div data-studio-day className="studio-day">
            <StudioDayLoader route={route} />

            {featuredProjects.length > 0 ? (
              <Activity>
                <div className="station-group">
                  {vista('monitor')}
                  <WallTitle station="monitor" title={t('featuredProjectsHeading')} line={t('wall.projects')} />
                  <section
                    id="featured-work"
                    aria-labelledby="featured-work-heading"
                    data-station="monitor"
                    data-room-object="screen"
                    className="station-section room-object"
                  >
                    <h2 id="featured-work-heading" className="station-heading">
                      <InkWords text={t('featuredProjectsHeading')} />
                    </h2>
                    <ProjectMonitor
                      isRtl={locale === 'ar'}
                      texts={t.raw('monitor') as MonitorTexts}
                      all={{
                        href: '/work',
                        label: t('viewAllWork', { count: formatLocaleCount(allProjects.length, locale) }),
                      }}
                      projects={featuredProjects.map((project) => ({
                        slug: project.slug,
                        title: project.title,
                        line: project.outcomeHeadline || project.summary,
                        category: projectCategories[project.category] ?? project.category,
                        year: project.year,
                        metric: project.primaryMetric,
                        tools: project.skills.slice(0, 4).map((skill) => skill.name),
                        cover: project.coverImage,
                      }))}
                    />
                  </section>
                </div>
              </Activity>
            ) : null}

            {skillGroups.length > 0 ? (
              <Activity>
                <div className="station-group">
                  {vista('shelf')}
                  <WallTitle station="shelf" title={t('skillsHeading')} line={t('bookcase.lead')} />
                  <section
                    id="skills"
                    aria-labelledby="skills-heading"
                    data-station="shelf"
                    data-room-object="shelves"
                    className="station-section room-object"
                  >
                    <h2 id="skills-heading" className="station-heading">
                      <InkWords text={t('skillsHeading')} />
                    </h2>
                    <p className="room-object-lead">{t('bookcase.lead')}</p>
                    <div data-room-anchor="" className="shelf-place">
                      <HomeBookcase
                        shelves={skillShelves(skillGroups, allProjects)}
                        books={bookVolumes(books)}
                        projects={shelfProjects(allProjects)}
                        locale={locale}
                        texts={t.raw('bookcase') as BookcaseTexts}
                      />
                    </div>
                  </section>
                </div>
              </Activity>
            ) : null}

            {homeServices.length > 0 ? (
              <Activity>
                <div className="station-group">
                  {vista('board')}
                  <WallTitle station="board" title={t('servicesHeading')} line={t('wall.services')} />
                  <section
                    id="services"
                    aria-labelledby="services-heading"
                    data-station="board"
                    data-room-object="board"
                    className="station-section room-object"
                  >
                    <h2 id="services-heading" className="station-heading">
                      <InkWords text={t('servicesHeading')} />
                    </h2>
                    <ServiceBoard
                      offers={homeServices.map((service) => ({
                        id: service.id,
                        title: service.title,
                        summary: service.summary,
                        idealFor: service.idealFor,
                        deliverables: service.deliverables,
                        time: service.timelineEstimate,
                        price: visibleStartingPrice(service, s.showServicePrices),
                      }))}
                      steps={processSteps}
                      startLabel={t('startProject')}
                      allLabel={t('viewAllServices')}
                      texts={t.raw('board') as BoardTexts}
                    />
                  </section>
                </div>
              </Activity>
            ) : null}

            <Activity>
              <div className="station-group">
                {vista('frames')}
                {homeExperience.length > 0 ? (
                  <WallTitle station="frames" title={t('experienceHeading')} line={t('wall.experience')} />
                ) : null}
                {homeExperience.length > 0 ? (
                  <ExperienceFrames
                    entries={homeExperience}
                    heading={t('experienceHeading')}
                    fullStoryLabel={t('experienceFullStory')}
                    worksLabel={t('experienceWorks')}
                    story={{ ctaLabel: t('storyCta') }}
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
            </Activity>

            {/* The closing shot: evening, the lamp on, Adham by the door. */}
            <Activity>
              <div className="station-group">
                {vista('door')}
                <section
                  id="contact"
                  aria-labelledby="contact-heading"
                  data-reveal
                  data-station="door"
                  className="station-section station-finale letter"
                >
                  <h2 id="contact-heading" className="finale-heading">
                    <InkWords text={t('contactHeading')} />
                  </h2>
                  <p
                    data-reveal-lead
                    className="mt-1 max-w-[40ch] text-pretty text-lg leading-relaxed text-muted sm:text-xl lg:mt-5"
                  >
                    {s.contact.responseTimePromise}
                  </p>

                  {s.contact.email ? (
                    // The address and its copy pill travel together (T043).
                    <p data-reveal-item className="mt-2 flex flex-wrap items-center gap-x-1 gap-y-2 lg:mt-7">
                      <a href={`mailto:${s.contact.email}`} className="finale-email">
                        <bdi dir="ltr">{s.contact.email}</bdi>
                      </a>
                      <CopyEmailButton
                        email={s.contact.email}
                        label={tChannels('copyEmail')}
                        copiedLabel={tChannels('copied')}
                        variant="icon"
                      />
                    </p>
                  ) : null}

                  <div data-reveal-item className="mt-3 flex flex-wrap items-center gap-3 lg:mt-7">
                    <Link
                      href="/contact"
                      className="inline-flex min-h-12 items-center rounded-full bg-accent px-5 text-base sm:px-6 font-medium text-on-accent transition-transform duration-150 hover:-translate-y-0.5 active:scale-[0.98]"
                    >
                      {t('contactFormLink')}
                    </Link>
                    {s.contact.whatsappUrl ? (
                      <a
                        href={s.contact.whatsappUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex min-h-12 items-center rounded-full border-[1.5px] border-ink-line/35 bg-surface px-5 text-base sm:px-6 font-medium text-ink transition-colors duration-150 hover:border-accent hover:text-accent"
                      >
                        {tChannels('whatsapp')}
                      </a>
                    ) : null}
                  </div>

                  <CairoClock
                    locale={locale}
                    label={t('localTimeLabel')}
                    className="mt-3 text-base text-ink lg:mt-7"
                  />
                </section>
              </div>
            </Activity>
          </div>
          </div>
          </div>
        </main>
      </RouteViewTransition>
      {/* The letter above already gives the address and WhatsApp. */}
      <SiteFooter contact={s.contact} social={s.social} exclude={['email', 'whatsapp']} />
    </>
  )
}
