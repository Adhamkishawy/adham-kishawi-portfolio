/**
 * TOTP core of the custom 2FA (T055, spike T047 decision): enrolment via `otpauth`,
 * AES-256-GCM encryption of the secret at rest (TOTP_ENCRYPTION_KEY), and code
 * verification with a ±1 step window plus anti-replay (data-model.md §2
 * OwnerAccount.twoFactor.lastUsedStep, FR-016a).
 *
 * Web Crypto + otpauth only: runs unchanged in Node 24 (vitest, payload run) and in
 * the Worker (otpauth's ESM build hashes with noble-hashes, no Node builtins).
 */
import { Secret, TOTP, URI } from 'otpauth'

/** Issuer shown in the authenticator app (data-model.md §2). */
export const TOTP_ISSUER = 'Adham Kishawi'
/** SHA-1 / 6 digits / 30 s — the baseline every authenticator app supports. */
export const TOTP_ALGORITHM = 'SHA1'
export const TOTP_DIGITS = 6
export const TOTP_PERIOD = 30

const encoder = new TextEncoder()

/** Throw a clear error when the server secret is missing (never fail silently). */
function requireKey(key?: string): string {
  const resolved = key ?? process.env.TOTP_ENCRYPTION_KEY
  if (!resolved) {
    throw new Error('TOTP_ENCRYPTION_KEY must be set to encrypt or decrypt TOTP secrets')
  }
  return resolved
}

/** SHA-256 of the env string -> raw 32-byte AES-256-GCM key. */
async function importAesKey(keyMaterial: string): Promise<CryptoKey> {
  const digest = await crypto.subtle.digest('SHA-256', encoder.encode(keyMaterial))
  return crypto.subtle.importKey('raw', digest, { name: 'AES-GCM' }, false, ['encrypt', 'decrypt'])
}

function toBase64(bytes: Uint8Array): string {
  let binary = ''
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i])
  }
  return btoa(binary)
}

function fromBase64(value: string): Uint8Array<ArrayBuffer> {
  const binary = atob(value)
  const bytes = new Uint8Array(new ArrayBuffer(binary.length))
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i)
  }
  return bytes
}

/**
 * Encrypt a base32 secret to `base64(iv).base64(ciphertext)` with a fresh random
 * 12-byte IV. The GCM tag makes any tamper or wrong key fail on decrypt.
 */
export async function encryptSecret(plain: string, key?: string): Promise<string> {
  const aesKey = await importAesKey(requireKey(key))
  const iv = crypto.getRandomValues(new Uint8Array(12))
  const ciphertext = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv },
    aesKey,
    encoder.encode(plain),
  )
  return `${toBase64(iv)}.${toBase64(new Uint8Array(ciphertext))}`
}

/** Decrypt a blob produced by {@link encryptSecret}. Throws when tampered or the key differs. */
export async function decryptSecret(blob: string, key?: string): Promise<string> {
  const [ivPart, dataPart] = blob.split('.')
  if (!ivPart || !dataPart) {
    throw new Error('Invalid encrypted TOTP secret format')
  }
  const aesKey = await importAesKey(requireKey(key))
  const plain = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: fromBase64(ivPart) },
    aesKey,
    fromBase64(dataPart),
  )
  return new TextDecoder().decode(plain)
}

export type TotpEnrolment = {
  secretBase32: string
  otpauthUrl: string
}

/**
 * A fresh enrolment for the authenticator app: a 160-bit random secret plus the
 * otpauth:// URI that QR codes encode (issuer "Adham Kishawi", label = owner email).
 */
export function createEnrolment(email: string): TotpEnrolment {
  const secret = new Secret({ size: 20 })
  const totp = new TOTP({
    issuer: TOTP_ISSUER,
    label: email,
    algorithm: TOTP_ALGORITHM,
    digits: TOTP_DIGITS,
    period: TOTP_PERIOD,
    secret,
  })
  return { secretBase32: secret.base32, otpauthUrl: URI.stringify(totp) }
}

export type TotpVerification = { ok: true; step: number } | { ok: false }

/**
 * Verify a submitted code: window ±1 step (clock skew), and every step ≤
 * {@link TotpVerificationArgs.lastUsedStep} is rejected so a code cannot be replayed
 * inside its validity window (FR-016a). On success the accepted step is returned so
 * the caller can persist it as the new lastUsedStep. `now` is milliseconds.
 */
export function verifyTotp(args: {
  secretBase32: string
  code: string
  lastUsedStep?: number | null
  now?: number
}): TotpVerification {
  const { secretBase32, code, lastUsedStep, now = Date.now() } = args
  // Authenticator apps and humans insert spaces/dashes when typing a code.
  const normalized = code.replace(/[\s-]/g, '')
  const counter = TOTP.counter({ period: TOTP_PERIOD, timestamp: now })
  const delta = TOTP.validate({
    token: normalized,
    secret: Secret.fromBase32(secretBase32),
    algorithm: TOTP_ALGORITHM,
    digits: TOTP_DIGITS,
    period: TOTP_PERIOD,
    timestamp: now,
    window: 1,
    afterCounter: lastUsedStep ?? null,
  })
  if (delta === null) {
    return { ok: false }
  }
  return { ok: true, step: counter + delta }
}
