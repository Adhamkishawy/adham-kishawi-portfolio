/**
 * Backup codes for 2FA (data-model.md §2 OwnerAccount.twoFactor.backupCodes, T053).
 *
 * 10 codes of 10 characters from a 32-character unambiguous alphabet (no 0/O, 1/I
 * look-alikes) — 10 × log2(32) = exactly 50 bits of entropy per code. Only SHA-256
 * hashes are stored; the plain codes are shown once at enrolment (batch B, T055/T056).
 * High entropy + single use makes a fast hash safe (research.md §3) and keeps the
 * 10 ms Worker CPU budget that bcrypt would blow.
 *
 * Pure module on Web Crypto only: runs unchanged in Node 24 (vitest, payload run)
 * and in the Worker. No Next imports here.
 */

/** 32 characters (2-9 + A-Z without I and O): 32^10 = 2^50 exactly. */
export const BACKUP_CODE_ALPHABET = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ'

/** How many codes a (re-)enrolment issues (data-model.md: × 10). */
export const BACKUP_CODE_COUNT = 10

/** Characters per code (data-model.md: 10, ≥ 50 bits each). */
export const BACKUP_CODE_LENGTH = 10

/** One stored backup code: a SHA-256 hex hash, and when it was spent. */
export type BackupCodeRecord = {
  hash: string
  usedAt?: string | null
}

const encoder = new TextEncoder()

function toHex(bytes: ArrayBuffer): string {
  return Array.from(new Uint8Array(bytes), (byte) => byte.toString(16).padStart(2, '0')).join('')
}

/** SHA-256 hex digest of a submitted code — the only form ever persisted. */
export async function hashBackupCode(code: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', encoder.encode(code))
  return toHex(digest)
}

/**
 * Generate {@link BACKUP_CODE_COUNT} fresh codes in plain text. The caller shows them
 * once and stores only `generateBackupCodeRecords()`; nothing here is logged.
 */
export async function generateBackupCodes(): Promise<string[]> {
  // 32 divides 256, so the low 5 bits of a random byte pick a character uniformly —
  // no rejection sampling and no modulo bias.
  const bytes = crypto.getRandomValues(new Uint8Array(BACKUP_CODE_COUNT * BACKUP_CODE_LENGTH))
  const codes: string[] = []
  for (let i = 0; i < BACKUP_CODE_COUNT; i++) {
    let code = ''
    for (let j = 0; j < BACKUP_CODE_LENGTH; j++) {
      code += BACKUP_CODE_ALPHABET[bytes[i * BACKUP_CODE_LENGTH + j] & 31]
    }
    codes.push(code)
  }
  return codes
}

/**
 * The storable form of an enrolment: SHA-256 hashes of exactly the codes that were
 * shown to the owner, none used yet. Always hash the array you got from
 * {@link generateBackupCodes} — generating fresh codes here would desync what is
 * stored from what the owner saw.
 */
export async function hashBackupCodes(codes: string[]): Promise<BackupCodeRecord[]> {
  return Promise.all(
    codes.map(async (code) => ({
      hash: await hashBackupCode(code),
    })),
  )
}

/**
 * Constant-time equality of two equal-length strings: XOR-accumulate every character
 * and decide once at the end, so the comparison time never reveals where a forgery
 * diverges. Unequal lengths are rejected up front — there is nothing to accumulate
 * over. (Same construction as src/lib/revalidate-signature.ts.)
 */
export function timingSafeEqual(received: string, expected: string): boolean {
  if (received.length !== expected.length) {
    return false
  }
  let diff = 0
  for (let i = 0; i < received.length; i++) {
    diff |= received.charCodeAt(i) ^ expected.charCodeAt(i)
  }
  return diff === 0
}

export type BackupCodeVerification = {
  /** True when an unused code matched and was consumed. */
  ok: boolean
  /** The full record list to persist back (unchanged on failure). */
  codes: BackupCodeRecord[]
}

/**
 * Verify a submitted backup code against the stored records and consume it in one
 * step (T053): hashing makes the comparison length-fixed, `timingSafeEqual` makes it
 * constant-time, and a match on an already-used code is rejected (`usedAt` set).
 * The input is trimmed and uppercased — the alphabet is uppercase-only.
 */
export async function verifyAndConsumeBackupCode(
  codes: BackupCodeRecord[],
  submitted: string,
  now: Date = new Date(),
): Promise<BackupCodeVerification> {
  const normalized = submitted.trim().toUpperCase()
  const submittedHash = await hashBackupCode(normalized)
  // Every candidate is compared — no early exit — so the work done never reveals
  // which position (if any) matched.
  let matched = -1
  for (let i = 0; i < codes.length; i++) {
    if (timingSafeEqual(submittedHash, codes[i].hash)) {
      matched = i
    }
  }
  if (matched === -1 || codes[matched].usedAt) {
    return { ok: false, codes }
  }
  return {
    ok: true,
    codes: codes.map((record, i) =>
      i === matched ? { ...record, usedAt: now.toISOString() } : record,
    ),
  }
}
