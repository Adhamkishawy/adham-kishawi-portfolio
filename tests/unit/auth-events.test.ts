import { describe, expect, it } from 'vitest'

import { getRequestIp, hashIp } from '@/auth/events'

// T049: the auth-event helper (data-model.md §2a AuthEvent.ipHash). Pure Web Crypto —
// no Next, no database, so this runs in the fast unit project.

const manualSha256 = async (value: string) =>
  Array.from(
    new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value))),
    (byte) => byte.toString(16).padStart(2, '0'),
  ).join('')

describe('auth events (T049)', () => {
  it('reads the IP from cf-connecting-ip first, then the first x-forwarded-for entry', () => {
    const headers = new Headers()

    expect(getRequestIp(headers)).toBeNull()

    headers.set('x-forwarded-for', '203.0.113.7, 10.0.0.1, 192.0.2.9')
    expect(getRequestIp(headers)).toBe('203.0.113.7')

    // Cloudflare's header wins when both are present.
    headers.set('cf-connecting-ip', '198.51.100.23')
    expect(getRequestIp(headers)).toBe('198.51.100.23')

    // Whitespace around entries is trimmed.
    const spaced = new Headers([['x-forwarded-for', '  203.0.113.8 , 10.0.0.1']])
    expect(getRequestIp(spaced)).toBe('203.0.113.8')
  })

  it('hashes the IP as salted SHA-256 (salt prepended, deterministic)', async () => {
    const hash = await hashIp('192.0.2.4', 'unit-test-salt')

    expect(hash).toMatch(/^[0-9a-f]{64}$/)
    // Exactly SHA-256 of `${salt}:${ip}` — verifiable, but one-way.
    expect(hash).toBe(await manualSha256('unit-test-salt:192.0.2.4'))
    // Same input → same hash; different salt → different hash.
    expect(await hashIp('192.0.2.4', 'unit-test-salt')).toBe(hash)
    expect(await hashIp('192.0.2.4', 'another-salt')).not.toBe(hash)
    expect(await hashIp('192.0.2.5', 'unit-test-salt')).not.toBe(hash)
  })

  it('never exposes the raw IP in the output', async () => {
    const ip = '203.0.113.99'
    const hash = await hashIp(ip, 'unit-test-salt')

    // A hex digest cannot contain the dotted IP; asserted anyway so a future change
    // of format (base64, JSON…) can never leak it silently.
    expect(hash).not.toContain(ip)
    expect(hash).not.toEqual(ip)
    expect(hash).not.toContain(Buffer.from(ip, 'utf8').toString('base64'))
  })

  it('throws loudly when the salt is empty (never silently unsalted)', async () => {
    await expect(hashIp('192.0.2.4', '')).rejects.toThrow('AUTH_EVENT_SALT')
  })
})
