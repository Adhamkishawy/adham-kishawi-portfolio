import { getTranslations } from 'next-intl/server'

import ContactLinks from '@/components/ContactLinks'
import { Link } from '@/i18n/navigation'
import type { Locale } from '@/i18n/routing'
import type { PublicCaseStudy } from '@/lib/content/projects-mapper'
import type { PublicSiteSettings } from '@/lib/settings'

import BidiText from './BidiText'
import Paragraphs from './Paragraphs'
import { SkillChip } from './SkillBadgeList'

type CaseStudyViewProps = {
  study: PublicCaseStudy
  locale: Locale
  contact: PublicSiteSettings['contact']
  social: PublicSiteSettings['social']
}

const SECTION_HEADING =
  'font-[family-name:var(--font-display)] text-2xl font-medium'

/**
 * T036 (US1, FR-007): the fixed, skimmable 9-part case-study template.
 *
 * 1. Above-the-fold TL;DR card (facts, stack, links, metrics).
 * 2. Context & problem.            (required on publish)
 * 3. My role incl. AI disclosure.  (required on publish)
 * 4. Approach & key decisions.     (optional — hidden cleanly when empty)
 * 5. The hard part.                (optional; `<pre dir="ltr"><code>`)
 * 6. Outcome.                      (required on publish)
 * 7. Learnings.                    (optional)
 * 8. Annotated visuals.            (optional; images/videos never mirror in RTL)
 * 9. Prev / next published study + contact CTA.
 *
 * Section order is fixed; omitted optional sections disappear without empty
 * headings (FR-021). Screenshots and diagrams sit in `dir="ltr"` containers so
 * Arabic RTL never mirrors them (Principle II / FR-022).
 */
