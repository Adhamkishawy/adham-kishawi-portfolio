import type { Metadata } from 'next'
import { hasLocale } from 'next-intl'
import { getTranslations, setRequestLocale } from 'next-intl/server'
import { notFound } from 'next/navigation'

import SiteFooter from '@/components/SiteFooter'
import SiteHeader from '@/components/SiteHeader'
import EmptyCollectionNotice from '@/components/portfolio/EmptyCollectionNotice'
import ProjectCard from '@/components/portfolio/ProjectCard'
import WorkFilterBar from '@/components/portfolio/WorkFilterBar'
import StudioPropFrame from '@/components/studio/StudioPropFrame'
import RouteViewTransition from '@/components/studio/RouteViewTransition'
import { routing } from '@/i18n/routing'
import { Link } from '@/i18n/navigation'
import { getPublishedProjectsSafe } from '@/lib/content/projects'
import { filterProjects } from '@/lib/content/projects-mapper'
import { getPublishedSkillsSafe } from '@/lib/content/skills'
import { buildPageMetadata } from '@/lib/metadata'
import { getPublicSettingsSafe } from '@/lib/settings'
import { buildWorkHref, parseWorkFilters } from '@/lib/work-filters'

type WorkPageProps = {
  params: Promise<{ locale: string }>
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>
}

// FR-003 / FR-005: filtered `/work` renders synchronously from `searchParams`
// and `unstable_cache`-backed readers so filtering and language switching work
// with JS disabled.

export async function generateMetadata({ params }: WorkPageProps): Promise<Metadata> {
  const { locale } = await params
  if (!hasLocale(routing.locales, locale)) return {}

  const t = await getTranslations({ locale, namespace: 'work' })
  return buildPageMetadata({
    locale,
    path: '/work',
    title: t('title'),
    description: t('description'),
  })
}

export default async function WorkPage({ params, searchParams }: WorkPageProps) {
  const { locale } = await params

  if (!hasLocale(routing.locales, locale)) {
    notFound()
  }

  setRequestLocale(locale)

  const s = await getPublicSettingsSafe(locale)

  // T045 (FR-022): data store unreachable on a cold miss — the localized
  // fallback page, never a raw error. Nothing here is cached.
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

  const filters = parseWorkFilters(await searchParams)
  const [t, allProjects, skills] = await Promise.all([
    getTranslations({ locale, namespace: 'work' }),
    getPublishedProjectsSafe(locale),
    getPublishedSkillsSafe(locale),
  ])
  const projects = filterProjects(allProjects, filters)

  return (
    <>
      {/* The active query rides along in `path`, so switching language preserves
          the filters even with JS disabled (SC-004, FR-003). */}
      <SiteHeader
        locale={locale}
        name={s.owner.name}
        path={buildWorkHref(filters)}
        ambientEffects={s.ambientEffects}
      />
      <RouteViewTransition>
        <main id="main" className="px-6 py-12 sm:py-16">
        <div className="mx-auto flex w-full max-w-[60rem] flex-col gap-8 wrap-anywhere">
          <h1 className="font-[family-name:var(--font-display)] text-3xl font-medium sm:text-4xl">
            {t('title')}
          </h1>

          {allProjects.length === 0 ? (
            /* Zero published projects at all (US4, T063 / FR-021): the honest
               bilingual notice with the GitHub + contact links. */
            <EmptyCollectionNotice
              locale={locale}
              collection="work"
              github={s.social.github}
              email={s.contact.email}
            />
          ) : (
            <>
              <WorkFilterBar filters={filters} skills={skills} locale={locale} />

              {projects.length === 0 ? (
                /* FR-006: a filter combination with zero matches gets a clear
                   bilingual empty state and ONE reset action. */
                <section
                  aria-labelledby="empty-filter-heading"
                  className="rounded-lg border border-muted/30 bg-surface p-6"
                >
                  <h2 id="empty-filter-heading" className="font-medium">
                    {t('emptyFilterTitle')}
                  </h2>
                  <p className="mt-2 text-muted">{t('emptyFilterBody')}</p>
                  <Link
                    href="/work"
                    className="mt-4 inline-flex min-h-11 items-center font-medium underline-offset-4 hover:underline"
                  >
                    {t('clearFilters')}
                  </Link>
                </section>
              ) : (
                <ul className="mt-12 grid list-none items-stretch gap-5 p-0 sm:grid-cols-2 lg:grid-cols-3">
                  {projects.map((project, index) => (
                    <li key={project.slug} className="h-full">
                      {/* T024 (US2): the lead spotlight card carries the
                          featured-monitor perch; the rest stay plain. */}
                      {index === 0 ? (
                        <StudioPropFrame
                          as="div"
                          slot="prop-featured-monitor"
                          perchId="featured-monitor"
                          className="relative h-full"
                          ornamentClassName="pointer-events-none absolute -top-11 start-3 w-16"
                        >
                          <ProjectCard
                            project={project}
                            locale={locale}
                            season={s.activeSeason}
                            ambientEffects={s.ambientEffects}
                            headingLevel={2}
                          />
                        </StudioPropFrame>
                      ) : (
                        <ProjectCard
                          project={project}
                          locale={locale}
                          season={s.activeSeason}
                          ambientEffects={s.ambientEffects}
                          headingLevel={2}
                        />
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </>
          )}
        </div>
      </main>
      </RouteViewTransition>
      <SiteFooter contact={s.contact} social={s.social} />
    </>
  )
}
