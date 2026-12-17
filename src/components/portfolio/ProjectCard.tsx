import { getTranslations } from 'next-intl/server'

import { Link } from '@/i18n/navigation'
import type { Locale } from '@/i18n/routing'
import type { PublicProjectCard as PublicProjectCardType } from '@/lib/content/projects-mapper'

import BidiText from './BidiText'

type ProjectCardProps = {
  project: PublicProjectCardType
  locale: Locale
  /**
   * Heading level for the title: `h2` directly under the Work page `h1`
   * (default, FR-024 heading hierarchy) or `h3` inside an `h2` section.
   */
  headingLevel?: 2 | 3
  /** Above-the-fold cards load their screenshot eagerly (LCP). */
  eager?: boolean
}

/**
 * Work index card (FR-004), redesigned 2026-12-16 (Feature 007 polish): the
 * screenshot sits CLEAN on top — no overlay, fixed 16:10 frame,
 * `object-fit: cover`, never mirrored (`dir="ltr"` frame) — and every word sits
 * below it on the paper card surface: category + year chips, the full title
 * (wraps, never truncated), the summary, the one-line outcome, the stack tags
 * and a visible "Read the case study" affordance.
 *
 * The whole card is ONE link: the title anchor stretches over the card with
 * `::after`, so the accessible name is the title alone and the card shows the
 * focus ring (`:has(:focus-visible)`). Stack tags are plain text here (FR-016
 * only requires skill links on Home, Resume and the Case Study).
 *
 * Wide cards (the lone last card at 2 columns, or a single project) switch to a
 * side-by-side layout through the `@container/card` set on the grid item.
 *
 * Server component: no client JS.
 */
export default async function ProjectCard({
  project,
  locale,
  headingLevel = 2,
  eager = false,
}: ProjectCardProps) {
  const t = await getTranslations({ locale, namespace: 'work' })
  const Heading = (headingLevel === 3 ? 'h3' : 'h2') as 'h2' | 'h3'
  const href = `/work/${project.slug}`

  return (
    <article
      data-project-card={project.slug}
      className="studio-card group/card flex h-full flex-col overflow-hidden wrap-anywhere has-[[data-card-link]:focus-visible]:outline-2 has-[[data-card-link]:focus-visible]:outline-offset-4 has-[[data-card-link]:focus-visible]:outline-accent @2xl/card:flex-row"
    >
      {/* Screenshot frame: LTR so the art is never mirrored in Arabic. */}
      <div
        dir="ltr"
        className="relative aspect-[16/10] w-full shrink-0 overflow-hidden border-b border-ink-line/12 bg-bg @2xl/card:w-[56%] @2xl/card:self-stretch @2xl/card:border-e @2xl/card:border-b-0"
      >
        {project.coverImage ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={project.coverImage.src}
            alt={project.coverImage.alt}
            loading={eager ? 'eager' : 'lazy'}
            decoding="async"
            className="size-full object-cover object-top transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover/card:scale-[1.025] motion-reduce:transition-none motion-reduce:group-hover/card:scale-100"
          />
        ) : (
          // No cover yet: a quiet sketched browser window on paper, decorative only.
          <div
            aria-hidden="true"
            className="studio-paper-grain flex size-full items-center justify-center bg-[color-mix(in_srgb,var(--season-soft)_40%,var(--surface))] text-muted/40"
          >
            <svg
              viewBox="0 0 160 100"
              className="w-[46%]"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <rect x="3" y="3" width="154" height="94" rx="9" />
              <path d="M3 21h154" />
              <circle cx="15" cy="12" r="2.4" />
              <circle cx="24" cy="12" r="2.4" />
              <circle cx="33" cy="12" r="2.4" />
              <path d="M18 40h62M18 52h44M18 74h28" />
              <rect x="96" y="34" width="46" height="46" rx="5" />
            </svg>
          </div>
        )}
      </div>

      <div className="flex flex-1 flex-col gap-3 p-5 sm:p-6 @2xl/card:justify-center">
        <p className="flex flex-wrap items-center gap-2 text-xs font-medium">
          <span className="inline-flex items-center rounded-full border border-ink-line/20 bg-bg px-2.5 py-1 text-ink">
            {t(`categories.${project.category}`)}
          </span>
          {project.year ? (
            <span className="inline-flex items-center rounded-full border border-ink-line/20 px-2.5 py-1 text-muted">
              <BidiText text={project.year} />
            </span>
          ) : null}
        </p>

        <Heading className="font-[family-name:var(--font-display)] text-xl leading-snug font-semibold text-pretty text-ink sm:text-[1.375rem]">
          <Link
            href={href}
            data-card-link
            className="text-ink no-underline outline-hidden transition-colors after:absolute after:inset-0 after:z-[1] after:content-[''] group-hover/card:text-accent"
          >
            {project.title}
          </Link>
        </Heading>

        {project.summary ? <p className="leading-relaxed text-ink/85">{project.summary}</p> : null}

        {project.outcomeHeadline ? (
          <p className="flex gap-2 text-sm leading-relaxed text-muted">
            <span
              aria-hidden="true"
              className="mt-[0.6em] size-1.5 shrink-0 rounded-full bg-accent"
            />
            <span>{project.outcomeHeadline}</span>
          </p>
        ) : null}

        {project.skills.length > 0 ? (
          <ul className="flex list-none flex-wrap gap-1.5 p-0">
            {project.skills.map((skill) => (
              <li
                key={skill.slug}
                className="rounded-md bg-ink/6 px-2 py-0.5 text-xs font-medium text-muted"
              >
                <bdi>{skill.name}</bdi>
              </li>
            ))}
          </ul>
        ) : null}

        <span className="mt-auto inline-flex items-center gap-1.5 pt-2 text-sm font-semibold text-accent">
          <span className="underline-offset-4 group-hover/card:underline">{t('readCaseStudy')}</span>
          <svg
            aria-hidden="true"
            viewBox="0 0 16 16"
            width="15"
            height="15"
            className="shrink-0 transition-transform group-hover/card:translate-x-0.5 motion-reduce:transition-none rtl:rotate-180 rtl:group-hover/card:-translate-x-0.5"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M3.5 8h9M9 4.5 12.5 8 9 11.5" />
          </svg>
        </span>
      </div>
    </article>
  )
}
