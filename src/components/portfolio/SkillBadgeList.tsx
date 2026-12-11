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
      className="inline-flex min-h-11 items-center rounded-full border border-muted/50 bg-surface px-3 text-sm text-ink underline-offset-4 hover:underline"
    >
      {skill.name}
    </Link>
  )
}

type SkillBadgeListProps = {
  groups: PublicSkillGroup[]
}

/** The grouped skills summary (Home `#skills`): group name, then skill chips. */
export default function SkillBadgeList({ groups }: SkillBadgeListProps) {
  return (
    <ul className="flex list-none flex-col gap-5 p-0">
      {groups.map((group) => (
        <li key={group.slug}>
          <h3 className="text-sm font-semibold tracking-wide text-muted">{group.name}</h3>
          <ul className="mt-2 flex list-none flex-wrap gap-2 p-0">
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
