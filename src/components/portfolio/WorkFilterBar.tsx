import { getTranslations } from 'next-intl/server'

import { Link } from '@/i18n/navigation'
import type { Locale } from '@/i18n/routing'
import type { PublicSkillBadge } from '@/lib/content/projects-mapper'
import { buildWorkHref, type ProjectCategory, type WorkFilters } from '@/lib/work-filters'

type WorkFilterBarProps = {
  filters: WorkFilters
  /** The flat published skill list (group order, then skill order). */
  skills: PublicSkillBadge[]
  locale: Locale
}

const PROJECT_CATEGORIES: readonly ProjectCategory[] = ['client', 'product', 'open-source']

/**
 * T035 (US1, FR-005): the zero-JS Work filters. Every chip is a real
 * `<Link href={buildWorkHref(...)}>` so the combinable category + skill state
 * lives entirely in the shareable URL and works with scripts disabled
 * (FR-003). Clicking an active chip toggles that filter off while keeping the
 * other one; the "All" links clear one axis at a time.
 */
export default async function WorkFilterBar({ filters, skills, locale }: WorkFilterBarProps) {
  const t = await getTranslations({ locale, namespace: 'work' })

  const chip = (active: boolean): string =>
    active
      ? 'inline-flex min-h-11 items-center rounded-full border border-accent bg-accent px-3.5 text-sm font-semibold text-on-accent underline-offset-4'
      : 'inline-flex min-h-11 items-center rounded-full border border-ink/25 bg-surface px-3.5 text-sm font-medium text-ink underline-offset-4 hover:border-accent hover:underline'

  return (
    <div className="studio-card flex flex-col gap-3.5 p-4 sm:p-5">
      <nav aria-label={t('filterCategoryLabel')}>
        <ul className="flex list-none flex-wrap gap-2 p-0">
          <li>
            <Link
              href={buildWorkHref({ skill: filters.skill })}
              aria-current={!filters.category ? 'true' : undefined}
              className={chip(!filters.category)}
            >
              {t('allCategories')}
            </Link>
          </li>
          {PROJECT_CATEGORIES.map((category) => {
            const active = filters.category === category
            return (
              <li key={category}>
                <Link
                  href={buildWorkHref({
                    category: active ? undefined : category,
                    skill: filters.skill,
                  })}
                  aria-current={active ? 'true' : undefined}
                  className={chip(active)}
                >
                  {t(`categories.${category}`)}
                </Link>
              </li>
            )
          })}
        </ul>
      </nav>

      <nav aria-label={t('filterSkillLabel')}>
        <ul className="flex list-none flex-wrap gap-2 p-0">
          <li>
            <Link
              href={buildWorkHref({ category: filters.category })}
              aria-current={!filters.skill ? 'true' : undefined}
              className={chip(!filters.skill)}
            >
              {t('allSkills')}
            </Link>
          </li>
          {skills.map((skill) => {
            const active = filters.skill === skill.slug
            return (
              <li key={skill.slug}>
                <Link
                  href={buildWorkHref({
                    category: filters.category,
                    skill: active ? undefined : skill.slug,
                  })}
                  aria-current={active ? 'true' : undefined}
                  className={chip(active)}
                >
                  <bdi>{skill.name}</bdi>
                </Link>
              </li>
            )
          })}
        </ul>
      </nav>
    </div>
  )
}
