import type { Metadata } from 'next'
import { hasLocale } from 'next-intl'
import { getTranslations, setRequestLocale } from 'next-intl/server'
import { notFound } from 'next/navigation'

import AboutWall from '@/components/about/AboutWall'
import BookRow from '@/components/about/BookRow'
import BuildFilm from '@/components/about/BuildFilm'
import PageSpeed from '@/components/about/PageSpeed'
import SiteFooter from '@/components/SiteFooter'
import SiteHeader from '@/components/SiteHeader'
import Paragraphs from '@/components/portfolio/Paragraphs'
import TimelineList from '@/components/portfolio/TimelineList'
import RouteViewTransition from '@/components/studio/RouteViewTransition'
import InkWords from '@/components/studio/InkWords'
import { Link } from '@/i18n/navigation'
import { routing } from '@/i18n/routing'
import { getPublicAboutProfileSafe } from '@/lib/content/about'
import { getPublishedBooksSafe } from '@/lib/content/books'
import { getPublishedTimelineSafe } from '@/lib/content/timeline'
import { buildPageMetadata } from '@/lib/metadata'
import { getPublicSettingsSafe } from '@/lib/settings'

type AboutPageProps = {
  params: Promise<{ locale: string }>
}

export async function generateMetadata({ params }: AboutPageProps): Promise<Metadata> {
  const { locale } = await params
  if (!hasLocale(routing.locales, locale)) return {}

  const t = await getTranslations({ locale, namespace: 'about' })
  return buildPageMetadata({
    locale,
    path: '/about',
    title: t('title'),
    description: t('description'),
  })
}

// T049 (US2, FR-010), rebuilt 2026-12-26 (specs/012 T022): Adham in front of his
// own picture with the story beside him, how a site is made in four paintings,
// what he works by in ink, his experience on one sheet, and his books. Every
// optional block comes from the dashboard and omits itself when empty (FR-021).
export default async function AboutPage({ params }: AboutPageProps) {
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

  const [profile, timeline, books] = await Promise.all([
    getPublicAboutProfileSafe(locale),
    getPublishedTimelineSafe(locale),
    getPublishedBooksSafe(locale),
  ])
  const t = await getTranslations({ locale, namespace: 'about' })

  return (
    <>
      <SiteHeader
        locale={locale}
        name={s.owner.name}
        path="/about"
        ambientEffects={s.ambientEffects}
      />
      <RouteViewTransition>
        <main id="main" className="page-main">
        <div className="page-flow">
          <AboutWall
            title={t('headline')}
            photo={profile?.photo}
            label={
              <>
                <p className="about-label-name">{s.owner.name}</p>
                <p>{s.owner.role}</p>
                {profile && profile.spokenLanguages.length > 0 ? (
                  <section aria-labelledby="languages-heading">
                    <h2 id="languages-heading" className="sr-only">
                      {t('languagesHeading')}
                    </h2>
                    <ul>
                      {profile.spokenLanguages.map((spoken) => (
                        <li key={spoken.language}>
                          <strong>{spoken.language}</strong> {spoken.level}
                        </li>
                      ))}
                    </ul>
                  </section>
                ) : null}
              </>
            }
          >
            {profile?.story ? (
              <section aria-labelledby="story-heading">
                <h2 id="story-heading" className="sr-only">
                  {t('storyHeading')}
                </h2>
                <Paragraphs text={profile.story} className="about-story" />
              </section>
            ) : null}
          </AboutWall>

          <section id="studio-story" aria-labelledby="film-heading">
            <h2 id="film-heading" className="about-heading">
              <InkWords text={t('film.heading')} />
            </h2>
            <BuildFilm lines={[t('film.line1'), t('film.line2'), t('film.line3'), t('film.line4')]}>
              <Link href="/contact" className="film-link">
                {t('film.cta')}
              </Link>
            </BuildFilm>
          </section>

          {profile && profile.values.length > 0 ? (
            <section aria-labelledby="values-heading">
              <h2 id="values-heading" className="sr-only">
                {t('valuesHeading')}
              </h2>
              <dl className="creed">
                {profile.values.map((value) => (
                  <div key={value.title}>
                    <dt>
                      <InkWords text={value.title} />
                    </dt>
                    <dd>{value.description}</dd>
                  </div>
                ))}
              </dl>
              <PageSpeed template={t('speed')} locale={locale} />
            </section>
          ) : null}

          {timeline.experience.length > 0 || timeline.education.length > 0 ? (
            <div className="paper about-sheet">
              {timeline.experience.length > 0 ? (
                <section aria-labelledby="experience-heading">
                  <h2 id="experience-heading" className="about-heading">
                    <InkWords text={t('experienceHeading')} />
                  </h2>
                  <TimelineList entries={timeline.experience} />
                </section>
              ) : null}
              {timeline.education.length > 0 ? (
                <section aria-labelledby="education-heading">
                  <h2 id="education-heading" className="about-heading">
                    <InkWords text={t('educationHeading')} />
                  </h2>
                  <TimelineList entries={timeline.education} />
                </section>
              ) : null}
              <p>
                <Link href="/resume" className="station-link text-lg">
                  {t('resumeLink')}
                </Link>
              </p>
            </div>
          ) : null}

          {/* The bookcase itself stands in the Home studio (specs/010); this leads to it.
              Omitted entirely while no book is published. */}
          {books.length > 0 ? (
            <section id="bookshelf" aria-labelledby="bookshelf-heading">
              <h2 id="bookshelf-heading" className="about-heading">
                <InkWords text={t('bookshelf.heading')} />
              </h2>
              <p className="mt-4 max-w-[56ch] text-lg leading-relaxed text-muted">{t('bookshelf.subtitle')}</p>
              <BookRow books={books} />
              <p className="mt-6">
                <Link href="/#skills" className="station-link text-lg">
                  {t('bookshelf.link')}
                </Link>
              </p>
            </section>
          ) : null}
        </div>
      </main>
      </RouteViewTransition>
      <SiteFooter contact={s.contact} social={s.social} />
    </>
  )
}
