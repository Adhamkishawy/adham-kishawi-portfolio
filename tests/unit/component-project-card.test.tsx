// @vitest-environment jsdom
import { screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import ProjectCard from '@/components/portfolio/ProjectCard'
import type { PublicProjectCard } from '@/lib/content/projects-mapper'

import { cleanup, messages, renderServer } from './helpers/render-intl'

vi.mock('next-intl/server', async () => (await import('./helpers/render-intl')).nextIntlServerMock())
vi.mock('@/i18n/navigation', async () => (await import('./helpers/render-intl')).i18nNavigationMock())

afterEach(cleanup)

const project: PublicProjectCard = {
  slug: 'x',
  category: 'product',
  featured: true,
  title: 'Project X',
  summary: 'Summary',
  outcomeHeadline: 'Faster',
  year: '2025',
  skills: [{ slug: 'react', name: 'React' }],
  coverImage: { src: '/c.png', alt: 'Cover' },
}

describe('ProjectCard', () => {
  it.each(['en', 'ar'] as const)('links the title to the case study (%s)', async (locale) => {
    const t = messages[locale].work
    await renderServer(<ProjectCard project={project} locale={locale} />, { locale })
    expect(screen.getByRole('link', { name: 'Project X' }).getAttribute('href')).toBe('/work/x')
    expect(screen.getByRole('heading', { level: 2 })).toBeTruthy()
    expect(screen.getByText(t.categories.product)).toBeTruthy()
    expect(screen.getByText(t.readCaseStudy)).toBeTruthy()
    const image = screen.getByRole('img', { name: 'Cover' })
    expect(image.getAttribute('loading')).toBe('lazy')
    expect(image.parentElement!.getAttribute('dir')).toBe('ltr')
    expect(screen.getByRole('listitem').textContent).toBe('React')
    // One sentence: what came out of it, never both.
    expect(screen.getByText('Faster')).toBeTruthy()
    expect(screen.queryByText('Summary')).toBeNull()
  })

  it('says what it is while there is no result yet', async () => {
    await renderServer(<ProjectCard project={{ ...project, outcomeHeadline: '' }} locale="en" />)
    expect(screen.getByText('Summary')).toBeTruthy()
  })

  it('supports h3 and eager loading', async () => {
    await renderServer(<ProjectCard project={project} locale="en" headingLevel={3} eager />)
    expect(screen.getByRole('heading', { level: 3 })).toBeTruthy()
    expect(screen.getByRole('img').getAttribute('loading')).toBe('eager')
  })

  it('degrades cleanly without optional data', async () => {
    const bare = { ...project, coverImage: undefined, summary: '', outcomeHeadline: '', year: '', skills: [] }
    const { container } = await renderServer(<ProjectCard project={bare} locale="en" />)
    expect(screen.queryByRole('img')).toBeNull()
    expect(screen.queryByRole('list')).toBeNull()
    expect(container.querySelector('bdi')).toBeNull()
    // The sketched stand-in for a missing cover is decoration.
    expect(container.querySelector('.project-print-cover > div')!.getAttribute('aria-hidden')).toBe('true')
  })
})
