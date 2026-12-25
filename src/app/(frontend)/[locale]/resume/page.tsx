import type { Metadata } from 'next'
import { hasLocale } from 'next-intl'
import { getTranslations, setRequestLocale } from 'next-intl/server'
import { notFound } from 'next/navigation'

import SiteFooter from '@/components/SiteFooter'
import SiteHeader from '@/components/SiteHeader'
import EmptyCollectionNotice from '@/components/portfolio/EmptyCollectionNotice'
import Paragraphs from '@/components/portfolio/Paragraphs'
import PrintCvButton from '@/components/portfolio/PrintCvButton'
import SkillBadgeList from '@/components/portfolio/SkillBadgeList'
import TimelineList from '@/components/portfolio/TimelineList'
import RouteViewTransition from '@/components/studio/RouteViewTransition'
import StudioPropFrame from '@/components/studio/StudioPropFrame'
import { routing } from '@/i18n/routing'
import { getPublicAboutProfileSafe } from '@/lib/content/about'
import { getPublishedTimelineSafe } from '@/lib/content/timeline'
import { getPublishedSkillGroupsSafe } from '@/lib/content/skills'
import { buildPageMetadata } from '@/lib/metadata'
import { siteOrigin } from '@/lib/site-origin'
import { getPublicSettingsSafe } from '@/lib/settings'

type ResumePageProps = {
  params: Promise<{ locale: string }>
}

export async function generateMetadata({ params }: ResumePageProps): Promise<Metadata> {
  const { locale } = await params
  if (!hasLocale(routing.locales, locale)) return {}

  const t = await getTranslations({ locale, namespace: 'resume' })
  return buildPageMetadata({
    locale,
    path: '/resume',
    title: t('title'),
    description: t('description'),
  })
}

