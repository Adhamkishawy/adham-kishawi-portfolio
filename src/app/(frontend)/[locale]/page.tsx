import { hasLocale } from 'next-intl'
import { getTranslations, setRequestLocale } from 'next-intl/server'
import { notFound } from 'next/navigation'

import SiteFooter from '@/components/SiteFooter'
import SiteHeader from '@/components/SiteHeader'
import FeaturedWork from '@/components/studio/FeaturedWork'
import RouteViewTransition from '@/components/studio/RouteViewTransition'
import StoryTeaserBand from '@/components/studio/StoryTeaserBand'
import SplitWords from '@/components/studio/SplitWords'
import StationVista from '@/components/studio/StationVista'
import StudioDayLoader from '@/components/studio/StudioDayLoader'
import StudioHero from '@/components/studio/StudioHero'
import StudioScene from '@/components/studio/StudioScene'
import { routing } from '@/i18n/routing'
import { Link } from '@/i18n/navigation'
import CairoClock from '@/components/CairoClock'
import CopyEmailButton from '@/components/contact/CopyEmailButton'
import type { BookcaseTexts } from '@/components/studio/bookcase-texts'
import FramesExperience from '@/components/studio/FramesExperience'
import HomeBookcase from '@/components/studio/HomeBookcase'
import HomeProcessRow from '@/components/studio/HomeProcessRow'
import HomeServices from '@/components/studio/HomeServices'
import { bookVolumes, shelfProjects, skillShelves } from '@/lib/bookcase'
import { getPublicAboutProfileSafe } from '@/lib/content/about'
import { getPublishedBooksSafe } from '@/lib/content/books'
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
              <div className="station-group">
                {vista('monitor')}
                <section
                  id="featured-work"
                  aria-labelledby="featured-work-heading"
                  data-reveal
                  data-station="monitor"
                  className="station-section"
                >
                  <h2 id="featured-work-heading" className="station-heading">
                    <SplitWords text={t('featuredProjectsHeading')} />
                  </h2>
                  <div className="mt-8 sm:mt-10">
                    <FeaturedWork
                      projects={featuredProjects}
                      exploreLabel={t('exploreProject')}
                      categories={projectCategories}
                    />
                  </div>
                  <p data-reveal-lead className="mt-12 sm:mt-14">
                    <Link href="/work" className="station-link text-lg">
                      {t('viewAllWork', {
                        count: formatLocaleCount(allProjects.length, locale),
                      })}
                    </Link>
                  </p>
                </section>
              </div>
            ) : null}

            {skillGroups.length > 0 ? (
              <div className="station-group">
                {vista('shelf')}
                <section
                  id="skills"
                  aria-labelledby="skills-heading"
                  data-reveal
                  data-station="shelf"
                  className="station-section"
                >
                  <h2 id="skills-heading" className="station-heading">
                    <SplitWords text={t('skillsHeading')} />
                  </h2>
                  <p data-reveal-lead className="mt-4 max-w-[46ch] text-pretty text-lg leading-relaxed text-muted">
                    {t('bookcase.lead')}
                  </p>
                  <div data-reveal-item className="mt-7">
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
            ) : null}

            {homeServices.length > 0 ? (
              <div className="station-group">
                {vista('board')}
                <section
                  id="services"
                  aria-labelledby="services-heading"
                  data-reveal
                  data-station="board"
                  className="station-section"
                >
                  <h2 id="services-heading" className="station-heading">
                    <SplitWords text={t('servicesHeading')} />
                  </h2>
                  <div className="mt-8 sm:mt-10">
                    <HomeServices
                      services={homeServices}
                      locale={locale}
                      showPrice={s.showServicePrices}
                    />
                  </div>
                  <p data-reveal-lead className="mt-5">
                    <Link href="/services" className="station-link">
                      {t('viewAllServices')}
                    </Link>
                  </p>

                  {/* How we'll work: the dashboard's process steps (omitted when empty). */}
                  <HomeProcessRow
                    steps={processSteps}
                    heading={tServices('processHeading')}
                    locale={locale}
                  />
                </section>
              </div>
            ) : null}

            <div className="station-group">
              {vista('frames')}
              {homeExperience.length > 0 ? (
                <FramesExperience
                  entries={homeExperience}
                  heading={t('experienceHeading')}
                  fullStoryLabel={t('experienceFullStory')}
                  story={{ heading: t('storyHeading'), ctaLabel: t('storyCta') }}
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

            {/* The closing shot: evening, the lamp on, Adham by the door. */}
            <div className="station-group">
              {vista('door')}
              <section
                id="contact"
                aria-labelledby="contact-heading"
                data-reveal
                data-station="door"
                className="station-section station-finale"
              >
                <h2 id="contact-heading" className="finale-heading">
                  <SplitWords text={t('contactHeading')} />
                </h2>
                <p
                  data-reveal-lead
                  className="mt-5 max-w-[40ch] text-pretty text-lg leading-relaxed text-muted sm:text-xl"
                >
                  {s.contact.responseTimePromise}
                </p>

                {s.contact.email ? (
                  // The address and its copy pill travel together (T043).
                  <p data-reveal-item className="mt-7 flex flex-wrap items-center gap-x-4 gap-y-2">
                    <a href={`mailto:${s.contact.email}`} className="finale-email">
                      <bdi dir="ltr">{s.contact.email}</bdi>
                    </a>
                    <CopyEmailButton
                      email={s.contact.email}
                      label={tChannels('copyEmail')}
                      copiedLabel={tChannels('copied')}
                      variant="pill"
                    />
                  </p>
                ) : null}

                <div data-reveal-item className="mt-7 flex flex-wrap items-center gap-3">
                  <Link
                    href="/contact"
                    className="inline-flex min-h-12 items-center rounded-full bg-accent px-6 text-base font-medium text-on-accent transition-transform duration-150 hover:-translate-y-0.5 active:scale-[0.98]"
                  >
                    {t('contactFormLink')}
                  </Link>
                  {s.contact.whatsappUrl ? (
                    <a
                      href={s.contact.whatsappUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex min-h-12 items-center rounded-full border-[1.5px] border-ink-line/35 bg-surface px-6 text-base font-medium text-ink transition-colors duration-150 hover:border-accent hover:text-accent"
                    >
                      {tChannels('whatsapp')}
                    </a>
                  ) : null}
                </div>

                <CairoClock
                  locale={locale}
                  label={t('localTimeLabel')}
                  className="mt-7 text-sm text-muted"
                />
              </section>
            </div>
          </div>
          </div>
          </div>
        </main>
      </RouteViewTransition>
      <SiteFooter contact={s.contact} social={s.social} />
    </>
  )
}
