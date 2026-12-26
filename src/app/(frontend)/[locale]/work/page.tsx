import type { Metadata } from 'next'
import { hasLocale } from 'next-intl'
import { getTranslations, setRequestLocale } from 'next-intl/server'
import { notFound } from 'next/navigation'

import SiteFooter from '@/components/SiteFooter'
import SiteHeader from '@/components/SiteHeader'
import EmptyCollectionNotice from '@/components/portfolio/EmptyCollectionNotice'
import ProjectCard from '@/components/portfolio/ProjectCard'
import WorkFilterBar from '@/components/portfolio/WorkFilterBar'
import WorkOrbit from '@/components/portfolio/WorkOrbit'
import RouteViewTransition from '@/components/studio/RouteViewTransition'
import PageIntro from '@/components/studio/PageIntro'
import PageTitle from '@/components/studio/PageTitle'
import { routing } from '@/i18n/routing'
import { Link, getPathname } from '@/i18n/navigation'
import { getPublishedProjectsSafe } from '@/lib/content/projects'
import { filterProjects } from '@/lib/content/projects-mapper'
import { getPublishedSkillsSafe } from '@/lib/content/skills'
import { buildPageMetadata } from '@/lib/metadata'
import { getPublicSettingsSafe } from '@/lib/settings'
import { buildWorkHref, parseWorkFilters } from '@/lib/work-filters'
import { orbitProjects } from '@/lib/work-orbit'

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
  // The ring opens the page; a filtered list goes straight to its results.
  const orbit = filters.category || filters.skill ? [] : orbitProjects(allProjects)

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
        <main id="main" className="page-main">
        <div className="page-flow">
          {orbit.length > 0 ? (
            <WorkOrbit
              isRtl={locale === 'ar'}
              labels={{ next: t('orbit.next'), previous: t('orbit.previous'), demo: t('orbit.demo') }}
              items={orbit.map((project) => ({
                slug: project.slug,
                href: getPathname({ locale, href: `/work/${project.slug}` }),
                title: project.title,
                cover: project.coverImage?.src,
                category: t(`categories.${project.category}`),
                year: project.year,
                demo: project.slug.startsWith('demo-'),
              }))}
            >
              <PageTitle title={t('title')} />
              <p className="page-intro-lead">{t('lead')}</p>
            </WorkOrbit>
          ) : (
            <PageIntro station="monitor" title={t('title')} lead={t('lead')} />
          )}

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
                <section aria-labelledby="empty-filter-heading" className="max-w-[40rem]">
                  <h2 id="empty-filter-heading" className="ledger-heading">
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
                <ul className="work-prints">
                  {projects.map((project, index) => (
                    <li key={project.slug}>
                      <ProjectCard project={project} locale={locale} eager={index === 0} />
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
