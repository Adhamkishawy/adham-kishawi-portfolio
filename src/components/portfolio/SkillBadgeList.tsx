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
      className="inline-flex min-h-11 items-center text-lg font-medium text-ink underline decoration-transparent decoration-2 underline-offset-[0.3em] transition-colors duration-150 hover:text-accent hover:decoration-current"
    >
      <bdi>{skill.name}</bdi>
    </Link>
  )
}

type SkillBadgeListProps = {
  groups: PublicSkillGroup[]
}

/** The grouped skills on the Resume: one line per group, every skill a link. */
export default function SkillBadgeList({ groups }: SkillBadgeListProps) {
  return (
    <ul className="rule-list">
      {groups.map((group) => (
        <li
          key={group.slug}
          className="grid items-baseline gap-x-8 py-3 first:border-t-0 last:border-b-0 sm:grid-cols-[minmax(0,1fr)_minmax(0,2.4fr)]"
        >
          <h3 className="text-base font-medium text-muted">{group.name}</h3>
          <ul className="flex list-none flex-wrap gap-x-6 p-0">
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
