// @vitest-environment jsdom
import { act, fireEvent, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { TwoFactorView } from '@/components/admin/TwoFactorView'
import { twoFactorLang, twoFactorStrings } from '@/components/admin/two-factor-i18n'

import { cleanup, renderIntl, router } from './helpers/render-intl'

const ui = vi.hoisted(() => ({ language: 'en' }))
vi.mock('next/navigation', async () => (await import('./helpers/render-intl')).nextNavigationMock())
vi.mock('next/link', () => ({
  default: ({ href, children, ...props }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}))
vi.mock('@payloadcms/ui', () => ({ useTranslation: () => ({ i18n: { language: ui.language } }) }))
vi.mock('uqr', () => ({ renderSVG: (value: string) => `<svg data-qr="${value}"></svg>` }))

const t = twoFactorStrings.en
type Reply = { status?: number; body?: unknown; nonJson?: boolean }
let routes: Record<string, Reply | 'throw' | (Reply | 'throw')[]>
const fetchMock = vi.fn(async (url: string, _init?: RequestInit) => {
  const entry = routes[url.replace('/api/users/2fa/', '')]
  const route: Reply | 'throw' | undefined = Array.isArray(entry) ? entry.shift() : entry
  if (!route || route === 'throw') throw new Error('network')
  const { status = 200, body = {}, nonJson } = route
  return {
    ok: status < 400,
    status,
    json: async () => {
      if (nonJson) throw new Error('not json')
      return body
    },
  }
})

beforeEach(() => {
  ui.language = 'en'
  routes = {}
  vi.stubGlobal('fetch', fetchMock)
})
afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  vi.clearAllMocks()
})

const status = (over: object) => ({ body: { loggedIn: true, enabled: true, verified: false, mustReEnrol: false, ...over } })
const enrolment = { body: { secret: 'SECRET123', otpauthUrl: 'otpauth://totp/x' } }

async function mount() {
  await act(async () => {
    renderIntl(<TwoFactorView />)
  })
}
const click = async (name: string) => {
  await act(async () => {
    fireEvent.click(screen.getByRole('button', { name }))
  })
}
const type = (label: string, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } })
const heading = () => screen.getByRole('heading').textContent
const liveRegion = () => document.querySelector('[aria-live="polite"]')!.textContent

describe('two-factor i18n', () => {
  it('keeps key parity between languages', () => {
    expect(Object.keys(twoFactorStrings.ar).sort()).toEqual(Object.keys(twoFactorStrings.en).sort())
    for (const value of Object.values(twoFactorStrings.ar)) expect(value.length).toBeGreaterThan(0)
  })

  it.each([['ar', 'ar'], ['AR-EG', 'ar'], ['en', 'en'], ['fr', 'en'], [undefined, 'en'], [null, 'en']])(
    'maps %j to %s',
    (input, expected) => expect(twoFactorLang(input)).toBe(expected),
  )
})

