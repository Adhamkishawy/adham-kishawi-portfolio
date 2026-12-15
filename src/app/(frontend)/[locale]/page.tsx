import { hasLocale } from 'next-intl'
import { getTranslations, setRequestLocale } from 'next-intl/server'
import { notFound } from 'next/navigation'

import SiteFooter from '@/components/SiteFooter'
import SiteHeader from '@/components/SiteHeader'
import ProjectCard from '@/components/portfolio/ProjectCard'
import ServiceCard from '@/components/portfolio/ServiceCard'
import SkillBadgeList from '@/components/portfolio/SkillBadgeList'
import TestimonialStrip from '@/components/portfolio/TestimonialStrip'
import StudioHero from '@/components/studio/StudioHero'
import StudioPropFrame from '@/components/studio/StudioPropFrame'
import StudioIntro from '@/components/studio/StudioIntro'
import RouteViewTransition from '@/components/studio/RouteViewTransition'
import { routing } from '@/i18n/routing'
import { Link } from '@/i18n/navigation'
import { getPublicAboutProfileSafe } from '@/lib/content/about'
import { getFeaturedProjectsSafe } from '@/lib/content/projects'
import { getHomeServicesSafe } from '@/lib/content/services'
import { getPublishedSkillGroupsSafe } from '@/lib/content/skills'
import { getPublishedTestimonialsSafe } from '@/lib/content/testimonials'
import { getPublicSettingsSafe } from '@/lib/settings'

type HomePageProps = {
  params: Promise<{ locale: string }>
}

