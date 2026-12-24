import { describe, expect, it, vi } from 'vitest'

import {
  resetEmailLanguage,
  resetPasswordEmailHTML,
  resetPasswordEmailSubject,
  resetPasswordUrl,
  withBilingualSendFailure,
} from '@/email/reset-password'

const reqWith = (serverURL: string, url?: string, host?: string) =>
  ({
    url,
    headers: new Headers(host ? { host } : {}),
    payload: {
      config: { serverURL, routes: { admin: '/admin' }, admin: { routes: { reset: '/reset' } } },
    },
  }) as never

describe('reset-password email', () => {
  it('defaults to English and follows the account preference', () => {
    expect(resetEmailLanguage(undefined)).toBe('en')
    expect(resetEmailLanguage({ preferredAdminLanguage: 'fr' })).toBe('en')
    expect(resetEmailLanguage({ preferredAdminLanguage: 'ar' })).toBe('ar')
    expect(resetPasswordEmailSubject()).toBe('Reset your dashboard password')
    expect(resetPasswordEmailSubject({ user: { preferredAdminLanguage: 'ar' } })).not.toBe(
      resetPasswordEmailSubject(),
    )
  })

  it('builds the URL from serverURL, then the request host, else root-relative', () => {
    expect(resetPasswordUrl(reqWith('https://a.example'), 't')).toBe(
      'https://a.example/admin/reset/t',
    )
    expect(resetPasswordUrl(reqWith('', 'http://x/api', 'localhost:3100'), 't')).toBe(
      'http://localhost:3100/admin/reset/t',
    )
    expect(resetPasswordUrl(reqWith('', 'not a url', 'h'), 't')).toBe('/admin/reset/t')
    expect(resetPasswordUrl(reqWith(''), 't')).toBe('/admin/reset/t')
  })

  it('renders RTL Arabic and escapes the URL', () => {
    const html = resetPasswordEmailHTML({
      req: reqWith('https://a.example'),
      token: '"><script>&',
      user: { preferredAdminLanguage: 'ar' },
    })
    expect(html).toContain('dir="rtl"')
    expect(html).not.toContain('<script>')
    expect(html).toContain('&quot;&gt;&lt;script&gt;&amp;')
  })

  it('renders without a request or token', () => {
    expect(resetPasswordEmailHTML()).toContain('dir="ltr"')
    expect(resetPasswordEmailHTML({ token: 'abc' })).toContain('href="abc"')
  })

  it('rethrows a send failure as a bilingual 502 without the email body', async () => {
    const sendEmail = vi.fn().mockResolvedValueOnce('ok').mockRejectedValue(new Error('429 limit'))
    const adapter = withBilingualSendFailure((() => ({ name: 'x', sendEmail })) as never)({
      payload: {} as never,
    })
    const message = { to: 'a@b.co', html: 'SECRET-LINK' }
    await expect(adapter.sendEmail(message)).resolves.toBe('ok')
    const error = (await adapter.sendEmail(message).catch((e: unknown) => e)) as Error & {
      status?: number
    }
    expect(error).toBeInstanceOf(Error)
    expect(error.status).toBe(502)
    expect(error.message).toContain('429 limit')
    expect(error.message).toContain('مقدرناش')
    expect(error.message).not.toContain('SECRET-LINK')
    sendEmail.mockRejectedValue('string')
    await expect(adapter.sendEmail(message)).rejects.toThrow('unknown error')
  })
})
