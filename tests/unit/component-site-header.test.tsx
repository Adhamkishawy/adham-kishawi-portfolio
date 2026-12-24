// @vitest-environment jsdom
import { screen, within } from '@testing-library/react'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'

import SiteHeader from '@/components/SiteHeader'
import { getPublicSettingsSafe } from '@/lib/settings'

import { cleanup, messages, renderServer, stubMatchMedia } from './helpers/render-intl'

vi.mock('next-intl/server', async () => (await import('./helpers/render-intl')).nextIntlServerMock())
vi.mock('@/i18n/navigation', async () => (await import('./helpers/render-intl')).i18nNavigationMock())
vi.mock('@/lib/settings', () => ({ getPublicSettingsSafe: vi.fn(async () => ({ activeSeason: 'winter' })) }))
vi.mock('@/components/studio/SeasonalFrostFrame', () => ({
  default: ({ season, children }: { season: string; children: React.ReactNode }) => (
    <div data-testid="frost" data-season={season}>
      {children}
    </div>
  ),
}))
vi.mock('rough-notation', () => ({ annotate: () => ({ show: vi.fn(), remove: vi.fn() }) }))

beforeAll(() => stubMatchMedia())
afterEach(() => {
  cleanup()
  vi.clearAllMocks()
})

describe('SiteHeader', () => {
  it.each(['en', 'ar'] as const)('has skip link, brand, nav and controls (%s)', async (locale) => {
    const m = messages[locale]
    await renderServer(<SiteHeader locale={locale} name="Adham" path="/about?x=1" />, { locale })
    expect(screen.getByRole('link', { name: m.common.skipToContent }).getAttribute('href')).toBe('#main')
    expect(screen.getByRole('link', { name: `AK — Adham — ${m.nav.home}` }).getAttribute('href')).toBe('/')
    const nav = screen.getByRole('navigation', { name: m.nav.label })
    expect(within(nav).getAllByRole('link').map((a) => a.getAttribute('href'))).toEqual([
      '/work', '/about', '/services', '/resume',
    ])
    expect(within(nav).getByRole('link', { name: m.nav.about }).getAttribute('aria-current')).toBe('page')
    expect(screen.getByRole('button', { name: m.appearance.lamp })).toBeTruthy()
    expect(screen.getByRole('button', { name: m.nav.menuOpen })).toBeTruthy()
    expect(screen.getByRole('link', { name: m.nav.contact }).getAttribute('aria-current')).toBeNull()
    expect(screen.getByTestId('frost').dataset.season).toBe('winter')
  })

  it('marks Contact current, uses an explicit season and hides the dial when off', async () => {
    await renderServer(
      <SiteHeader locale="en" name="Adham" path="/contact" season="autumn" ambientEffects="off" />,
    )
    expect(screen.getByRole('link', { name: 'Contact' }).getAttribute('aria-current')).toBe('page')
    expect(screen.getByTestId('frost').dataset.season).toBe('autumn')
    expect(screen.queryByRole('button', { name: 'Ambient motion' })).toBeNull()
    expect(getPublicSettingsSafe).not.toHaveBeenCalled()
  })

  it('falls back to the default season when settings are unavailable', async () => {
    vi.mocked(getPublicSettingsSafe).mockResolvedValueOnce(null as never)
    await renderServer(<SiteHeader locale="en" name="Adham" />)
    expect(screen.getByTestId('frost').dataset.season).toBe('default')
  })
})