// T037 (US1, FR-002): the Home overview — positioning hero with availability
// badge and two primary CTAs, plain intent anchor links, up to 3 featured case
// studies, a grouped skills summary and a closing contact band. Every band
// renders from dashboard data through the *Safe readers and omits itself
// cleanly when it has no eligible published content (FR-021). Zero client JS.
export default async function HomePage({ params }: HomePageProps) {
  const { locale } = await params

  if (!hasLocale(routing.locales, locale)) {
    notFound()
  }

  setRequestLocale(locale)

  const s = await getPublicSettingsSafe(locale)

  // T045 (FR-022): data store unreachable on a cold miss. The page stays a real,
  // localized page (H1 + body from the message files — no D1, no placeholders, no
  // raw error) inside the normal layout shell. Nothing here is cached, so the next
  // request retries the database.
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

  const [profile, featuredProjects, homeServices, skillGroups, testimonials] = await Promise.all([
    getPublicAboutProfileSafe(locale),
    getFeaturedProjectsSafe(locale),
    getHomeServicesSafe(locale),
    getPublishedSkillGroupsSafe(locale),
    getPublishedTestimonialsSafe(locale),
  ])

  const t = await getTranslations('home')

  return (
    <>
      <SiteHeader locale={locale} name={s.owner.name} ambientEffects={s.ambientEffects} />
      <RouteViewTransition>
        <main id="main" className="flex flex-col gap-16 px-4 py-8 sm:gap-24 sm:px-6 sm:py-16">
        <StudioHero
          s={s}
          profile={profile}
          activeSeason={s.activeSeason}
          locale={locale}
          hasFeaturedProjects={featuredProjects.length > 0}
        />

        {/* ≤ 3 featured published case studies, each with its outcome line (FR-002).
            T023 (US2): framed as a plain `as="section"` wrapper — the section's
            canonical `featured-monitor` perch lives deeper, on the LEAD card. */}
        {featuredProjects.length > 0 ? (
          <StudioPropFrame
            as="section"
            id="featured-work"
            aria-labelledby="featured-work-heading"
            data-reveal
            className="mx-auto mt-2 w-full max-w-[60rem] sm:mt-4"
          >
            <h2
              id="featured-work-heading"
              className="font-[family-name:var(--font-display)] text-2xl font-semibold tracking-[-0.015em] sm:text-3xl"
            >
              {t('featuredProjectsHeading')}
            </h2>
            <ul className="mt-8 grid list-none items-stretch gap-6 p-0 sm:grid-cols-2 lg:grid-cols-[1.25fr_1fr_1fr]">
              {featuredProjects.map((project, index) => (
                <li key={project.slug} className="h-full">
                  {index === 0 ? (
                    <StudioPropFrame
                      as="div"
                      slot="prop-featured-monitor"
                      perchId="featured-monitor"
                      className="relative h-full"
                      ornamentClassName="pointer-events-none absolute -top-7 end-3 w-10 opacity-40"
                    >
                      <ProjectCard
                        project={project}
                        locale={locale}
                        season={s.activeSeason}
                        ambientEffects={s.ambientEffects}
                      />
                    </StudioPropFrame>
                  ) : (
                    <ProjectCard
                      project={project}
                      locale={locale}
                      season={s.activeSeason}
                      ambientEffects={s.ambientEffects}
                    />
                  )}
                </li>
              ))}
            </ul>
            <div className="mt-6">
              <Link
                href="/work"
                className="inline-flex min-h-11 items-center font-medium underline-offset-4 hover:underline"
              >
                {t('viewAllWork')}
              </Link>
            </div>
          </StudioPropFrame>
        ) : null}

        {/* US2 (T048, FR-011): the services summary strip — `featuredOnHome`
            offers (≤ 3) with a "view all" link. Omits itself cleanly when no
            published service is featured (FR-021). */}
        {homeServices.length > 0 ? (
          <section
            id="services"
            aria-labelledby="services-heading"
            data-reveal
            className="mx-auto w-full max-w-[60rem]"
          >
            <h2
              id="services-heading"
              className="font-[family-name:var(--font-display)] text-2xl font-medium"
            >
              {t('servicesHeading')}
            </h2>
            <ul className="mt-6 grid list-none items-stretch gap-5 p-0 sm:grid-cols-2 lg:grid-cols-3">
              {homeServices.map((service) => (
                <li key={service.id} className="h-full">
                  <ServiceCard service={service} locale={locale} />
                </li>
              ))}
            </ul>
            <div className="mt-6">
              <Link
                href="/services"
                className="inline-flex min-h-11 items-center font-medium underline-offset-4 hover:underline"
              >
                {t('viewAllServices')}
              </Link>
            </div>
          </section>
        ) : null}

        {/* US4 (T063, FR-021): the Testimonials strip — rendered only when ≥ 2
            real published testimonials exist (the reader gates at < 2, the
            component re-checks). */}

        {testimonials.length >= 2 ? (
          <TestimonialStrip testimonials={testimonials} locale={locale} />
        ) : null}

        {/* Grouped skills summary: every chip opens /work pre-filtered (FR-016).
            T023 (US2): framed with the skills-shelf prop (omitted when empty). */}
        {skillGroups.length > 0 ? (
          <StudioPropFrame
            as="section"
            slot="prop-skills-shelf"
            id="skills"
            aria-labelledby="skills-heading"
            data-reveal
            className="mx-auto w-full max-w-[60rem]"
          >
            <h2
              id="skills-heading"
              className="font-[family-name:var(--font-display)] text-2xl font-medium"
            >
              {t('skillsHeading')}
            </h2>
            <div className="mt-6">
              <SkillBadgeList groups={skillGroups} />
            </div>
          </StudioPropFrame>
        ) : null}

        {/* Closing contact invitation band (FR-002): keeps `#contact` focused
            without repeating all 7 footer social icons right above SiteFooter,
            while keeping mailto & /contact form CTA reachable (E2E verified). */}
        <StudioPropFrame
          as="section"
          slot="prop-contact-desk"
          id="contact"
          aria-labelledby="contact-heading"
          className="studio-card mx-auto w-full max-w-[44rem] p-6 sm:p-8"
        >
          <h2
            id="contact-heading"
            className="font-[family-name:var(--font-display)] text-2xl font-medium"
          >
            {t('contactHeading')}
          </h2>
          <p className="mt-2 leading-relaxed text-muted">{s.contact.responseTimePromise}</p>
          {/* FR-016: the band links to the dedicated contact page — no embedded form. */}
          <div className="mt-5 flex flex-wrap items-center gap-3">
            <Link
              href="/contact"
              className="inline-flex min-h-11 items-center rounded-md bg-accent px-5 text-sm font-medium text-on-accent underline-offset-4 hover:underline"
            >
              {t('contactFormLink')}
            </Link>
            {s.contact.email ? (
              <a
                href={`mailto:${s.contact.email}`}
                className="inline-flex min-h-11 items-center rounded-md border border-ink/25 px-4 text-sm font-medium text-ink underline-offset-4 hover:border-accent hover:underline"
              >
                <bdi dir="ltr">{s.contact.email}</bdi>
              </a>
            ) : null}
          </div>
        </StudioPropFrame>
      </main>
      </RouteViewTransition>
      {/* T022: the first-visit welcome veil — Home only, after the H1 paints. */}
      <StudioIntro welcome={t('intro.welcome')} skip={t('intro.skip')} />
      <SiteFooter contact={s.contact} social={s.social} />
    </>
  )
}
