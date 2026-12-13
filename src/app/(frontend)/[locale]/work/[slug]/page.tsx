import type { Metadata } from 'next'
import { hasLocale } from 'next-intl'
import { getTranslations, setRequestLocale } from 'next-intl/server'
import { notFound } from 'next/navigation'

import SiteFooter from '@/components/SiteFooter'
import SiteHeader from '@/components/SiteHeader'
import CaseStudyView from '@/components/portfolio/CaseStudyView'
import RouteViewTransition from '@/components/studio/RouteViewTransition'
import { routing } from '@/i18n/routing'
import { getPublishedProjectBySlugSafe, getPublishedProjectSlugsSafe } from '@/lib/content/projects'
import { buildPageMetadata } from '@/lib/metadata'
import { getPublicSettingsSafe } from '@/lib/settings'

type CaseStudyPageProps = {
  params: Promise<{ locale: string; slug: string }>
}

/**
 * T039 (US1, FR-007/008/009): the fixed 9-part Case Study detail page.
 *
 * `params` and the published-project lookup are awaited directly so a draft or
 * unknown slug calls `notFound()` before rendering starts and answers with a
 * real HTTP 404 and noindex tag (SC-005).
 */
export async function generateStaticParams(): Promise<Array<{ locale: string; slug: string }>> {
  const slugs = await getPublishedProjectSlugsSafe()
  return routing.locales.flatMap((locale) => slugs.map((slug) => ({ locale, slug })))
}

export async function generateMetadata({ params }: CaseStudyPageProps): Promise<Metadata> {
  const { locale, slug } = await params
  if (!hasLocale(routing.locales, locale)) return {}

  const [s, project] = await Promise.all([
    getPublicSettingsSafe(locale),
    getPublishedProjectBySlugSafe(slug, locale),
  ])

  // A draft/unknown slug is about to 404 — keep it out of the index.
  if (!project) {
    const tMeta = await getTranslations({ locale, namespace: 'meta' })
    return { title: tMeta('notFoundTitle'), robots: { index: false, follow: false } }
  }

  return buildPageMetadata({
    locale,
    path: `/work/${slug}`,
    title: s?.owner.name ? `${project.title} — ${s.owner.name}` : project.title,
    description: project.summary,
  })
}

export default async function CaseStudyPage({ params }: CaseStudyPageProps) {
  const { locale, slug } = await params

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

  // Pre-stream: unpublished drafts and unknown slugs answer the localized 404.
  const study = await getPublishedProjectBySlugSafe(slug, locale)
  if (!study) {
    notFound()
  }

  return (
    <>
      {/* The slug rides along in `path`, so the language switch stays on the
          same case study in the other language (FR-009, SC-004). */}
      <SiteHeader
        locale={locale}
        name={s.owner.name}
        path={`/work/${slug}`}
        ambientEffects={s.ambientEffects}
      />
      <RouteViewTransition>
        <main id="main" className="px-6 py-12 sm:py-16">
        <div className="mx-auto w-full max-w-[48rem]">
          <CaseStudyView study={study} locale={locale} contact={s.contact} social={s.social} />
        </div>
      </main>
      </RouteViewTransition>
      <SiteFooter contact={s.contact} social={s.social} />
    </>
  )
}
