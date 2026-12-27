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
 * A project on the Work page (FR-004): one large sheet from his portfolio, the
 * picture bled to its edges and one sentence beside it. The sheets lie on each
 * other while the page scrolls, so one project is looked at at a time
 * (globals.css → `.work-prints`, `.project-print`).
 *
 * The title is the ONE link and its hit area covers the whole sheet, so the
 * accessible name is the title alone. The cover never mirrors in Arabic
 * (`dir="ltr"`). Server component: no client JS.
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
  // One sentence: what came out of it, or what it is while there is no result yet.
  const line = project.outcomeHeadline || project.summary

  return (
    <article data-project-card={project.slug} className="project-print group">
      {/* LTR so the art is never mirrored in Arabic. */}
      <div dir="ltr" className="project-print-cover">
        {project.coverImage ? (
          // eslint-disable-next-line @next/next/no-img-element -- CMS media URL, sized by CSS
          <img
            src={project.coverImage.src}
            alt={project.coverImage.alt}
            loading={eager ? 'eager' : 'lazy'}
            decoding="async"
          />
        ) : (
          // No cover yet: a quiet sketched browser window on paper, decorative only.
          <div
            aria-hidden="true"
            className="flex size-full items-center justify-center bg-[color-mix(in_srgb,var(--season-soft)_40%,var(--surface))] text-muted/40"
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

      <div className="project-print-text">
        <p className="project-print-kind">
          {t(`categories.${project.category}`)}
          {project.year ? (
            <>
              {' '}
              <BidiText text={project.year} />
            </>
          ) : null}
        </p>
        <Heading className="project-print-title">
          <Link href={href} data-card-link className="no-underline">
            {project.title}
          </Link>
        </Heading>
        {line ? <p className="project-print-line">{line}</p> : null}
        {/* Above the tools: the next sheet slides over the foot of this one. */}
        <span className="project-print-cta">{t('readCaseStudy')}</span>
        {project.skills.length > 0 ? (
          <ul className="project-print-skills">
            {project.skills.map((skill) => (
              <li key={skill.slug}>
                <bdi>{skill.name}</bdi>
              </li>
            ))}
          </ul>
        ) : null}
      </div>
    </article>
  )
}
