import { describe, expect, it } from 'vitest'

import { signRevalidate, verifyRevalidate } from '@/lib/revalidate-signature'

// T044: the /api/revalidate handshake. Pure Web Crypto — no Next, no database, so
// this runs in the fast unit project.
const SECRET = 'test-revalidate-secret'
const BODY = '{"tag":"site-settings"}'
const NOW = 1_764_000_000 // fixed unix seconds

describe('revalidate signature (T044)', () => {
  it('accepts a signature made with the same secret, body and ts', async () => {
    const signature = await signRevalidate(SECRET, BODY, NOW)
    expect(await verifyRevalidate(SECRET, BODY, NOW, signature, NOW)).toBe(true)
  })

  it('accepts the window edges: exactly 300 s old and exactly 60 s ahead', async () => {
    const fresh = await signRevalidate(SECRET, BODY, NOW)
    expect(await verifyRevalidate(SECRET, BODY, NOW, fresh, NOW + 300)).toBe(true)

    const ahead = await signRevalidate(SECRET, BODY, NOW + 60)
    expect(await verifyRevalidate(SECRET, BODY, NOW + 60, ahead, NOW)).toBe(true)
  })

  it('rejects a tampered body', async () => {
    const signature = await signRevalidate(SECRET, BODY, NOW)
    expect(await verifyRevalidate(SECRET, '{"tag":"other"}', NOW, signature, NOW)).toBe(false)
  })

  it('rejects a signature made with a different secret', async () => {
    const signature = await signRevalidate('another-secret', BODY, NOW)
    expect(await verifyRevalidate(SECRET, BODY, NOW, signature, NOW)).toBe(false)
  })

  it('rejects a stale ts (older than 300 s)', async () => {
    const signature = await signRevalidate(SECRET, BODY, NOW)
    expect(await verifyRevalidate(SECRET, BODY, NOW, signature, NOW + 301)).toBe(false)
  })

  it('rejects a ts more than 60 s in the future', async () => {
    const signature = await signRevalidate(SECRET, BODY, NOW + 61)
    expect(await verifyRevalidate(SECRET, BODY, NOW + 61, signature, NOW)).toBe(false)
  })

  it('rejects a wrong-length signature', async () => {
    const signature = await signRevalidate(SECRET, BODY, NOW)
    // One byte short and one byte long: both must fail, never throw.
    expect(await verifyRevalidate(SECRET, BODY, NOW, signature.slice(0, -2), NOW)).toBe(false)
    expect(await verifyRevalidate(SECRET, BODY, NOW, `${signature}00`, NOW)).toBe(false)
  })

  it('rejects a non-hex signature and a non-finite ts', async () => {
    expect(await verifyRevalidate(SECRET, BODY, NOW, 'zz-not-hex', NOW)).toBe(false)
    expect(await verifyRevalidate(SECRET, BODY, Number.NaN, '', NOW)).toBe(false)
  })
})
