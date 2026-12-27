// @vitest-environment jsdom
import { existsSync } from 'node:fs'
import { join } from 'node:path'

import { screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'

import ProcessList from '@/components/portfolio/ProcessList'

import { cleanup, renderIntl } from './helpers/render-intl'

afterEach(cleanup)

describe('ProcessList', () => {
  it('renders an ordered list with decorative numbers in the digits of the page', () => {
    renderIntl(
      <ProcessList steps={[{ stepNumber: 1, title: 'Talk', description: 'D' }, { stepNumber: 2, title: 'Build', description: 'E' }]} locale="ar" />,
      { locale: 'ar' },
    )
    expect(screen.getByRole('list').tagName).toBe('OL')
    expect(screen.getAllByRole('heading', { level: 3 }).map((h) => h.textContent)).toEqual(['Talk', 'Build'])
    expect(screen.getByText('1').closest('[aria-hidden="true"]')).not.toBeNull()
  })

  it('pins a drawing beside each step it has one for, as decoration', () => {
    const { container } = renderIntl(
      <ProcessList
        steps={Array.from({ length: 6 }, (_, i) => ({ stepNumber: i + 1, title: `S${i}`, description: 'D' }))}
        locale="en"
      />,
    )
    const sketches = Array.from(container.querySelectorAll('img'))
    expect(sketches.length).toBeGreaterThan(0)
    sketches.forEach((img, i) => {
      expect(img.getAttribute('alt')).toBe('')
      expect(existsSync(join(process.cwd(), 'public', `studio/scene/step-${i + 1}.webp`))).toBe(true)
      expect(img.getAttribute('src')).toBe(`/studio/scene/step-${i + 1}.webp`)
    })
    // Drawn when the list comes into view (InkPointer).
    expect(screen.getByRole('list').dataset.ink).toBe('')
  })

  it('renders nothing when empty', () => {
    renderIntl(<ProcessList steps={[]} locale="en" />)
    expect(screen.queryByRole('list')).toBeNull()
  })
})
