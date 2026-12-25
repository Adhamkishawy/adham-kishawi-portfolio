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
 * T035 (US1, FR-005): the zero-JS Work filters. Every filter is a real
 * `<Link href={buildWorkHref(...)}>` so the combinable category + skill state
 * lives entirely in the shareable URL and works with scripts disabled
 * (FR-003). Clicking an active one toggles that filter off while keeping the
 * other one; the "All" links clear one axis at a time.
 */
export default async function WorkFilterBar({ filters, skills, locale }: WorkFilterBarProps) {
  const t = await getTranslations({ locale, namespace: 'work' })

  return (
    <div className="border-y border-ink/15 py-4">
      <nav aria-label={t('filterCategoryLabel')}>
        <ul className="flex list-none flex-wrap gap-x-7 p-0 font-[family-name:var(--font-display)] text-xl">
          <li>
            <Link
              href={buildWorkHref({ skill: filters.skill })}
              aria-current={!filters.category ? 'true' : undefined}
              className="filter-link"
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
                  className="filter-link"
                >
                  {t(`categories.${category}`)}
                </Link>
              </li>
            )
          })}
        </ul>
      </nav>

      <nav aria-label={t('filterSkillLabel')}>
        <ul className="flex list-none flex-wrap gap-x-6 p-0 text-[0.9375rem]">
          <li>
            <Link
              href={buildWorkHref({ category: filters.category })}
              aria-current={!filters.skill ? 'true' : undefined}
              className="filter-link"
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
                  className="filter-link"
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
