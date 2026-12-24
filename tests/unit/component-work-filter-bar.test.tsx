// @vitest-environment jsdom
import { screen, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import WorkFilterBar from '@/components/portfolio/WorkFilterBar'

import { cleanup, messages, renderServer } from './helpers/render-intl'

vi.mock('next-intl/server', async () => (await import('./helpers/render-intl')).nextIntlServerMock())
vi.mock('@/i18n/navigation', async () => (await import('./helpers/render-intl')).i18nNavigationMock())

afterEach(cleanup)

const skills = [{ slug: 'react', name: 'React' }, { slug: 'go', name: 'Go' }]

describe('WorkFilterBar', () => {
  it.each(['en', 'ar'] as const)('marks "All" current with no filters (%s)', async (locale) => {
    const t = messages[locale].work
    await renderServer(<WorkFilterBar filters={{}} skills={skills} locale={locale} />, { locale })
    const categories = screen.getByRole('navigation', { name: t.filterCategoryLabel })
    const skillNav = screen.getByRole('navigation', { name: t.filterSkillLabel })
    expect(within(categories).getByRole('link', { name: t.allCategories }).getAttribute('aria-current')).toBe('true')
    expect(within(categories).getByRole('link', { name: t.categories.client }).getAttribute('href')).toBe('/work?category=client')
    expect(within(skillNav).getByRole('link', { name: t.allSkills }).getAttribute('href')).toBe('/work')
  })

  it('combines filters and toggles the active one off', async () => {
    const t = messages.en.work
    await renderServer(<WorkFilterBar filters={{ category: 'client', skill: 'react' }} skills={skills} locale="en" />)
    const href = (name: string) => screen.getByRole('link', { name }).getAttribute('href')
    expect(href(t.categories.client)).toBe('/work?skill=react')
    expect(href(t.categories.product)).toBe('/work?category=product&skill=react')
    expect(href('React')).toBe('/work?category=client')
    expect(href('Go')).toBe('/work?category=client&skill=go')
    expect(href(t.allCategories)).toBe('/work?skill=react')
    expect(href(t.allSkills)).toBe('/work?category=client')
    expect(screen.getByRole('link', { name: 'React' }).getAttribute('aria-current')).toBe('true')
    expect(screen.getByRole('link', { name: t.allSkills }).getAttribute('aria-current')).toBeNull()
  })
})
