// @vitest-environment jsdom
import { screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import LanguageSwitch from '@/components/LanguageSwitch'

import { cleanup, messages, renderServer } from './helpers/render-intl'

vi.mock('next-intl/server', async () => (await import('./helpers/render-intl')).nextIntlServerMock())

afterEach(cleanup)

describe('LanguageSwitch', () => {
  it.each([
    ['en', 'ar', undefined, '/ar'],
    ['en', 'ar', '/work/x', '/ar/work/x'],
    ['ar', 'en', '/', '/en'],
    ['ar', 'en', '/about', '/en/about'],
  ] as const)('from %s links to %s keeping the path %s', async (locale, target, path, href) => {
    await renderServer(<LanguageSwitch locale={locale} path={path} />, { locale })
    const link = screen.getByRole('link', { name: messages[locale].common.switchLanguage.aria })
    expect(link.getAttribute('href')).toBe(href)
    expect(link.getAttribute('hreflang')).toBe(target)
    expect(link.getAttribute('lang')).toBe(target)
  })
})
