import { describe, expect, it } from 'vitest'

import {
  BACKUP_CODE_ALPHABET,
  BACKUP_CODE_COUNT,
  BACKUP_CODE_LENGTH,
  generateBackupCodes,
  hashBackupCode,
  hashBackupCodes,
  timingSafeEqual,
  verifyAndConsumeBackupCode,
} from '@/auth/backup-codes'

// T048: backup codes (data-model.md §2 OwnerAccount.twoFactor.backupCodes). Pure
// Web Crypto — no Next, no database, so this runs in the fast unit project.

const hex = async (value: string) =>
  Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value))), (byte) =>
    byte.toString(16).padStart(2, '0'),
  ).join('')

describe('backup codes (T048)', () => {
  it('generates 10 codes of 10 characters from the unambiguous alphabet', async () => {
    const codes = await generateBackupCodes()

    expect(codes).toHaveLength(BACKUP_CODE_COUNT)
    for (const code of codes) {
      expect(code).toHaveLength(BACKUP_CODE_LENGTH)
      for (const char of code) {
        expect(BACKUP_CODE_ALPHABET).toContain(char)
      }
    }
  })

  it('gives every code at least 50 bits of entropy', () => {
    // The alphabet carries exactly log2(32) = 5 bits per character; 10 characters
    // make 50. The ambiguous characters (0, 1, I, O) must stay out of it.
    expect(BACKUP_CODE_ALPHABET).toHaveLength(32)
    for (const ambiguous of ['0', '1', 'I', 'O']) {
      expect(BACKUP_CODE_ALPHABET).not.toContain(ambiguous)
    }
    expect(BACKUP_CODE_LENGTH * Math.log2(BACKUP_CODE_ALPHABET.length)).toBeGreaterThanOrEqual(50)
  })

  it('generates 10 different codes (random, with all alphabet positions reachable)', async () => {
    const codes = await generateBackupCodes()
    expect(new Set(codes).size).toBe(BACKUP_CODE_COUNT)

    // Over enough enrolments every alphabet character shows up: the RNG covers the
    // whole alphabet (no stuck high bit, no modulo bias).
    const seen = new Set<string>()
    for (let i = 0; i < 60; i++) {
      for (const code of await generateBackupCodes()) {
        for (const char of code) seen.add(char)
      }
    }
    expect([...seen].sort().join('')).toBe([...BACKUP_CODE_ALPHABET].sort().join(''))
  })

  it('stores a SHA-256 hash and never the plain code', async () => {
    const codes = await generateBackupCodes()
    // Records always come from the same enrolment's codes — never a second roll.
    const records = await hashBackupCodes(codes)

    expect(records).toHaveLength(BACKUP_CODE_COUNT)
    for (const record of records) {
      expect(record.hash).toMatch(/^[0-9a-f]{64}$/)
      expect(record.usedAt).toBeFalsy()
      for (const code of codes) {
        expect(record.hash).not.toContain(code)
      }
    }
    // The hash is exactly SHA-256 of the plain code, in generation order.
    for (let i = 0; i < BACKUP_CODE_COUNT; i++) {
      expect(records[i].hash).toBe(await hashBackupCode(codes[i]))
      expect(records[i].hash).toBe(await hex(codes[i]))
    }
  })

  it('accepts a code once, then rejects its reuse (usedAt is stamped)', async () => {
    const codes = await generateBackupCodes()
    const records = await hashBackupCodes(codes)
    const now = new Date('2026-12-10T12:00:00Z')

    const first = await verifyAndConsumeBackupCode(records, codes[3], now)
    expect(first.ok).toBe(true)
    if (first.ok) {
      const spent = first.codes.find((record) => record.usedAt)
      expect(spent?.usedAt).toBe(now.toISOString())
      // The other records are untouched.
      expect(first.codes.filter((record) => !record.usedAt)).toHaveLength(BACKUP_CODE_COUNT - 1)

      // Second use of the same code: rejected, nothing changes.
      const second = await verifyAndConsumeBackupCode(first.codes, codes[3], now)
      expect(second.ok).toBe(false)
      expect(second.codes).toEqual(first.codes)
    }
  })

  it('rejects a wrong code without consuming anything', async () => {
    const records = await hashBackupCodes(await generateBackupCodes())
    const result = await verifyAndConsumeBackupCode(records, 'WRONGCODE42')

    expect(result.ok).toBe(false)
    expect(result.codes).toEqual(records)
  })

  it('normalizes the submitted code (trim + uppercase)', async () => {
    const codes = await generateBackupCodes()
    const records = await hashBackupCodes(codes)

    const result = await verifyAndConsumeBackupCode(records, `  ${codes[7].toLowerCase()} `)
    expect(result.ok).toBe(true)
  })

  it('compares digests in constant time over their full length', async () => {
    const [a, b] = await generateBackupCodes()
    const hashA = await hashBackupCode(a)
    const hashB = await hashBackupCode(b)

    expect(timingSafeEqual(hashA, hashA)).toBe(true)
    // A divergence in the first, a middle and the last character all fail the same way:
    // the loop runs over every character, there is no early return.
    expect(timingSafeEqual(hashA, hashB)).toBe(false)
    expect(timingSafeEqual(hashA, `x${hashA.slice(1)}`)).toBe(false)
    expect(timingSafeEqual(hashA, `${hashA.slice(0, 32)}x${hashA.slice(33)}`)).toBe(false)
    expect(timingSafeEqual(hashA, `${hashA.slice(0, 63)}x`)).toBe(false)
    // Wrong lengths are rejected without comparing.
    expect(timingSafeEqual(hashA, hashA.slice(0, 63))).toBe(false)
    expect(timingSafeEqual(hashA, `${hashA}0`)).toBe(false)
  })

  it('handles a malformed submission without throwing', async () => {
    const records = await hashBackupCodes(await generateBackupCodes())

    for (const junk of ['', '   ', 'كود-غلط', 'X'.repeat(1000)]) {
      const result = await verifyAndConsumeBackupCode(records, junk)
      expect(result.ok).toBe(false)
      expect(result.codes).toEqual(records)
    }
  })
})
