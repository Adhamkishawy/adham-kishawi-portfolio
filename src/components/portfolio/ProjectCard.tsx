import { getTranslations } from 'next-intl/server'

import { Link } from '@/i18n/navigation'
import type { Locale } from '@/i18n/routing'
import type { PublicProjectCard as PublicProjectCardType } from '@/lib/content/projects-mapper'

import type { AmbientEffectsLevel, SeasonId } from '@/lib/seasons'

import SeasonalFrostFrame from '../studio/SeasonalFrostFrame'
import BidiText from './BidiText'
import { SkillChip } from './SkillBadgeList'

function deterministicSeedFromSlug(slug: string): number {
  let hash = 7
  for (let i = 0; i < slug.length; i += 1) {
    hash = (hash * 31 + slug.charCodeAt(i)) >>> 0
  }
  return (hash % 97) + 3
}

type ProjectCardProps = {
  project: PublicProjectCardType
  locale: Locale
  season?: SeasonId
  ambientEffects?: AmbientEffectsLevel
  enableWebglFrost?: boolean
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
  season = 'default',
  ambientEffects = 'subtle',
  enableWebglFrost = true,
  headingLevel = 3,
}: ProjectCardProps) {
  const t = await getTranslations({ locale, namespace: 'work' })
  const Heading = (headingLevel === 2 ? 'h2' : 'h3') as 'h2' | 'h3'
  const isWinter = season === 'winter'

  return (
    <SeasonalFrostFrame
      season={season}
      ambientEffects={ambientEffects}
      coverage={0.38}
      blur={1.6}
      seed={deterministicSeedFromSlug(project.slug)}
      sparkle={0.55}
      snowCap
      enableWebgl={enableWebglFrost}
      className="h-full rounded-[0.875rem]"
    >
      <article
        data-has-snowcap={isWinter ? '' : undefined}
        className="studio-card flex h-full flex-col gap-3 p-5 wrap-anywhere"
      >
        {project.coverImage ? (
          <div
            dir="ltr"
            className="aspect-[16/10] w-full overflow-hidden rounded-lg border border-ink/15 bg-bg"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={project.coverImage.src}
              alt={project.coverImage.alt}
              loading="lazy"
              decoding="async"
              className="h-full w-full object-cover"
            />
          </div>
        ) : null}

      <p className="flex flex-wrap items-center gap-2 text-xs">
        <span className="rounded-md border border-ink/15 bg-bg/80 px-2.5 py-0.5 font-medium text-ink">
          {t(`categories.${project.category}`)}
        </span>
        {project.featured ? (
          <span className="rounded-md border border-accent/35 bg-accent/8 px-2.5 py-0.5 font-medium text-accent">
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
        className="group/link mt-auto inline-flex min-h-11 items-center gap-1.5 pt-3 font-medium underline-offset-4 hover:underline"
      >
        <span>{t('readCaseStudy')}</span>
        <svg
          aria-hidden="true"
          viewBox="0 0 16 16"
          width="15"
          height="15"
          className="shrink-0 transition-transform group-hover/link:translate-x-0.5 rtl:rotate-180 rtl:group-hover/link:-translate-x-0.5"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M3.5 8h9M9 4.5 12.5 8 9 11.5" />
        </svg>
      </Link>
      </article>
    </SeasonalFrostFrame>
  )
}
