import BidiText from '@/components/portfolio/BidiText'
import { Link } from '@/i18n/navigation'
import type { PublicProjectCard } from '@/lib/content/projects-mapper'

interface FeaturedWorkProps {
  projects: PublicProjectCard[]
  exploreLabel: string
  categories: Record<string, string>
}

/**
 * The Home `monitor` station: the featured projects as large prints, one
 * under the other. While the visitor reads one, its cover also comes up on
 * the painted monitor of the room beside it (`data-project-cover`, read by
 * studio-day-runtime.ts → createProjectScreen).
 *
 * Server-rendered, no client code: every project is on the page, in reading
 * order, reachable by keyboard and without JavaScript. The title is the one
 * link; its hit area covers the whole print.
 */
export default function FeaturedWork({ projects, exploreLabel, categories }: FeaturedWorkProps) {
  if (projects.length === 0) return null

  return (
    <ul className="flex list-none flex-col gap-14 p-0 sm:gap-20">
      {projects.map((project) => (
        <li key={project.slug}>
          <article className="project-print group">
            {project.coverImage ? (
              <div dir="ltr" data-reveal-item className="project-print-cover">
                {/* eslint-disable-next-line @next/next/no-img-element -- static art, sized by CSS */}
                <img
                  src={project.coverImage.src}
                  alt={project.coverImage.alt}
                  data-project-cover=""
                  loading="lazy"
                  decoding="async"
                />
              </div>
            ) : null}

            <div data-reveal-item className="mt-5 sm:mt-6">
              <h3 className="project-print-title">
                <Link href={`/work/${project.slug}`}>{project.title}</Link>
              </h3>
              <p className="mt-2 max-w-[52ch] text-pretty text-base leading-relaxed text-muted sm:text-[1.0625rem]">
                {project.outcomeHeadline || project.summary}
              </p>
              {project.primaryMetric ? (
                <p className="mt-3 text-base text-ink">
                  <span className="font-[family-name:var(--font-display)] text-xl font-semibold">
                    <BidiText text={project.primaryMetric.value} />
                  </span>{' '}
                  {project.primaryMetric.label}
                </p>
              ) : null}
              <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm">
                <span aria-hidden="true" className="project-print-cta">
                  {exploreLabel}
                </span>
                <span className="text-muted">
                  {categories[project.category] ?? project.category}
                </span>
                {project.year ? (
                  <span className="text-muted tabular-nums">
                    <BidiText text={project.year} />
                  </span>
                ) : null}
              </div>
            </div>
          </article>
        </li>
      ))}
    </ul>
  )
}
