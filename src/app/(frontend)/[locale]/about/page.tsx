import type { Metadata } from 'next'
import { hasLocale } from 'next-intl'
import { getTranslations, setRequestLocale } from 'next-intl/server'
import { notFound } from 'next/navigation'

import SiteFooter from '@/components/SiteFooter'
import SiteHeader from '@/components/SiteHeader'
import Paragraphs from '@/components/portfolio/Paragraphs'
import TimelineList from '@/components/portfolio/TimelineList'
import RouteViewTransition from '@/components/studio/RouteViewTransition'
import InkWords from '@/components/studio/InkWords'
import InkwellScrollComic from '@/components/ui/inkwell-scroll-comic'
import PageIntro from '@/components/studio/PageIntro'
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
        <main id="main" className="page-main">
        <div className="page-flow">
          <PageIntro station="frames" title={t('title')} lead={t('lead')} />

          {profile?.story || profile?.photo ? (
            <section
              aria-labelledby="story-heading"
              className="grid items-center gap-x-16 gap-y-8 md:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]"
            >
              {/* FR-025: the real photo, never mirrored in RTL. */}
              {profile.photo ? (
                <div dir="ltr" className="framed about-portrait">
                  {/* eslint-disable-next-line @next/next/no-img-element -- CMS media URL, sized by CSS */}
                  <img src={profile.photo.src} alt={profile.photo.alt} decoding="async" />
                </div>
              ) : null}
              <div>
                <h2 id="story-heading" className="station-heading">
                  {t('storyHeading')}
                </h2>
                {profile.story ? (
                  <Paragraphs
                    text={profile.story}
                    className="mt-6 max-w-[56ch] text-lg leading-relaxed sm:text-xl sm:leading-relaxed"
                  />
                ) : null}
              </div>
            </section>
          ) : null}

          <section id="studio-story" aria-labelledby="studio-comic-heading" data-reveal>
            <h2
              id="studio-comic-heading"
              className="ledger-heading mb-6"
            >
              {t('comic.sectionHeading')}
            </h2>
            <InkwellScrollComic
              locale={locale}
              height="min(82svh, 760px, max(580px, 72vw))"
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

          {profile && profile.values.length > 0 ? (
            <section aria-labelledby="values-heading">
              <h2 id="values-heading" className="ledger-heading">
                <InkWords text={t('valuesHeading')} />
              </h2>
              <dl className="paper-notes mt-8 sm:mt-10">
                {profile.values.map((value) => (
                  <div key={value.title} className="paper">
                    <dt>{value.title}</dt>
                    <dd>{value.description}</dd>
                  </div>
                ))}
              </dl>
            </section>
          ) : null}

          {profile && profile.spokenLanguages.length > 0 ? (
            <section aria-labelledby="languages-heading" className="ledger">
              <h2 id="languages-heading" className="ledger-heading">
                <InkWords text={t('languagesHeading')} />
              </h2>
              <ul className="flex list-none flex-wrap gap-x-14 gap-y-6 p-0">
                {profile.spokenLanguages.map((spoken) => (
                  <li key={spoken.language}>
                    <span className="block font-[family-name:var(--font-display)] text-3xl font-semibold text-ink">
                      {spoken.language}
                    </span>
                    <span className="mt-1 block text-muted">{spoken.level}</span>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}

          {timeline.experience.length > 0 ? (
            <section aria-labelledby="experience-heading">
              <h2 id="experience-heading" className="ledger-heading">
                <InkWords text={t('experienceHeading')} />
              </h2>
              <div className="mt-6 sm:mt-8">
                <TimelineList entries={timeline.experience} framed />
              </div>
            </section>
          ) : null}

          {timeline.education.length > 0 ? (
            <section aria-labelledby="education-heading" className="ledger">
              <h2 id="education-heading" className="ledger-heading">
                <InkWords text={t('educationHeading')} />
              </h2>
              <TimelineList entries={timeline.education} />
            </section>
          ) : null}

          {/* The bookcase itself stands in the Home studio (specs/010); this leads to it.
              Omitted entirely while no book is published. */}
          {books.length > 0 ? (
            <section id="bookshelf" aria-labelledby="bookshelf-heading" className="ledger" data-reveal>
              <div>
              <h2 id="bookshelf-heading" className="ledger-heading">
                <InkWords text={t('bookshelf.heading')} />
              </h2>
              <p data-reveal-lead className="mt-3 max-w-[56ch] text-lg leading-relaxed text-muted">
                {t('bookshelf.subtitle')}
              </p>
              </div>
              <p data-reveal-lead className="self-end">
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
