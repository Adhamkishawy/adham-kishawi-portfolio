// @vitest-environment jsdom
import { screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { ContactReplyLink } from '@/components/admin/ContactReplyLink'

import { cleanup, renderIntl } from './helpers/render-intl'

const payload = vi.hoisted(() => ({ value: undefined as unknown, language: 'en' }))
vi.mock('@payloadcms/ui', () => ({
  useField: () => ({ value: payload.value }),
  useTranslation: () => ({ i18n: { language: payload.language } }),
}))

afterEach(cleanup)

describe('ContactReplyLink', () => {
  it.each([
    ['en', 'Reply to a@b.co'],
    ['ar', 'الرد على a@b.co'],
  ])('offers a mailto reply (%s)', (language, label) => {
    Object.assign(payload, { value: '  a@b.co ', language })
    renderIntl(<ContactReplyLink />)
    expect(screen.getByRole('link', { name: label }).getAttribute('href')).toBe('mailto:a@b.co')
  })

  it.each([undefined, '   ', 5])('renders nothing for %j', (value) => {
    payload.value = value
    renderIntl(<ContactReplyLink />)
    expect(screen.queryByRole('link')).toBeNull()
  })
})
