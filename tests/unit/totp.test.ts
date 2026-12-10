import { afterEach, beforeEach, describe, expect, it } from 'vitest'

import { Secret, TOTP } from 'otpauth'

import {
  TOTP_DIGITS,
  TOTP_ISSUER,
  TOTP_PERIOD,
  createEnrolment,
  decryptSecret,
  encryptSecret,
  verifyTotp,
} from '@/auth/totp'

// T055: the TOTP core (data-model.md §2 twoFactor.secret / lastUsedStep). Pure
// Web Crypto + otpauth, no database — fast unit project.
//
// A fixed clock keeps the window tests deterministic: every "now" is a multiple of
// the 30 s period, so the generated code belongs to a known step.
const STEP_MS = TOTP_PERIOD * 1000
const NOW = Math.floor(Date.now() / STEP_MS) * STEP_MS
const KEY = 'unit-test-totp-encryption-key'

/** The code an authenticator app would show for `secretBase32` at `timestamp`. */
function codeFor(secretBase32: string, timestamp: number): string {
  return new TOTP({ secret: Secret.fromBase32(secretBase32) }).generate({ timestamp })
}

describe('TOTP secret encryption (T055)', () => {
  let originalKey: string | undefined

  beforeEach(() => {
    originalKey = process.env.TOTP_ENCRYPTION_KEY
  })

  afterEach(() => {
    if (originalKey === undefined) {
      delete process.env.TOTP_ENCRYPTION_KEY
    } else {
      process.env.TOTP_ENCRYPTION_KEY = originalKey
    }
  })

  it('round-trips a secret through encrypt/decrypt', async () => {
    const blob = await encryptSecret('JBSWY3DPEHPK3PXP', KEY)
    expect(blob).toMatch(/^[A-Za-z0-9+/=]+\.[A-Za-z0-9+/=]+$/)
    await expect(decryptSecret(blob, KEY)).resolves.toBe('JBSWY3DPEHPK3PXP')
  })

  it('never stores the plain secret and uses a fresh IV every time', async () => {
    const plain = 'JBSWY3DPEHPK3PXPJBSWY3DPEHPK3PXP'
    const first = await encryptSecret(plain, KEY)
    const second = await encryptSecret(plain, KEY)
    expect(first).not.toContain(plain)
    // A random IV makes every encryption of the same secret differ.
    expect(first).not.toBe(second)
    await expect(decryptSecret(second, KEY)).resolves.toBe(plain)
  })

  it('rejects a tampered blob (GCM tag)', async () => {
    const blob = await encryptSecret('JBSWY3DPEHPK3PXP', KEY)
    const [iv, data] = blob.split('.')
    // Flip the first character of the ciphertext.
    const flipped = data.startsWith('A') ? `B${data.slice(1)}` : `A${data.slice(1)}`
    await expect(decryptSecret(`${iv}.${flipped}`, KEY)).rejects.toThrow()
  })

  it('rejects decryption with the wrong key', async () => {
    const blob = await encryptSecret('JBSWY3DPEHPK3PXP', KEY)
    await expect(decryptSecret(blob, 'a-completely-different-key')).rejects.toThrow()
  })

  it('throws a clear error when TOTP_ENCRYPTION_KEY is missing', async () => {
    delete process.env.TOTP_ENCRYPTION_KEY
    await expect(encryptSecret('JBSWY3DPEHPK3PXP')).rejects.toThrow('TOTP_ENCRYPTION_KEY')
    await expect(decryptSecret('aaa.bbb')).rejects.toThrow('TOTP_ENCRYPTION_KEY')
  })
})