// T051 (US2, FR-012): the print-friendly web CV. Everything renders from the
// SAME readers as Home/About (about-profile, timeline, skills) — zero
// duplicated CV data — and `@media print` in globals.css drops the site chrome
// (the top block is a <section>, not a <header>, so it survives printing).
// The optional ATS PDFs and the print hint are screen-only (`.print-hidden`).
export default async function ResumePage({ params }: ResumePageProps) {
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

  const [profile, timeline, skillGroups] = await Promise.all([
    getPublicAboutProfileSafe(locale),
    getPublishedTimelineSafe(locale),
    getPublishedSkillGroupsSafe(locale),
  ])
  const t = await getTranslations({ locale, namespace: 'resume' })

  const summary = profile?.resumeSummary ?? ''
  const { experience, education } = timeline
  const hasResumeData =
    summary.length > 0 || experience.length > 0 || education.length > 0 || skillGroups.length > 0

  const website = siteOrigin()

  const heading = 'font-[family-name:var(--font-display)] text-2xl font-medium'
  const sectionGap = 'mt-4'

  return (
    <>
      <SiteHeader
        locale={locale}
        name={s.owner.name}
        path="/resume"
        ambientEffects={s.ambientEffects}
      />
      <RouteViewTransition>
        <main id="main" className="px-6 py-12 sm:py-16">
        <div className="mx-auto flex w-full max-w-[50rem] flex-col gap-10 wrap-anywhere">
          {/* CV header block — a <section> on purpose: the print styles hide
              <header>/<footer>, and this block must print. */}
          <section>
            <p className="sr-only">{t('title')}</p>
            <h1 className="font-[family-name:var(--font-display)] text-3xl font-medium sm:text-4xl">
              {s.owner.name}
            </h1>
            <p className="mt-2 text-lg text-muted">{s.owner.role}</p>
            <ul className="mt-4 flex list-none flex-wrap gap-x-5 gap-y-1 p-0 text-sm">
              {s.contact.email ? (
                <li>
                  <a
                    href={`mailto:${s.contact.email}`}
                    className="inline-flex min-h-11 items-center underline-offset-4 hover:underline"
                  >
                    {s.contact.email}
                  </a>
                </li>
              ) : null}
              {website ? (
                <li>
                  <a
                    href={website}
                    className="inline-flex min-h-11 items-center underline-offset-4 hover:underline"
                  >
                    <span dir="ltr">{website.replace(/^https?:\/\//, '')}</span>
                  </a>
                </li>
              ) : null}
              {s.social.linkedin ? (
                <li>
                  <a
                    href={s.social.linkedin}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-11 items-center underline-offset-4 hover:underline"
                  >
                    LinkedIn
                  </a>
                </li>
              ) : null}
              {s.social.github ? (
                <li>
                  <a
                    href={s.social.github}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-11 items-center underline-offset-4 hover:underline"
                  >
                    GitHub
                  </a>
                </li>
              ) : null}
            </ul>

            <div className="mt-5 print-hidden">
              <PrintCvButton label={t('savePdf')} />
              <p className="text-sm text-muted [html[data-js]_&]:hidden">{t('printHint')}</p>
            </div>

            {/* Optional ATS-friendly PDFs (screen-only; the printed page IS the CV). */}
            {profile?.cvPdfEn || profile?.cvPdfAr ? (
              <p className="mt-2 flex flex-wrap gap-x-5 gap-y-1 print-hidden">
                {profile?.cvPdfEn ? (
                  <a
                    href={profile.cvPdfEn}
                    className="inline-flex min-h-11 items-center font-medium underline-offset-4 hover:underline"
                  >
                    {t('downloadEn')}
                  </a>
                ) : null}
                {profile?.cvPdfAr ? (
                  <a
                    href={profile.cvPdfAr}
                    className="inline-flex min-h-11 items-center font-medium underline-offset-4 hover:underline"
                  >
                    {t('downloadAr')}
                  </a>
                ) : null}
              </p>
            ) : null}
          </section>

          {hasResumeData ? (
            <>
              {summary ? (
                <section aria-labelledby="summary-heading">
                  <h2 id="summary-heading" className={heading}>
                    {t('summaryHeading')}
                  </h2>
                  <Paragraphs text={summary} className={sectionGap} />
                </section>
              ) : null}

              {experience.length > 0 ? (
                <section aria-labelledby="resume-experience-heading">
                  <h2 id="resume-experience-heading" className={heading}>
                    {t('experienceHeading')}
                  </h2>
                  <div className={sectionGap}>
                    <TimelineList entries={experience} />
                  </div>
                </section>
              ) : null}

              {education.length > 0 ? (
                <section aria-labelledby="resume-education-heading">
                  <h2 id="resume-education-heading" className={heading}>
                    {t('educationHeading')}
                  </h2>
                  <div className={sectionGap}>
                    <TimelineList entries={education} />
                  </div>
                </section>
              ) : null}

              {/* T025 (US2): the skills-shelf prop frames the printed-CV skills
                  block — its ornament carries `print-hidden`, so the shelf
                  hides itself automatically in `@media print` (FR-015). */}
              {skillGroups.length > 0 ? (
                <StudioPropFrame
                  as="section"
                  slot="prop-skills-shelf"
                  aria-labelledby="resume-skills-heading"
                  className="print-avoid-break"
                >
                  <h2 id="resume-skills-heading" className={heading}>
                    {t('skillsHeading')}
                  </h2>
                  <div className={sectionGap}>
                    <SkillBadgeList groups={skillGroups} />
                  </div>
                </StudioPropFrame>
              ) : null}
            </>
          ) : (
            /* Honest bilingual notice (FR-021 / T063): no invented experience —
               and it never prints (an empty CV page prints as just the header). */
            <EmptyCollectionNotice
              locale={locale}
              collection="resume"
              github={s.social.github}
              email={s.contact.email}
              className="print-hidden"
            />
          )}
        </div>
      </main>
      </RouteViewTransition>
      <SiteFooter contact={s.contact} social={s.social} />
    </>
  )
}
