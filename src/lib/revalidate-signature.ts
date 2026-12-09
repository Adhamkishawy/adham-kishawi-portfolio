/**
 * HMAC helpers shared by the two ends of the /api/revalidate handshake (T043/T044,
 * FR-013). The local dashboard signs `${ts}.${body}` with REVALIDATE_SECRET and the
 * deployed route verifies it before dropping its cache.
 *
 * Pure module on Web Crypto only: runs unchanged in Node 24 (payload run, vitest)
 * and in the Worker. No Next imports here.
 */

/** Reject a signed request older than this (seconds). */
export const REVALIDATE_MAX_AGE_SECONDS = 300

/** Reject a signed request dated further than this into the future (seconds). */
export const REVALIDATE_MAX_SKEW_SECONDS = 60

const encoder = new TextEncoder()

async function hmacSha256(secret: string, message: string): Promise<ArrayBuffer> {
  const key = await crypto.subtle.importKey(
    'raw',
    encoder.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  )
  return crypto.subtle.sign('HMAC', key, encoder.encode(message))
}

function toHex(bytes: ArrayBuffer): string {
  return Array.from(new Uint8Array(bytes), (byte) => byte.toString(16).padStart(2, '0')).join('')
}

/** Hex string to bytes, or null when it is not an even-length hex string. */
function fromHex(value: string): Uint8Array | null {
  if (value.length === 0 || value.length % 2 !== 0 || !/^[0-9a-f]+$/i.test(value)) {
    return null
  }
  const bytes = new Uint8Array(value.length / 2)
  for (let i = 0; i < bytes.length; i++) {
    bytes[i] = Number.parseInt(value.slice(i * 2, i * 2 + 2), 16)
  }
  return bytes
}

/** Hex HMAC-SHA256 of `${ts}.${body}` — the value of `x-revalidate-signature`. */
export async function signRevalidate(secret: string, body: string, ts: number): Promise<string> {
  return toHex(await hmacSha256(secret, `${ts}.${body}`))
}

/**
 * Constant-time equality of two byte arrays: XOR-accumulate every byte and decide
 * once at the end, so the comparison time never reveals where a forgery diverges.
 * Unequal lengths are rejected up front — there is nothing to accumulate over.
 */
function timingSafeEqual(received: Uint8Array, expected: Uint8Array): boolean {
  if (received.length !== expected.length) {
    return false
  }
  let diff = 0
  for (let i = 0; i < received.length; i++) {
    diff |= received[i] ^ expected[i]
  }
  return diff === 0
}

/**
 * Verify a signed revalidate request. `ts` and `now` are unix seconds. False for a
 * tampered body, wrong secret, non-hex or wrong-length signature, a `ts` older than
 * {@link REVALIDATE_MAX_AGE_SECONDS} or further ahead than {@link REVALIDATE_MAX_SKEW_SECONDS}.
 */
export async function verifyRevalidate(
  secret: string,
  body: string,
  ts: number,
  signature: string,
  now: number,
): Promise<boolean> {
  if (!Number.isFinite(ts)) {
    return false
  }
  if (now - ts > REVALIDATE_MAX_AGE_SECONDS) {
    return false
  }
  if (ts - now > REVALIDATE_MAX_SKEW_SECONDS) {
    return false
  }
  const received = fromHex(signature)
  if (!received) {
    return false
  }
  const expected = new Uint8Array(await hmacSha256(secret, `${ts}.${body}`))
  return timingSafeEqual(received, expected)
}
