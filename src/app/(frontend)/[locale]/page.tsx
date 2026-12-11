import { hasLocale } from 'next-intl'
import { getTranslations, setRequestLocale } from 'next-intl/server'
import { notFound } from 'next/navigation'

import ContactLinks from '@/components/ContactLinks'
import SiteFooter from '@/components/SiteFooter'
import SiteHeader from '@/components/SiteHeader'
import AvailabilityBadge from '@/components/portfolio/AvailabilityBadge'
import ProjectCard from '@/components/portfolio/ProjectCard'
import ServiceCard from '@/components/portfolio/ServiceCard'
import SkillBadgeList from '@/components/portfolio/SkillBadgeList'
import TestimonialStrip from '@/components/portfolio/TestimonialStrip'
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

  const ctaPrimary =
    'inline-flex min-h-11 items-center justify-center rounded-md bg-accent px-5 font-medium text-on-accent underline-offset-4 hover:underline'
  const ctaSecondary =
    'inline-flex min-h-11 items-center justify-center rounded-md border border-accent px-5 font-medium text-accent underline-offset-4 hover:underline'
  const intentChip =
    'inline-flex min-h-11 items-center rounded-full border border-muted/50 bg-surface px-4 text-sm text-ink underline-offset-4 hover:underline'

  // Without featured work the hiring CTA points at the Work index instead of a
  // dead anchor (every optional band omits itself cleanly, FR-021).
  const hiringCtaLabel = profile?.primaryCtaHiring || t('intentHiring')

  return (
    <>
      <SiteHeader locale={locale} name={s.owner.name} />
      <main id="main" className="flex flex-col gap-16 px-6 py-16 sm:py-24">
        {/* Hero: the H1 is the LCP element — plain text, no image, no animation.
            `wrap-anywhere` keeps a long headline or URL wrapping at 320 px. */}
        <section className="mx-auto w-full max-w-[40rem] wrap-anywhere">
          <h1 className="font-[family-name:var(--font-display)] text-balance text-4xl font-medium sm:text-5xl">
            {profile?.heroHeadline || s.owner.name}
          </h1>
          <p className="mt-4 text-xl text-muted">{s.owner.role}</p>
          <p className="mt-6 text-lg leading-relaxed">{s.owner.intro}</p>
          <div className="mt-6">
            <AvailabilityBadge availability={s.availability} locale={locale} />
          </div>

          {/* FR-002: two primary CTAs — hiring teams and freelance clients. */}
          <p className="mt-8 flex flex-wrap gap-3">
            {featuredProjects.length > 0 ? (
              <a href="#featured-work" className={ctaPrimary}>
                {hiringCtaLabel}
              </a>
            ) : (
              <Link href="/work" className={ctaPrimary}>
                {hiringCtaLabel}
              </Link>
            )}
            <a href="#contact" className={ctaSecondary}>
              {profile?.primaryCtaClient || t('intentClient')}
            </a>
          </p>

          {/* Plain intent navigation: no scripts, just anchors. */}
          <nav aria-label={t('intentHeading')} className="mt-10">
            <h2 className="text-sm font-semibold tracking-wide text-muted">
              {t('intentHeading')}
            </h2>
            <ul className="mt-3 flex list-none flex-wrap gap-2 p-0">
              <li>
                {featuredProjects.length > 0 ? (
                  <a href="#featured-work" className={intentChip}>
                    {t('intentHiring')}
                  </a>
                ) : (
                  <Link href="/work" className={intentChip}>
                    {t('intentHiring')}
                  </Link>
                )}
              </li>
              <li>
                <a href="#contact" className={intentChip}>
                  {t('intentClient')}
                </a>
              </li>
              <li>
                <Link href="/about" className={intentChip}>
                  {t('intentBrowsing')}
                </Link>
              </li>
            </ul>
          </nav>
        </section>

        {/* ≤ 3 featured published case studies, each with its outcome line (FR-002). */}
        {featuredProjects.length > 0 ? (
          <section
            id="featured-work"
            aria-labelledby="featured-work-heading"
            className="mx-auto w-full max-w-[60rem]"
          >
            <h2
              id="featured-work-heading"
              className="font-[family-name:var(--font-display)] text-2xl font-medium"
            >
              {t('featuredProjectsHeading')}
            </h2>
            <ul className="mt-6 grid list-none gap-5 p-0 sm:grid-cols-2 lg:grid-cols-3">
              {featuredProjects.map((project) => (
                <li key={project.slug}>
                  <ProjectCard project={project} locale={locale} />
                </li>
              ))}
            </ul>
            <Link
              href="/work"
              className="mt-6 inline-flex min-h-11 items-center font-medium underline-offset-4 hover:underline"
            >
              {t('viewAllWork')}
            </Link>
          </section>
        ) : null}

        {/* US2 (T048, FR-011): the services summary strip — `featuredOnHome`
            offers (≤ 3) with a "view all" link. Omits itself cleanly when no
            published service is featured (FR-021). */}
        {homeServices.length > 0 ? (
          <section
            id="services"
            aria-labelledby="services-heading"
            className="mx-auto w-full max-w-[60rem]"
          >
            <h2
              id="services-heading"
              className="font-[family-name:var(--font-display)] text-2xl font-medium"
            >
              {t('servicesHeading')}
            </h2>
            <ul className="mt-6 grid list-none gap-5 p-0 sm:grid-cols-2 lg:grid-cols-3">
              {homeServices.map((service) => (
                <li key={service.id}>
                  <ServiceCard service={service} locale={locale} />
                </li>
              ))}
            </ul>
            <Link
              href="/services"
              className="mt-6 inline-flex min-h-11 items-center font-medium underline-offset-4 hover:underline"
            >
              {t('viewAllServices')}
            </Link>
          </section>
        ) : null}

        {/* US4 (T063, FR-021): the Testimonials strip — rendered only when ≥ 2
            real published testimonials exist (the reader gates at < 2, the
            component re-checks). */}

        {testimonials.length >= 2 ? (
          <TestimonialStrip testimonials={testimonials} locale={locale} />
        ) : null}

        {/* Grouped skills summary: every chip opens /work pre-filtered (FR-016). */}
        {skillGroups.length > 0 ? (
          <section
            id="skills"
            aria-labelledby="skills-heading"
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
          </section>
        ) : null}

        {/* Closing contact band (FR-002). */}
        <section
          id="contact"
          aria-labelledby="contact-heading"
          className="mx-auto w-full max-w-[40rem] rounded-lg border border-muted/30 bg-surface p-6"
        >
          <h2
            id="contact-heading"
            className="font-[family-name:var(--font-display)] text-2xl font-medium"
          >
            {t('contactHeading')}
          </h2>
          <div className="mt-4">
            <ContactLinks contact={s.contact} social={s.social} />
          </div>
        </section>
      </main>
      <SiteFooter contact={s.contact} social={s.social} />
    </>
  )
}
