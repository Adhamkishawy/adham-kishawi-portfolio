import { Link } from '@/i18n/navigation'
import type { PublicSkillBadge, PublicSkillGroup } from '@/lib/content/projects-mapper'
import { buildWorkHref } from '@/lib/work-filters'

/**
 * T034 (US1, FR-016): skills are plain named chips — no percentage bars, no
 * proficiency meters, anywhere. Every chip is a real link to
 * `/work?skill=<slug>` so it works without scripts.
 */
export function SkillChip({ skill }: { skill: PublicSkillBadge }) {
  return (
    <Link
      href={buildWorkHref({ skill: skill.slug })}
      className="inline-flex min-h-10 items-center rounded-full border border-ink-line/20 bg-surface px-3.5 text-sm font-medium text-ink shadow-[1px_2px_0_color-mix(in_srgb,var(--ink-line)_10%,transparent)] transition-all duration-150 hover:-translate-y-0.5 hover:border-accent hover:text-accent"
    >
      <bdi>{skill.name}</bdi>
    </Link>
  )
}

type SkillBadgeListProps = {
  groups: PublicSkillGroup[]
}

/** The grouped skills summary (Home `#skills`): open-wall studio column bento. */
export default function SkillBadgeList({ groups }: SkillBadgeListProps) {
  return (
    <ul className="grid list-none gap-5 p-0 sm:grid-cols-2 lg:grid-cols-3">
      {groups.map((group) => (
        <li
          key={group.slug}
          data-reveal-item
          className="studio-card flex flex-col gap-3 p-5"
        >
          <h3 className="font-[family-name:var(--font-display)] text-sm font-semibold tracking-wide text-accent">
            {group.name}
          </h3>
          <ul className="flex list-none flex-wrap gap-2 p-0">
            {group.skills.map((skill) => (
              <li key={skill.slug}>
                <SkillChip skill={skill} />
              </li>
            ))}
          </ul>
        </li>
      ))}
    </ul>
  )
}