export default async function CaseStudyView({
  study,
  locale,
  contact,
  social,
}: CaseStudyViewProps) {
  const [t, tWork] = await Promise.all([
    getTranslations({ locale, namespace: 'caseStudy' }),
    getTranslations({ locale, namespace: 'work' }),
  ])

  const hasApproach = study.decisions.length > 0 || study.diagram !== undefined
  const hasHardPart = Boolean(study.hardPart) || Boolean(study.hardPartSnippet)
  // The cover is often the same art as one of the visuals: show it once, up
  // top, and carry that visual's caption under the cover instead.
  const coverSrc = study.coverImage?.src
  const coverTwin = coverSrc
    ? study.visuals.find((visual) => visual.kind !== 'video' && visual.src === coverSrc)
    : undefined
  const visuals = coverTwin ? study.visuals.filter((visual) => visual !== coverTwin) : study.visuals
  const hasVisuals = visuals.length > 0

  const fact = (label: string, value: string) => (
    <div className="flex flex-col gap-0.5">
      <dt className="text-sm text-muted">{label}</dt>
      <dd className="font-medium">{value}</dd>
    </div>
  )

  return (
    <article className="flex flex-col gap-12 wrap-anywhere">
      <header className="flex flex-col gap-3">
        <p className="flex flex-wrap items-center gap-2 text-sm">
          <span className="rounded-full border border-accent/40 bg-bg px-2.5 py-0.5 font-medium text-accent">
            {tWork(`categories.${study.category}`)}
          </span>
          {study.year ? (
            <span className="text-muted">
              <BidiText text={study.year} />
            </span>
          ) : null}
        </p>
        <h1 className="case-title">{study.title}</h1>
        <p className="text-lg text-pretty text-muted sm:text-xl">{study.outcomeHeadline}</p>
      </header>

      {/* The project's painted cover, large: the first thing a visitor sees of
          the work itself (the same art as its card). Never mirrored in RTL. */}
      {study.coverImage ? (
        <figure className="-mt-4">
          <div
            dir="ltr"
            className="overflow-hidden rounded-[1.25rem] border border-ink-line/12 bg-bg shadow-[0_30px_60px_-42px_rgb(20_24_36/0.6)]"
          >
            {/* eslint-disable-next-line @next/next/no-img-element -- CMS media URL, sized by CSS */}
            <img
              src={study.coverImage.src}
              alt={study.coverImage.alt}
              decoding="async"
              fetchPriority="high"
              className="aspect-[16/9] w-full object-cover object-top"
            />
          </div>
          {coverTwin?.caption ? (
            <figcaption className="mt-2 text-sm text-muted">{coverTwin.caption}</figcaption>
          ) : null}
        </figure>
      ) : null}

      {/* 1. Above-the-fold TL;DR card */}
      <aside aria-labelledby="case-tldr-heading" className="studio-card p-6 sm:p-7">
        <h2 id="case-tldr-heading" className={SECTION_HEADING}>
          {t('tldrHeading')}
        </h2>
        <dl className="mt-4 grid grid-cols-1 gap-x-6 gap-y-3 sm:grid-cols-2">
          {fact(study.isNda ? t('ndaLabel') : t('clientLabel'), study.clientOrContext)}
          {fact(t('yearLabel'), study.year)}
          {fact(t('durationLabel'), study.duration)}
          {fact(t('roleLabel'), study.role)}
          {fact(t('teamSizeLabel'), study.teamSize)}
        </dl>

        {study.skills.length > 0 ? (
          <div className="mt-5 border-t border-ink-line/12 pt-4">
            <h3 className="text-sm text-muted">{t('stackLabel')}</h3>
            <ul className="mt-2 flex list-none flex-wrap gap-2 p-0">
              {study.skills.map((skill) => (
                <li key={skill.slug}>
                  <SkillChip skill={skill} />
                </li>
              ))}
            </ul>
          </div>
        ) : null}

        {study.liveUrl || study.repoUrl ? (
          <p className="mt-5 flex flex-wrap gap-x-5 gap-y-1 border-t border-ink-line/12 pt-4">
            {study.liveUrl ? (
              <a
                href={study.liveUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-11 items-center font-medium underline-offset-4 hover:underline"
              >
                {t('liveLink')}
              </a>
            ) : null}
            {study.repoUrl ? (
              <a
                href={study.repoUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-11 items-center font-medium underline-offset-4 hover:underline"
              >
                {t('repoLink')}
              </a>
            ) : null}
          </p>
        ) : null}

        {study.metrics.length > 0 ? (
          <div className="mt-5 border-t border-ink-line/12 pt-4">
            <h3 className="text-sm text-muted">{t('metricsHeading')}</h3>
            <ul className="mt-2 flex list-none flex-wrap gap-x-8 gap-y-3 p-0">
              {study.metrics.map((metric, index) => (
                <li key={index} className="flex flex-col">
                  <BidiText
                    text={metric.value}
                    className="text-lg font-semibold tabular-nums text-accent"
                  />
                  <span>{metric.label}</span>
                  {metric.source ? (
                    <span className="text-sm text-muted">{metric.source}</span>
                  ) : null}
                </li>
              ))}
            </ul>
          </div>
        ) : null}
      </aside>

      {/* 2. Context & problem (required) */}
      <section aria-labelledby="case-context-heading">
        <h2 id="case-context-heading" className={SECTION_HEADING}>
          {t('contextHeading')}
        </h2>
        <Paragraphs text={study.contextProblem} className="mt-4" />
      </section>

      {/* 3. My role incl. AI-assistance disclosure (required) */}
      <section aria-labelledby="case-role-heading">
        <h2 id="case-role-heading" className={SECTION_HEADING}>
          {t('roleHeading')}
        </h2>
        <Paragraphs text={study.roleAndAi} className="mt-4" />
      </section>

      {/* 4. Approach & key decisions (optional) */}
      {hasApproach ? (
        <section aria-labelledby="case-decisions-heading">
          <h2 id="case-decisions-heading" className={SECTION_HEADING}>
            {t('decisionsHeading')}
          </h2>
          {study.decisions.length > 0 ? (
            <ol className="mt-4 flex list-none flex-col gap-5 p-0">
              {study.decisions.map((decision, index) => (
                <li key={index} className="border-s-2 border-accent/50 ps-4">
                  <h3 className="font-medium">{decision.decision}</h3>
                  <dl className="mt-2 flex flex-col gap-2 text-sm">
                    <div className="flex flex-col gap-0.5">
                      <dt className="text-muted">{t('alternativesLabel')}</dt>
                      <dd>{decision.alternatives}</dd>
                    </div>
                    <div className="flex flex-col gap-0.5">
                      <dt className="text-muted">{t('rationaleLabel')}</dt>
                      <dd>{decision.rationale}</dd>
                    </div>
                  </dl>
                </li>
              ))}
            </ol>
          ) : null}
          {study.diagram ? (
            <figure className="mt-5">
              {/* Diagrams never mirror in RTL (Principle II). */}
              <div
                dir="ltr"
                className="overflow-x-auto rounded-xl border border-ink-line/20 bg-surface p-3"
              >
                {/* next/image optimisation is unavailable on Workers Free (no image service); static files are served as is. */}
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={study.diagram.src}
                  alt={study.diagram.alt}
                  loading="lazy"
                  decoding="async"
                  className="mx-auto h-auto w-full max-w-3xl"
                />
              </div>
            </figure>
          ) : null}
        </section>
      ) : null}

      {/* 5. The hard part (optional) */}
      {hasHardPart ? (
        <section aria-labelledby="case-hard-part-heading">
          <h2 id="case-hard-part-heading" className={SECTION_HEADING}>
            {t('hardPartHeading')}
          </h2>
          {study.hardPart ? <Paragraphs text={study.hardPart} className="mt-4" /> : null}
          {study.hardPartSnippet ? (
            <figure className="mt-4">
              {/* Code stays left-to-right and untranslated (FR-023). */}
              <pre
                dir="ltr"
                className="overflow-x-auto rounded-xl border border-ink-line/20 bg-surface p-4 text-sm leading-relaxed"
              >
                <code>{study.hardPartSnippet}</code>
              </pre>
              {study.hardPartSnippetCaption ? (
                <figcaption className="mt-2 text-sm text-muted">
                  {study.hardPartSnippetCaption}
                </figcaption>
              ) : null}
            </figure>
          ) : null}
        </section>
      ) : null}

      {/* 6. Outcome (required) */}
      <section aria-labelledby="case-outcome-heading">
        <h2 id="case-outcome-heading" className={SECTION_HEADING}>
          {t('outcomeHeading')}
        </h2>
        <Paragraphs text={study.outcome} className="mt-4" />
      </section>

      {/* 7. Learnings (optional) */}
      {study.learnings ? (
        <section aria-labelledby="case-learnings-heading">
          <h2 id="case-learnings-heading" className={SECTION_HEADING}>
            {t('learningsHeading')}
          </h2>
          <Paragraphs text={study.learnings} className="mt-4" />
        </section>
      ) : null}

      {/* 8. Annotated visuals (optional) */}
      {hasVisuals ? (
        <section aria-labelledby="case-visuals-heading">
          <h2 id="case-visuals-heading" className={SECTION_HEADING}>
            {t('visualsHeading')}
          </h2>
          <ul className="mt-4 flex list-none flex-col gap-6 p-0">
            {visuals.map((visual, index) => (
              <li
                key={index}
                className={
                  visual.layout === 'mobile'
                    ? 'mx-auto w-full max-w-xs'
                    : visual.layout === 'rtl-ltr'
                      ? 'mx-auto w-full max-w-3xl'
                      : 'w-full'
                }
              >
                <figure>
                  {visual.kind === 'video' ? (
                    <video
                      controls
                      muted
                      playsInline
                      preload="metadata"
                      src={visual.src}
                      className="w-full rounded-xl border border-ink-line/20"
                    />
                  ) : (
                    /* Screenshots never mirror in RTL (Principle II). */
                    <div
                      dir="ltr"
                      className="overflow-x-auto rounded-xl border border-ink-line/20 bg-surface"
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={visual.src}
                        alt={visual.alt ?? ''}
                        loading="lazy"
                        decoding="async"
                        className="h-auto w-full"
                      />
                    </div>
                  )}
                  {visual.caption ? (
                    <figcaption className="mt-2 text-sm text-muted">{visual.caption}</figcaption>
                  ) : null}
                </figure>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {/* 9. Prev / next published case study + contact CTA */}
      <nav
        aria-label={t('backToWork')}
        className="flex flex-col gap-4 border-t border-muted/30 pt-6 sm:flex-row sm:items-start sm:justify-between"
      >
        {study.prev ? (
          <Link
            href={`/work/${study.prev.slug}`}
            className="studio-card flex min-h-11 flex-1 flex-col gap-0.5 px-4 py-3 no-underline transition-colors hover:border-accent/45"
          >
            <span className="text-sm text-muted">{t('previousProject')}</span>
            <span className="font-medium">{study.prev.title}</span>
          </Link>
        ) : (
          <span aria-hidden="true" className="hidden flex-1 sm:block" />
        )}
        {study.next ? (
          <Link
            href={`/work/${study.next.slug}`}
            className="studio-card flex min-h-11 flex-1 flex-col gap-0.5 px-4 py-3 no-underline transition-colors hover:border-accent/45 sm:text-end"
          >
            <span className="text-sm text-muted">{t('nextProject')}</span>
            <span className="font-medium">{study.next.title}</span>
          </Link>
        ) : (
          <span aria-hidden="true" className="hidden flex-1 sm:block" />
        )}
      </nav>

      <section
        id="contact"
        aria-labelledby="case-cta-heading"
        className="studio-card border-accent/35 p-6 sm:p-7"
      >
        <h2 id="case-cta-heading" className={SECTION_HEADING}>
          {t('ctaHeading')}
        </h2>
        <p className="mt-2 text-muted">{t('ctaBody')}</p>
        <div className="mt-4">
          <ContactLinks contact={contact} social={social} />
        </div>
        <Link
          href="/work"
          className="mt-4 inline-flex min-h-11 items-center font-medium underline-offset-4 hover:underline"
        >
          {t('backToWork')}
        </Link>
      </section>
    </article>
  )
}
