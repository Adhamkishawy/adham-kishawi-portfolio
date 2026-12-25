// @vitest-environment jsdom
import { act, fireEvent, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import ContactForm, { type ContactFormLabels } from '@/components/contact/ContactForm'
import { submitContactMessage, type ContactActionResult } from '@/lib/contact/action'

import { cleanup, renderIntl } from './helpers/render-intl'

vi.mock('@/lib/contact/action', () => ({ submitContactMessage: vi.fn() }))

const labels: ContactFormLabels = {
  name: 'Name',
  namePlaceholder: 'Your name',
  email: 'Email',
  emailPlaceholder: 'you@example.com',
  company: 'Company',
  companyPlaceholder: 'Co',
  intent: 'Reason',
  intentPlaceholder: 'Choose…',
  intentOptions: [
    { value: 'hiring', label: 'Hiring' },
    { value: 'other', label: 'Other' },
  ],
  message: 'Message',
  messagePlaceholder: 'Say hi',
  counterTemplate: '{count} / {max}',
  submit: 'Send',
  submitting: 'Sending…',
  errors: { name: 'L-name', email: 'L-email', company: 'L-co', intent: 'L-intent', message: 'L-msg' },
  states: {
    success: 'Sent!',
    successWhatsapp: 'Or ping me:',
    whatsappLabel: 'WhatsApp',
    rateLimited: 'Try after {time}',
    verification: 'Verify failed',
    unavailable: 'Unavailable',
    noJs: 'Needs JavaScript',
  },
}

const turnstile = { render: vi.fn(() => 'w1'), reset: vi.fn() }

beforeEach(() => {
  window.turnstile = turnstile
})
afterEach(() => {
  cleanup()
  delete window.turnstile
  document.head.innerHTML = ''
  vi.useRealTimers()
  vi.clearAllMocks()
})

async function mount(initial = { message: '', intent: '' }) {
  let view!: ReturnType<typeof renderIntl>
  await act(async () => {
    view = renderIntl(
      <ContactForm locale="en" responsePromise="Within 24h" labels={labels} siteKey="key" initial={initial} />,
    )
  })
  return view
}
const field = (label: string) => screen.getByLabelText(label) as HTMLInputElement
const type = (label: string, value: string) => fireEvent.change(field(label), { target: { value } })
const submit = async (result: ContactActionResult) => {
  vi.mocked(submitContactMessage).mockResolvedValueOnce(result)
  await act(async () => {
    fireEvent.click(screen.getByRole('button', { name: 'Send' }))
  })
}
const fill = () => {
  type('Name', 'Sara')
  type('Email', 'sara@example.com')
  type('Company', 'Acme')
  type('Reason', 'hiring')
  type('Message', 'Hello')
}

describe('ContactForm', () => {
  it('renders labelled fields, hidden honeypot and Turnstile', async () => {
    const { container } = await mount({ message: 'Prefilled', intent: 'other' })
    expect(field('Message').value).toBe('Prefilled')
    expect(field('Reason').value).toBe('other')
    expect(field('website').tabIndex).toBe(-1)
    expect(field('website').closest('[aria-hidden="true"]')).not.toBeNull()
    expect((container.querySelector('input[name="locale"]') as HTMLInputElement).value).toBe('en')
    expect(screen.getByText('Needs JavaScript').hasAttribute('data-nojs-only')).toBe(true)
    expect(turnstile.render).toHaveBeenCalledWith(expect.any(HTMLElement), expect.objectContaining({ sitekey: 'key' }))
    const options = (turnstile.render.mock.calls[0] as unknown[])[1] as Record<string, () => void>
    expect(() => [options.callback!(), options['expired-callback']!(), options['error-callback']!()]).not.toThrow()
  })

  it('ignores an unknown intent prefill', async () => {
    await mount({ message: '', intent: 'bogus' })
    expect(field('Reason').value).toBe('')
  })

  it('shows polite counters only past 80% of the limit', async () => {
    await mount()
    type('Name', 'a'.repeat(79))
    expect(screen.queryByText('79 / 100')).toBeNull()
    type('Name', 'a'.repeat(80))
    type('Company', 'b'.repeat(90))
    type('Message', 'c'.repeat(1600))
    for (const text of ['80 / 100', '90 / 100', '1600 / 2000']) {
      expect(screen.getByText(text).getAttribute('aria-live')).toBe('polite')
    }
    expect(field('Name').getAttribute('aria-describedby')).toBe('contact-counter-name')
    expect(field('Company').getAttribute('aria-describedby')).toBe('contact-counter-company')
    expect(field('Message').getAttribute('aria-describedby')).toBe('contact-counter')
  })

  it('marks invalid fields, keeps input and re-syncs the select', async () => {
    await mount()
    fill()
    await submit({
      ok: false,
      code: 'VALIDATION',
      fieldErrors: { name: 'E-name', email: 'E-email', company: 'E-co', intent: 'E-intent', message: 'E-msg' },
    })
    for (const [label, key] of [['Name', 'name'], ['Email', 'email'], ['Company', 'company'], ['Reason', 'intent'], ['Message', 'message']]) {
      expect(field(label!).getAttribute('aria-invalid')).toBe('true')
      expect(field(label!).getAttribute('aria-describedby')).toContain(`contact-error-${key}`)
    }
    expect(screen.getAllByRole('alert')).toHaveLength(5)
    expect(field('Name').value).toBe('Sara')
    expect(field('Message').value).toBe('Hello')
    expect(field('Reason').value).toBe('hiring')
    const data = vi.mocked(submitContactMessage).mock.calls[0]![1]
    expect(Object.fromEntries(data)).toMatchObject({ name: 'Sara', intent: 'hiring', locale: 'en', website: '' })
  })

  it('names missing fields without sending, and focuses the first', async () => {
    await mount()
    type('Name', 'Sara')
    type('Email', 'nope')
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Send' }))
    })
    expect(submitContactMessage).not.toHaveBeenCalled()
    expect(screen.getAllByRole('alert').map((alert) => alert.textContent)).toEqual([
      'L-email',
      'L-intent',
      'L-msg',
    ])
    expect(document.activeElement).toBe(field('Email'))
    type('Email', 'sara@example.com')
    expect(screen.queryByText('L-email')).toBeNull()
  })

  it.each(['VERIFICATION_FAILED', 'VALIDATION', 'RATE_LIMITED', 'SERVICE_UNAVAILABLE'] as const)(
    'asks for a fresh Turnstile token after %s',
    async (code) => {
      await mount()
      expect(turnstile.reset).not.toHaveBeenCalled()
      fill()
      await submit({ ok: false, code })
      expect(turnstile.reset).toHaveBeenCalledWith('w1')
    },
  )

  it.each([
    [
      { ok: false, code: 'RATE_LIMITED', retryAt: new Date(2026, 11, 12, 10, 0).toISOString() },
      'Try after 10:00',
    ],
    [{ ok: false, code: 'VERIFICATION_FAILED' }, 'Verify failed'],
    [{ ok: false, code: 'SERVICE_UNAVAILABLE' }, 'Unavailable'],
  ] as const)('announces %o', async (result, text) => {
    await mount()
    fill()
    await submit(result)
    expect(screen.getByRole('alert').textContent).toBe(text)
  })

  it('disables the button while sending, then replaces the form on success', async () => {
    await mount()
    fill()
    let resolve!: (value: ContactActionResult) => void
    vi.mocked(submitContactMessage).mockReturnValueOnce(new Promise((r) => (resolve = r)))
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Send' }))
    })
    expect((screen.getByRole('button', { name: 'Sending…' }) as HTMLButtonElement).disabled).toBe(true)
    await act(async () => resolve({ ok: true, deliveryStatus: 'sent', whatsappHref: 'https://wa.me/1' }))
    expect(screen.getByRole('status').textContent).toBe('Sent!Within 24h')
    expect(screen.queryByRole('button')).toBeNull()
    expect(screen.queryByRole('link')).toBeNull()
    // The visitor's own words go into the mailbox, for the eye only.
    const letter = document.querySelector('.sent')!
    expect(letter.getAttribute('aria-hidden')).toBe('true')
    expect(letter.querySelector('.sent-sheet')!.textContent).toBeTruthy()
  })

  it('offers WhatsApp when the email was not delivered', async () => {
    await mount()
    fill()
    await submit({ ok: true, deliveryStatus: 'not_delivered', whatsappHref: 'https://wa.me/1' })
    expect(screen.getByRole('link', { name: 'WhatsApp' }).getAttribute('href')).toBe('https://wa.me/1')
  })

  it('injects the Turnstile script and renders once the global appears', async () => {
    vi.useFakeTimers()
    delete window.turnstile
    await mount()
    expect(document.head.querySelectorAll('script[src*="turnstile"]')).toHaveLength(1)
    window.turnstile = turnstile
    await act(async () => {
      await vi.advanceTimersByTimeAsync(100)
    })
    expect(turnstile.render).toHaveBeenCalledTimes(1)
  })

  it.each(['timeout', 'error'])('stays usable when the script fails (%s)', async (mode) => {
    vi.useFakeTimers()
    delete window.turnstile
    await mount()
    await act(async () => {
      if (mode === 'error') document.head.querySelector('script')!.dispatchEvent(new Event('error'))
      await vi.advanceTimersByTimeAsync(16_000)
    })
    expect(turnstile.render).not.toHaveBeenCalled()
    expect(screen.getByRole('button', { name: 'Send' })).toBeTruthy()
    expect(vi.getTimerCount()).toBe(0)
  })
})