describe('createEnrolment (T055)', () => {
  it('returns a 160-bit secret and an otpauth:// URI for the owner', () => {
    const { secretBase32, otpauthUrl } = createEnrolment('owner@example.test')

    // 20 random bytes -> 32 base32 characters, and no padding noise.
    expect(secretBase32).toMatch(/^[A-Z2-7]{32}$/)

    const uri = new URL(otpauthUrl)
    expect(uri.protocol).toBe('otpauth:')
    expect(uri.host).toBe('totp')
    expect(uri.searchParams.get('issuer')).toBe(TOTP_ISSUER)
    expect(uri.searchParams.get('secret')).toBe(secretBase32)
    expect(decodeURIComponent(uri.pathname)).toBe(`/${TOTP_ISSUER}:owner@example.test`)
  })

  it('generates a different secret every time', () => {
    expect(createEnrolment('owner@example.test').secretBase32).not.toBe(
      createEnrolment('owner@example.test').secretBase32,
    )
  })
})

describe('verifyTotp (T055, FR-016a)', () => {
  const { secretBase32 } = createEnrolment('owner@example.test')

  it('accepts the current code and reports its step', () => {
    const code = codeFor(secretBase32, NOW)
    const result = verifyTotp({ secretBase32, code, lastUsedStep: null, now: NOW })
    expect(result).toEqual({ ok: true, step: NOW / STEP_MS })
  })

  it('accepts a code from ±1 step (clock skew) with the right step', () => {
    const previous = codeFor(secretBase32, NOW - STEP_MS)
    expect(verifyTotp({ secretBase32, code: previous, now: NOW })).toEqual({
      ok: true,
      step: NOW / STEP_MS - 1,
    })

    const next = codeFor(secretBase32, NOW + STEP_MS)
    expect(verifyTotp({ secretBase32, code: next, now: NOW })).toEqual({
      ok: true,
      step: NOW / STEP_MS + 1,
    })
  })

  it('rejects a code from outside the window', () => {
    const far = codeFor(secretBase32, NOW + 2 * STEP_MS)
    expect(verifyTotp({ secretBase32, code: far, now: NOW })).toEqual({ ok: false })
  })

  it('rejects a wrong code and tolerates typed spacing', () => {
    expect(verifyTotp({ secretBase32, code: '000000', now: NOW })).toEqual({ ok: false })
    const spaced = codeFor(secretBase32, NOW).replace(/(\d{3})(\d{3})/, '$1 $2')
    expect(verifyTotp({ secretBase32, code: spaced, now: NOW })).toEqual({
      ok: true,
      step: NOW / STEP_MS,
    })
  })

  it('rejects a replayed step (lastUsedStep, FR-016a)', () => {
    const code = codeFor(secretBase32, NOW)

    // Accepted once...
    const first = verifyTotp({ secretBase32, code, lastUsedStep: null, now: NOW })
    expect(first).toEqual({ ok: true, step: NOW / STEP_MS })
    if (!first.ok) return

    // ...the same code is rejected while its step is still inside the window...
    expect(verifyTotp({ secretBase32, code, lastUsedStep: first.step, now: NOW })).toEqual({
      ok: false,
    })
    // ...even one second later, and even through the previous-step window edge.
    expect(
      verifyTotp({ secretBase32, code, lastUsedStep: first.step, now: NOW + STEP_MS }),
    ).toEqual({ ok: false })

    // A code from an older step than lastUsedStep is rejected too.
    const older = codeFor(secretBase32, NOW - STEP_MS)
    expect(verifyTotp({ secretBase32, code: older, lastUsedStep: first.step, now: NOW })).toEqual({
      ok: false,
    })

    // But the next step's code still works.
    expect(
      verifyTotp({
        secretBase32,
        code: codeFor(secretBase32, NOW + STEP_MS),
        lastUsedStep: first.step,
        now: NOW,
      }),
    ).toEqual({ ok: true, step: NOW / STEP_MS + 1 })
  })

  it('issues 6-digit codes (the shape the verify endpoints expect)', () => {
    expect(codeFor(secretBase32, NOW)).toMatch(new RegExp(`^\\d{${TOTP_DIGITS}}$`))
  })
})
