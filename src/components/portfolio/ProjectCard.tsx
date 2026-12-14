import { getTranslations } from 'next-intl/server'

import { Link } from '@/i18n/navigation'
import type { Locale } from '@/i18n/routing'
import type { PublicProjectCard as PublicProjectCardType } from '@/lib/content/projects-mapper'

import BidiText from './BidiText'
import { SkillChip } from './SkillBadgeList'

type ProjectCardProps = {
  project: PublicProjectCardType
  locale: Locale
  /**
   * Heading level for the title: `h3` inside an `h2` section (Home featured,
   * default) or `h2` directly under the Work page `h1` (FR-024 heading
   * hierarchy).
   */
  headingLevel?: 2 | 3
}

/**
 * T035 (US1, FR-004): one project card — category (+ optional featured badge),
 * year, title, summary, one-line outcome, the optional primary metric
 * (`<BdiText>` keeps mixed-direction values readable in Arabic) and clickable
 * skill chips that pre-filter `/work?skill=<slug>` (FR-016).
 */
export default async function ProjectCard({
  project,
  locale,
  headingLevel = 3,
}: ProjectCardProps) {
  const t = await getTranslations({ locale, namespace: 'work' })
  const Heading = (headingLevel === 2 ? 'h2' : 'h3') as 'h2' | 'h3'

  return (
    <article className="studio-card flex h-full flex-col gap-3 p-5 wrap-anywhere">
      <p className="flex flex-wrap items-center gap-2 text-sm">
        <span className="rounded-full bg-accent/15 px-2.5 py-0.5 font-medium text-accent">
          {t(`categories.${project.category}`)}
        </span>
        {project.featured ? (
          <span className="rounded-full border border-accent/65 px-2.5 py-0.5 font-medium text-accent">
            {t('featuredBadge')}
          </span>
        ) : null}
        {project.year ? (
          <span dir="ltr" className="ms-auto font-medium text-muted">
            <BidiText text={project.year} />
          </span>
        ) : null}
      </p>

      <Heading className="font-[family-name:var(--font-display)] text-pretty text-xl font-medium">
        <Link href={`/work/${project.slug}`} className="underline-offset-4 hover:underline">
          {project.title}
        </Link>
      </Heading>

      <p className="leading-relaxed">{project.summary}</p>
      <p className="text-muted">{project.outcomeHeadline}</p>

      {project.primaryMetric ? (
        <p className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
          <BidiText text={project.primaryMetric.value} className="font-semibold text-accent" />
          <span className="text-muted">{project.primaryMetric.label}</span>
        </p>
      ) : null}

      {project.skills.length > 0 ? (
        <ul className="mt-1 flex list-none flex-wrap gap-2 p-0">
          {project.skills.map((skill) => (
            <li key={skill.slug}>
              <SkillChip skill={skill} />
            </li>
          ))}
        </ul>
      ) : null}

      <Link
        href={`/work/${project.slug}`}
        className="mt-auto inline-flex min-h-11 items-center pt-2 font-medium underline-offset-4 hover:underline"
      >
        {t('readCaseStudy')}
      </Link>
    </article>
  )
}
