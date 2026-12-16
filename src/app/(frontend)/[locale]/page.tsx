import { hasLocale } from 'next-intl'
import { getTranslations, setRequestLocale } from 'next-intl/server'
import { notFound } from 'next/navigation'
import { ArrowRight, Mail } from 'lucide-react'

import SiteFooter from '@/components/SiteFooter'
import SiteHeader from '@/components/SiteHeader'
import ServiceCard from '@/components/portfolio/ServiceCard'
import SkillBadgeList from '@/components/portfolio/SkillBadgeList'
import TestimonialStrip from '@/components/portfolio/TestimonialStrip'
import FeaturedWorkCarousel from '@/components/studio/FeaturedWorkCarousel'
import RouteViewTransition from '@/components/studio/RouteViewTransition'
import SeasonalFrostFrame from '@/components/studio/SeasonalFrostFrame'
import StoryTeaserBand from '@/components/studio/StoryTeaserBand'
import StudioHero from '@/components/studio/StudioHero'
import StudioIntro from '@/components/studio/StudioIntro'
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

/**
 * Clean Editorial & Living Studio Home Page (`Adham /grill-me` redesign):
 * 1. Architectural Split StudioHero (`Brusha` + Concept-C + `rough-notation`)
 * 2. 3D Perspective Fanned Featured Projects Carousel (`#featured-work`)
 * 3. Behind-the-Code Interactive Story Teaser (`#studio-story-teaser` -> `/about#studio-story`)
 * 4. Clean Open-Wall Services Strip (`#services`)
 * 5. Real Testimonials Strip (`#testimonials`, `>= 2` verified gate)
 * 6. Bento Skill Groups (`#skills`)
 * 7. Compact Frosted Contact Spotlight (`#contact`) framed beside Bookcase + Door
 * 8. Open Wooden Floor Footer (`SiteFooter`)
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

  const [profile, featuredProjects, homeServices, skillGroups, testimonials] = await Promise.all([
    getPublicAboutProfileSafe(locale),
    getFeaturedProjectsSafe(locale),
    getHomeServicesSafe(locale),
    getPublishedSkillGroupsSafe(locale),
    getPublishedTestimonialsSafe(locale),
  ])

  const [t, tWork] = await Promise.all([
    getTranslations('home'),
    getTranslations('work'),
  ])

  const projectCategories: Record<string, string> = Object.fromEntries(
    Array.from(new Set(featuredProjects.map((p) => p.category))).map((cat) => [
      cat,
      tWork(`categories.${cat}`),
    ]),
  )

  return (
    <>
      <SiteHeader locale={locale} name={s.owner.name} ambientEffects={s.ambientEffects} />
      <RouteViewTransition>
        <main id="main" className="flex flex-col gap-16 px-4 py-6 sm:gap-20 sm:px-6 sm:py-12">
          <StudioHero
            s={s}
            profile={profile}
            activeSeason={s.activeSeason}
            locale={locale}
            hasFeaturedProjects={featuredProjects.length > 0}
          />

          {/* 3D Perspective Fanned Featured Projects Slider */}
          {featuredProjects.length > 0 ? (
            <section
              id="featured-work"
              aria-labelledby="featured-work-heading"
              data-reveal
              className="mx-auto w-full max-w-[60rem]"
            >
              <div className="flex flex-wrap items-end justify-between gap-4">
                <div>
                  <h2
                    id="featured-work-heading"
                    className="font-[family-name:var(--font-display)] text-2xl font-semibold tracking-[-0.015em] text-ink sm:text-3xl"
                  >
                    {t('featuredProjectsHeading')}
                  </h2>
                  <p className="mt-1.5 text-sm text-muted sm:text-base">
                    {t('featuredProjectsSubtitle')}
                  </p>
                </div>
                <Link
                  href="/work"
                  className="inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-accent underline-offset-4 hover:underline"
                >
                  <span>{t('viewAllWork')}</span>
                  <ArrowRight aria-hidden="true" className="size-4 rtl:rotate-180" />
                </Link>
              </div>

              <div className="mt-6 sm:mt-8">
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
          ) : null}

          {/* Behind the Code — Interactive Story Teaser (`InkwellScrollComic` on /about) */}
          <StoryTeaserBand
            kicker={t('storyKicker')}
            heading={t('storyHeading')}
            body={t('storyBody')}
            ctaLabel={t('storyCta')}
          />

          {/* Clean Open-Wall Services Strip */}
          {homeServices.length > 0 ? (
            <section
              id="services"
              aria-labelledby="services-heading"
              data-reveal
              className="mx-auto w-full max-w-[60rem]"
            >
              <div className="flex flex-wrap items-end justify-between gap-4">
                <h2
                  id="services-heading"
                  className="font-[family-name:var(--font-display)] text-2xl font-semibold tracking-[-0.015em] text-ink sm:text-3xl"
                >
                  {t('servicesHeading')}
                </h2>
                <Link
                  href="/services"
                  className="inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-accent underline-offset-4 hover:underline"
                >
                  <span>{t('viewAllServices')}</span>
                  <ArrowRight aria-hidden="true" className="size-4 rtl:rotate-180" />
                </Link>
              </div>

              <ul className="mt-6 grid list-none items-stretch gap-5 p-0 sm:grid-cols-2 lg:grid-cols-3">
                {homeServices.map((service) => (
                  <li key={service.id} className="h-full">
                    <ServiceCard
                      service={service}
                      locale={locale}
                      season={s.activeSeason}
                      ambientEffects={s.ambientEffects}
                    />
                  </li>
                ))}
              </ul>
            </section>
          ) : null}

          {/* Real Testimonials Strip (>= 2 gate) */}
          {testimonials.length >= 2 ? (
            <TestimonialStrip testimonials={testimonials} locale={locale} />
          ) : null}

          {/* Clean Bento Skills Section */}
          {skillGroups.length > 0 ? (
            <section
              id="skills"
              aria-labelledby="skills-heading"
              data-reveal
              className="mx-auto w-full max-w-[60rem]"
            >
              <h2
                id="skills-heading"
                className="font-[family-name:var(--font-display)] text-2xl font-semibold tracking-[-0.015em] text-ink sm:text-3xl"
              >
                {t('skillsHeading')}
              </h2>
              <div className="mt-6">
                <SkillBadgeList groups={skillGroups} />
              </div>
            </section>
          ) : null}

          {/* Compact Frosted Closing Contact Invitation Card beside Bookcase & Studio Door */}
          <section
            id="contact"
            aria-labelledby="contact-heading"
            className="mx-auto w-full max-w-[44rem]"
          >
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
                  {t('contactHeading')}
                </h2>
              </div>

              <p className="mt-2.5 leading-relaxed text-muted">{s.contact.responseTimePromise}</p>

              <div className="mt-5 flex flex-wrap items-center gap-3">
                <Link
                  href="/contact"
                  className="inline-flex min-h-11 items-center gap-2 rounded-full bg-accent px-5 text-sm font-medium text-on-accent shadow-sm transition-transform duration-150 hover:-translate-y-0.5 hover:opacity-95"
                >
                  <span>{t('contactFormLink')}</span>
                  <ArrowRight aria-hidden="true" className="size-4 rtl:rotate-180" />
                </Link>
                {s.contact.email ? (
                  <a
                    href={`mailto:${s.contact.email}`}
                    className="inline-flex min-h-11 items-center rounded-full border border-ink-line/30 bg-surface px-4 text-sm font-medium text-ink transition-colors hover:border-accent hover:text-accent"
                  >
                    <bdi dir="ltr">{s.contact.email}</bdi>
                  </a>
                ) : null}
              </div>
            </SeasonalFrostFrame>
          </section>
        </main>
      </RouteViewTransition>
      <StudioIntro welcome={t('intro.welcome')} skip={t('intro.skip')} />
      <SiteFooter contact={s.contact} social={s.social} />
    </>
  )
}
