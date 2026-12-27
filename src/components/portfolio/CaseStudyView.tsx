import { ArrowLeft, ArrowRight } from 'lucide-react'
import { getTranslations } from 'next-intl/server'

import InkWords from '@/components/studio/InkWords'
import PageFinale from '@/components/studio/PageFinale'
import PageTitle from '@/components/studio/PageTitle'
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
}

const SECTION_HEADING = 'ledger-heading'

/**
 * T036 (US1, FR-007): the fixed, skimmable 9-part case-study template.
 *
 * 1. The facts in one line under the cover (stack, links, metrics).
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
    <div className="flex flex-col gap-1">
      <dt className="text-sm text-muted">{label}</dt>
      <dd className="text-lg leading-snug font-medium text-pretty">{value}</dd>
    </div>
  )

  return (
    <article className="page-flow pt-10 sm:pt-16">
      <span aria-hidden="true" className="page-veil" />
      <div className="case-opening">
      <header>
        <p className="mb-4">
          <Link href="/work" className="case-back">
            <ArrowLeft aria-hidden="true" className="size-[1.125rem] rtl:-scale-x-100" />
            {t('backToWork')}
          </Link>
        </p>
        <PageTitle title={study.title} className="case-title max-w-[18ch]" />
        <p className="mt-6 max-w-[40ch] text-xl leading-relaxed text-pretty text-muted">
          {study.outcomeHeadline}
        </p>
      </header>

      {/* The project's cover on his monitor, large: the first thing a visitor sees of
          the work itself (the same art as its card). Never mirrored in RTL. */}
      {study.coverImage ? (
        <figure className="max-lg:mt-10">
          <div dir="ltr" className="monitor-standing">
            {/* eslint-disable-next-line @next/next/no-img-element -- CMS media URL, sized by CSS */}
            <img
              src={study.coverImage.src}
              alt={study.coverImage.alt}
              decoding="async"
              fetchPriority="high"
            />
          </div>
          {coverTwin?.caption ? (
            <figcaption className="mt-3 max-w-[64ch] text-sm text-muted">{coverTwin.caption}</figcaption>
          ) : null}
        </figure>
      ) : null}
      </div>

      {/* 1. The facts */}
      <aside aria-labelledby="case-tldr-heading" className="paper paper-card">
        <h2 id="case-tldr-heading" className="sr-only">
          {t('tldrHeading')}
        </h2>
        <dl className="grid grid-cols-2 gap-x-10 gap-y-6 lg:grid-cols-3">
          {fact(t('categoryLabel'), tWork(`categories.${study.category}`))}
          {fact(study.isNda ? t('ndaLabel') : t('clientLabel'), study.clientOrContext)}
          {fact(t('yearLabel'), study.year)}
          {fact(t('durationLabel'), study.duration)}
          {fact(t('roleLabel'), study.role)}
          {fact(t('teamSizeLabel'), study.teamSize)}
        </dl>

        {study.skills.length > 0 ? (
          <div className="mt-7">
            <h3 className="text-sm text-muted">{t('stackLabel')}</h3>
            <ul className="mt-1 flex list-none flex-wrap gap-x-6 p-0">
              {study.skills.map((skill) => (
                <li key={skill.slug}>
                  <SkillChip skill={skill} />
                </li>
              ))}
            </ul>
          </div>
        ) : null}

        {study.liveUrl || study.repoUrl ? (
          <p className="mt-6 flex flex-wrap gap-x-6 gap-y-1">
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
          <div className="mt-7">
            <h3 className="text-sm text-muted">{t('metricsHeading')}</h3>
            <ul className="mt-2 flex list-none flex-wrap gap-x-8 gap-y-3 p-0">
              {study.metrics.map((metric, index) => (
                <li key={index} className="flex flex-col">
                  <BidiText
                    text={metric.value}
                    className="font-[family-name:var(--font-display)] text-4xl font-semibold tabular-nums text-accent"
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
      <section aria-labelledby="case-context-heading" className="ledger">
        <h2 id="case-context-heading" className={SECTION_HEADING}>
          <InkWords text={t('contextHeading')} />
        </h2>
        <Paragraphs text={study.contextProblem} className="ledger-body" />
      </section>

      {/* 3. My role incl. AI-assistance disclosure (required) */}
      <section aria-labelledby="case-role-heading" className="ledger">
        <h2 id="case-role-heading" className={SECTION_HEADING}>
          <InkWords text={t('roleHeading')} />
        </h2>
        <Paragraphs text={study.roleAndAi} className="ledger-body" />
      </section>

      {/* 4. Approach & key decisions (optional) */}
      {hasApproach ? (
        <section aria-labelledby="case-decisions-heading" className="ledger">
          <h2 id="case-decisions-heading" className={SECTION_HEADING}>
            <InkWords text={t('decisionsHeading')} />
          </h2>
          <div>
          {study.decisions.length > 0 ? (
            <ol className="rule-list">
              {study.decisions.map((decision, index) => (
                <li key={index} className="py-7 first:border-t-0 first:pt-0">
                  <h3 className="font-[family-name:var(--font-display)] text-2xl leading-snug font-semibold text-ink">{decision.decision}</h3>
                  <dl className="mt-3 flex max-w-[64ch] flex-col gap-3 leading-relaxed">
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
          </div>
        </section>
      ) : null}

      {/* 5. The hard part (optional) */}
      {hasHardPart ? (
        <section aria-labelledby="case-hard-part-heading" className="ledger">
          <h2 id="case-hard-part-heading" className={SECTION_HEADING}>
            <InkWords text={t('hardPartHeading')} />
          </h2>
          <div>
          {study.hardPart ? <Paragraphs text={study.hardPart} className="ledger-body" /> : null}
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
          </div>
        </section>
      ) : null}

      {/* 6. Outcome (required) */}
      <section aria-labelledby="case-outcome-heading" className="ledger">
        <h2 id="case-outcome-heading" className={SECTION_HEADING}>
          <InkWords text={t('outcomeHeading')} />
        </h2>
        <Paragraphs text={study.outcome} className="ledger-body" />
      </section>

      {/* 7. Learnings (optional) */}
      {study.learnings ? (
        <section aria-labelledby="case-learnings-heading" className="ledger">
          <h2 id="case-learnings-heading" className={SECTION_HEADING}>
            <InkWords text={t('learningsHeading')} />
          </h2>
          <Paragraphs text={study.learnings} className="ledger-body" />
        </section>
      ) : null}

      {/* 8. Annotated visuals (optional) */}
      {hasVisuals ? (
        <section aria-labelledby="case-visuals-heading">
          <h2 id="case-visuals-heading" className={SECTION_HEADING}>
            <InkWords text={t('visualsHeading')} />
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

      {/* 9. Prev / next published case study + contact */}
      <nav
        aria-label={t('backToWork')}
        className="case-steps"
      >
        {study.prev ? (
          <Link href={`/work/${study.prev.slug}`} className="case-step group">
            <span className="case-step-way">
              <ArrowLeft aria-hidden="true" className="size-[1.125rem] rtl:-scale-x-100" />
              {t('previousProject')}
            </span>
            <span className="case-step-title">{study.prev.title}</span>
          </Link>
        ) : (
          <Link href="/work" className="station-link text-lg">
            {t('backToWork')}
          </Link>
        )}
        {study.next ? (
          <Link href={`/work/${study.next.slug}`} className="case-step group sm:ms-auto sm:text-end">
            <span className="case-step-way sm:justify-end">
              {t('nextProject')}
              <ArrowRight aria-hidden="true" className="size-[1.125rem] rtl:-scale-x-100" />
            </span>
            <span className="case-step-title">{study.next.title}</span>
          </Link>
        ) : study.prev ? (
          <Link href="/work" className="station-link text-lg sm:ms-auto">
            {t('backToWork')}
          </Link>
        ) : null}
      </nav>

      <PageFinale
        id="contact"
        heading={t('ctaHeading')}
        promise={contact.responseTimePromise}
        email={contact.email}
        whatsappUrl={contact.whatsappUrl}
        locale={locale}
      />
    </article>
  )
}
