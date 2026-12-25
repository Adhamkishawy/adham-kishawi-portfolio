import { Link } from '@/i18n/navigation'
import type { PublicSkillGroup } from '@/lib/content/projects-mapper'
import { buildWorkHref } from '@/lib/work-filters'

/**
 * The Home `shelf` station: what he works with, set large like titles on a
 * shelf. Every name links to the work done with it (`/work?skill=…`), so it
 * works without scripts. No bars, no ratings (FR-016).
 */
export default function HomeSkills({ groups }: { groups: PublicSkillGroup[] }) {
  return (
    <ul className="flex list-none flex-col gap-9 p-0 sm:gap-11">
      {groups.map((group) => (
        <li key={group.slug} data-reveal-item>
          <h3 className="text-base font-medium text-muted">{group.name}</h3>
          <ul className="mt-1.5 flex list-none flex-wrap gap-x-7 gap-y-0.5 p-0">
            {group.skills.map((skill) => (
              <li key={skill.slug}>
                <Link href={buildWorkHref({ skill: skill.slug })} className="skill-title">
                  <bdi>{skill.name}</bdi>
                </Link>
              </li>
            ))}
          </ul>
        </li>
      ))}
    </ul>
  )
}
