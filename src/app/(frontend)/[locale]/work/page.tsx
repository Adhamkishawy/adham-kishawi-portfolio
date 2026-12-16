import type { Metadata } from 'next'
import { hasLocale } from 'next-intl'
import { getTranslations, setRequestLocale } from 'next-intl/server'
import { notFound } from 'next/navigation'

import SiteFooter from '@/components/SiteFooter'
import SiteHeader from '@/components/SiteHeader'
import EmptyCollectionNotice from '@/components/portfolio/EmptyCollectionNotice'
import WorkFilterBar from '@/components/portfolio/WorkFilterBar'
import RouteViewTransition from '@/components/studio/RouteViewTransition'
import ReadingMorphCard, { type ReadingStat } from '@/components/ui/reading-morph-card'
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
                <ul className="mt-8 grid list-none gap-7 p-0 md:grid-cols-2">
                  {projects.map((project) => {
                    const categoryLabel = t(`categories.${project.category}`)
                    const subtitle = project.year
                      ? `${categoryLabel} · ${project.year}`
                      : categoryLabel
                    const stats: ReadingStat[] = [
                      project.primaryMetric
                        ? { value: project.primaryMetric.value, label: project.primaryMetric.label }
                        : {
                            value: categoryLabel,
                            label: locale === 'ar' ? 'التصنيف' : 'Category',
                          },
                      project.skills[0]
                        ? {
                            value: project.skills[0].name,
                            label: locale === 'ar' ? 'التقنية' : 'Stack',
                          }
                        : {
                            value: locale === 'ar' ? 'EN · AR' : 'EN · AR',
                            label: locale === 'ar' ? 'الثنائية' : 'Bilingual',
                          },
                      project.skills[1]
                        ? {
                            value: project.skills[1].name,
                            label: locale === 'ar' ? 'أداة مساندة' : 'Tooling',
                          }
                        : {
                            value: project.featured ? t('featuredBadge') : categoryLabel,
                            label: locale === 'ar' ? 'الميزة' : 'Highlight',
                          },
                      {
                        value: project.year || '2026',
                        label: locale === 'ar' ? 'السنة' : 'Year',
                        restOnly: true,
                      },
                    ]

                    return (
                      <li key={project.slug} className="flex justify-center">
                        <ReadingMorphCard
                          title={project.title}
                          author={subtitle}
                          synopsis={project.outcomeHeadline || project.summary}
                          stats={stats}
                          scenes={
                            project.coverImage
                              ? [{ src: project.coverImage.src, alt: project.coverImage.alt }]
                              : [{ src: '/studio/hero-studio-day.jpg', alt: project.title }]
                          }
                          resumeLabel={locale === 'ar' ? 'تفاصيل المشروع' : 'Case study'}
                          resumeHref={`/work/${project.slug}`}
                          prevLabel={locale === 'ar' ? 'الصورة السابقة' : 'Previous view'}
                          nextLabel={locale === 'ar' ? 'الصورة التالية' : 'Next view'}
                          width="100%"
                          height="460px"
                        />
                      </li>
                    )
                  })}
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