describe('TwoFactorView', () => {
  it('shows the loading state until the status arrives', () => {
    fetchMock.mockReturnValueOnce(new Promise(() => {}))
    renderIntl(<TwoFactorView />)
    expect(screen.getByText(t.loading).getAttribute('aria-busy')).toBe('true')
  })

  it.each([
    ['status error', { status: 500, nonJson: true }],
    ['anonymous', status({ loggedIn: false })],
  ])('asks to sign in on %s', async (_name, reply) => {
    routes = { status: reply }
    await mount()
    expect(heading()).toBe(t.loggedOutTitle)
    expect(screen.getByRole('link', { name: t.goToLogin }).getAttribute('href')).toBe('/admin/login')
  })

  it('goes straight to the dashboard when already verified', async () => {
    routes = { status: status({ verified: true }) }
    await mount()
    expect(router.replace).toHaveBeenCalledWith('/admin')
  })

  it('verifies a TOTP code and renders RTL Arabic', async () => {
    ui.language = 'ar'
    routes = { status: status({}), verify: { body: {} } }
    await mount()
    const ar = twoFactorStrings.ar
    expect(document.querySelector('[dir="rtl"]')).not.toBeNull()
    const input = screen.getByLabelText(ar.codeLabel)
    expect(input.getAttribute('inputmode')).toBe('numeric')
    expect(input.getAttribute('autocomplete')).toBe('one-time-code')
    expect(document.activeElement).toBe(input)
    await click(ar.verifyButton) // empty code: nothing is sent
    expect(fetchMock).toHaveBeenCalledTimes(1)
    type(ar.codeLabel, '123456')
    await click(ar.verifyButton)
    const [url, init] = fetchMock.mock.calls[1]!
    expect(url).toBe('/api/users/2fa/verify')
    expect(init).toMatchObject({ method: 'POST', body: JSON.stringify({ code: '123456' }) })
    expect(router.replace).toHaveBeenCalledWith('/admin')
  })

  it('announces the server error and clears the code', async () => {
    routes = { status: status({}), verify: [{ status: 401, body: { message: { en: 'Nope', ar: 'لأ' } } }, { status: 401 }] }
    await mount()
    type(t.codeLabel, '000000')
    await click(t.verifyButton)
    expect(liveRegion()).toBe('Nope')
    expect((screen.getByLabelText(t.codeLabel) as HTMLInputElement).value).toBe('')
    type(t.codeLabel, '000001')
    await click(t.verifyButton)
    expect(liveRegion()).toBe(t.errorWrongCode)
  })

  // Was a bug: focus() ran while the input was still disabled; fixed by refocusing after render.
  it('returns focus to the code input after a wrong code', async () => {
    routes = { status: status({}), verify: { status: 401 } }
    await mount()
    type(t.codeLabel, '000000')
    screen.getByRole('button', { name: t.verifyButton }).focus()
    await click(t.verifyButton)
    expect(document.activeElement).toBe(screen.getByLabelText(t.codeLabel))
  })

  it('logs in with a backup code and offers re-enrolment', async () => {
    routes = { status: status({}), backup: { body: {} }, enrol: [{ status: 500 }, enrolment] }
    await mount()
    await click(t.useBackupInstead)
    expect(screen.getByLabelText(t.backupCodeLabel).getAttribute('autocomplete')).toBe('off')
    await click(t.useAppCodeInstead)
    await click(t.useBackupInstead)
    type(t.backupCodeLabel, 'A1B2C3D4E5')
    await click(t.backupVerifyButton)
    expect(heading()).toBe(t.mustReEnrolTitle)
    expect(screen.getByRole('link', { name: t.reEnrolSkip }).getAttribute('href')).toBe('/admin')
    await click(t.reEnrolButton)
    expect(liveRegion()).toBe(t.errorGeneric)
    await click(t.reEnrolButton)
    expect(screen.getByText('SECRET123')).toBeTruthy()
  })

  it('enrols: QR, confirm, backup codes once', async () => {
    routes = {
      status: status({ enabled: false }),
      enrol: enrolment,
      confirm: ['throw', { body: { backupCodes: ['AAA', 'BBB'] } }],
    }
    await mount()
    expect(heading()).toBe(t.setUpTitle)
    expect(document.querySelector('[data-qr="otpauth://totp/x"]')).not.toBeNull()
    expect(screen.getByText('SECRET123')).toBeTruthy()
    type(t.setUpCodeLabel, '123456')
    await click(t.setUpConfirmButton)
    expect(liveRegion()).toBe(t.errorGeneric)
    type(t.setUpCodeLabel, '123456')
    await click(t.setUpConfirmButton)
    expect(screen.getAllByRole('listitem').map((li) => li.textContent)).toEqual(['AAA', 'BBB'])
    await click(t.backupCodesSavedButton)
    expect(router.replace).toHaveBeenCalledWith('/admin')
  })

  // Was a bug: a failed first enrolment stayed on "loading" with no error.
  it('shows the error when the initial enrolment fails', async () => {
    routes = { status: status({ enabled: false }), enrol: { status: 500 } }
    await mount()
    expect(screen.queryByText(t.errorGeneric)).not.toBeNull()
  })
})
