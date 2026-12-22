import type { Metadata } from 'next'
import { hasLocale } from 'next-intl'
import { getTranslations, setRequestLocale } from 'next-intl/server'
import { notFound } from 'next/navigation'

import SiteFooter from '@/components/SiteFooter'
import SiteHeader from '@/components/SiteHeader'
import Bookshelf from '@/components/portfolio/Bookshelf'
import Paragraphs from '@/components/portfolio/Paragraphs'
import TimelineList from '@/components/portfolio/TimelineList'
import RouteViewTransition from '@/components/studio/RouteViewTransition'
import SplitWords from '@/components/studio/SplitWords'
import StudioPropFrame from '@/components/studio/StudioPropFrame'
import InkwellScrollComic from '@/components/ui/inkwell-scroll-comic'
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

// T049 (US2, FR-010): the About page — story, optional real photo, values,
// spoken languages and the compact experience / education timeline. Every
// optional block comes from the dashboard readers and omits itself cleanly
// when empty (FR-021). The bookshelf is the one client island (keyboard
// browsing + the detail card); its spines are server-rendered HTML.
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
        <main id="main" className="px-6 py-12 sm:py-16">
        <div className="mx-auto flex w-full max-w-[60rem] flex-col gap-10 wrap-anywhere">
          <h1 className="font-[family-name:var(--font-display)] text-3xl font-medium sm:text-4xl">
            {t('title')}
          </h1>

          <section id="studio-story" aria-labelledby="studio-comic-heading" data-reveal>
            <h2
              id="studio-comic-heading"
              className="mb-4 font-[family-name:var(--font-display)] text-2xl font-medium"
            >
              {t('comic.sectionHeading')}
            </h2>
            <InkwellScrollComic
              locale={locale}
              name={s.owner.name}
              chapterPrefix={t('comic.chapterPrefix')}
              scrollHint={t('comic.scrollHint')}
              outroTitle={t('comic.outroTitle')}
              outroSubtitle={t('comic.outroSubtitle')}
              cta={{ label: t('comic.ctaLabel'), href: '/contact' }}
              panelAlts={[t('comic.panelOneAlt'), t('comic.panelTwoAlt'), t('comic.panelThreeAlt')]}
              captions={[
                t('comic.cap1'),
                t('comic.cap2'),
                t('comic.cap3'),
                t('comic.cap4'),
                t('comic.cap5'),
                t('comic.cap6'),
              ]}
            />
          </section>

          {profile ? (
            <>
              {/* FR-025: the real photo, never mirrored in RTL — the `dir="ltr"`
                  wrapper keeps its internal layout stable (Principle II).
                  T024 (US2): framed with the desk photo-frame prop ONLY when a
                  photo exists (contracts/studio-slots.md §2). */}
              {profile.photo ? (
                <StudioPropFrame as="div" slot="prop-about-photo">
                  <div dir="ltr" className="flex">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={profile.photo.src}
                      alt={profile.photo.alt}
                      width={160}
                      height={160}
                      className="size-32 rounded-full border border-muted/30 bg-surface object-cover sm:size-40"
                    />
                  </div>
                </StudioPropFrame>
              ) : null}

              {profile.story ? (
                <section aria-labelledby="story-heading">
                  <h2
                    id="story-heading"
                    className="font-[family-name:var(--font-display)] text-2xl font-medium"
                  >
                    {t('storyHeading')}
                  </h2>
                  <Paragraphs text={profile.story} className="mt-4" />
                </section>
              ) : null}

              {profile.values.length > 0 ? (
                <section aria-labelledby="values-heading">
                  <h2
                    id="values-heading"
                    className="font-[family-name:var(--font-display)] text-2xl font-medium"
                  >
                    {t('valuesHeading')}
                  </h2>
                  <ul className="mt-4 grid list-none gap-5 p-0 sm:grid-cols-2">
                    {profile.values.map((value) => (
                      <li
                        key={value.title}
                        className="studio-card p-5 sm:p-6 sm:[&:nth-child(odd):last-child]:col-span-2"
                      >
                        <h3 className="font-[family-name:var(--font-display)] text-lg font-semibold text-ink">
                          {value.title}
                        </h3>
                        <p className="mt-2 text-[0.9375rem] leading-relaxed text-ink/90">
                          {value.description}
                        </p>
                      </li>
                    ))}
                  </ul>
                </section>
              ) : null}

              {profile.spokenLanguages.length > 0 ? (
                <section aria-labelledby="languages-heading">
                  <h2
                    id="languages-heading"
                    className="font-[family-name:var(--font-display)] text-2xl font-medium"
                  >
                    {t('languagesHeading')}
                  </h2>
                  <ul className="mt-4 flex list-none flex-wrap gap-2 p-0">
                    {profile.spokenLanguages.map((spoken) => (
                      <li
                        key={spoken.language}
                        className="rounded-full border border-ink-line/20 bg-surface px-3.5 py-1.5 text-sm font-medium text-ink"
                      >
                        {spoken.language} — {spoken.level}
                      </li>
                    ))}
                  </ul>
                </section>
              ) : null}
            </>
          ) : null}

          {/* T024 (US2): the wall-calendar prop frames the FIRST populated
              timeline section only — exactly one `timeline-calendar` perch per
              page (contracts/studio-slots.md §2). */}
          {timeline.experience.length > 0 ? (
            <StudioPropFrame as="section" slot="prop-timeline-calendar" aria-labelledby="experience-heading">
              <h2
                id="experience-heading"
                className="font-[family-name:var(--font-display)] text-2xl font-medium"
              >
                {t('experienceHeading')}
              </h2>
              <div className="mt-4">
                <TimelineList entries={timeline.experience} />
              </div>
            </StudioPropFrame>
          ) : null}

          {timeline.education.length > 0 ? (
            timeline.experience.length > 0 ? (
              <section aria-labelledby="education-heading">
                <h2
                  id="education-heading"
                  className="font-[family-name:var(--font-display)] text-2xl font-medium"
                >
                  {t('educationHeading')}
                </h2>
                <div className="mt-4">
                  <TimelineList entries={timeline.education} />
                </div>
              </section>
            ) : (
              <StudioPropFrame as="section" slot="prop-timeline-calendar" aria-labelledby="education-heading">
                <h2
                  id="education-heading"
                  className="font-[family-name:var(--font-display)] text-2xl font-medium"
                >
                  {t('educationHeading')}
                </h2>
                <div className="mt-4">
                  <TimelineList entries={timeline.education} />
                </div>
              </StudioPropFrame>
            )
          ) : null}

          {/* "My bookshelf / مكتبتي": the real books Adham reads, as spines.
              Omitted entirely while no book is published. */}
          {books.length > 0 ? (
            <section id="bookshelf" aria-labelledby="bookshelf-heading" data-reveal>
              <h2
                id="bookshelf-heading"
                className="font-[family-name:var(--font-display)] text-2xl font-medium"
              >
                <SplitWords text={t('bookshelf.heading')} />
              </h2>
              <p data-reveal-lead className="mt-2 max-w-[40rem] text-muted">
                {t('bookshelf.subtitle')}
              </p>
              <div data-reveal-lead className="mt-6">
                <Bookshelf
                  books={books}
                  isRtl={locale === 'ar'}
                  labels={{
                    shelf: t('bookshelf.shelfLabel'),
                    hint: t('bookshelf.hint'),
                    favorite: t('bookshelf.favorite'),
                    published: t('bookshelf.published'),
                    close: t('bookshelf.close'),
                  }}
                />
              </div>
            </section>
          ) : null}
        </div>
      </main>
      </RouteViewTransition>
      <SiteFooter contact={s.contact} social={s.social} />
    </>
  )
}
