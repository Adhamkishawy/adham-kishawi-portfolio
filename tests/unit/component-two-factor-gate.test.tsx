// @vitest-environment jsdom
import { act, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { TwoFactorGate } from '@/components/admin/TwoFactorGate'

import { cleanup, renderIntl, router, setPathname } from './helpers/render-intl'

vi.mock('next/navigation', async () => (await import('./helpers/render-intl')).nextNavigationMock())

const fetchMock = vi.fn()
const reply = (body: unknown, ok = true) => ({ ok, json: async () => body })

beforeEach(() => vi.stubGlobal('fetch', fetchMock))
afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  vi.clearAllMocks()
})

async function mount(path: string) {
  setPathname(path)
  await act(async () => {
    renderIntl(
      <TwoFactorGate>
        <p>child</p>
      </TwoFactorGate>,
    )
  })
}

describe('TwoFactorGate', () => {
  it('sends an unverified session to the second step', async () => {
    fetchMock.mockResolvedValue(reply({ loggedIn: true, verified: false }))
    await mount('/admin/collections/users')
    expect(screen.getByText('child')).toBeTruthy()
    expect(fetchMock).toHaveBeenCalledWith('/api/users/2fa/status', { credentials: 'same-origin' })
    expect(router.replace).toHaveBeenCalledWith('/admin/two-factor')
  })

  it.each([
    reply({ loggedIn: true, verified: true }),
    reply({ loggedIn: false, verified: false }),
    reply({ loggedIn: true, verified: false }, false),
  ])('does not redirect %#', async (response) => {
    fetchMock.mockResolvedValue(response)
    await mount('/collections')
    expect(router.replace).not.toHaveBeenCalled()
  })

  it('survives a failed request', async () => {
    fetchMock.mockRejectedValue(new Error('offline'))
    await mount('/admin')
    expect(router.replace).not.toHaveBeenCalled()
  })

  it.each(['/admin/login', '/admin/logout', '/admin/forgot', '/admin/reset/abc', '/admin/two-factor', ''])(
    'never gates %j',
    async (path) => {
      await mount(path)
      expect(fetchMock).not.toHaveBeenCalled()
    },
  )

  it('ignores a reply that lands after unmount, and renders nothing without children', async () => {
    let resolve!: (value: unknown) => void
    fetchMock.mockReturnValue(new Promise((r) => (resolve = r)))
    setPathname('/admin')
    const view = renderIntl(<TwoFactorGate />)
    view.unmount()
    await act(async () => resolve(reply({ loggedIn: true, verified: false })))
    expect(router.replace).not.toHaveBeenCalled()
  })
})
