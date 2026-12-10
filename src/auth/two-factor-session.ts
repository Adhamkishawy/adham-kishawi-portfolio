/**
 * The 2FA "session verified" cookie (T055, spike T047 custom path): an httpOnly,
 * SameSite=Lax cookie `${cookiePrefix}-2fa` holding an HMAC-SHA256 (key =
 * PAYLOAD_SECRET) over `${userId}.${sessionId}`.
 *
 * The sessionId is the Payload session id (`_sid`, minted by every login when
 * `auth.useSessions` is on — the Payload 3.95 default). Binding the HMAC to it means
 * the cookie is tied to exactly one login: a new password login mints a new sid, so
 * the old cookie stops verifying, and logout revokes the sid outright. It plays the
 * role of `userId.sessionIssuedAt` / the JWT `iat` without needing to decode the JWT
 * in access control, because the auth strategy already copies `_sid` onto `req.user`.
 *
 * Pure module on Web Crypto only: runs unchanged in Node 24 and in the Worker.
 */

const encoder = new TextEncoder()

/** `${cookiePrefix}-2fa`, mirroring how Payload names its own auth cookies. */
export function twoFactorCookieName(cookiePrefix: string): string {
  return `${cookiePrefix}-2fa`
}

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

/** Hex HMAC over `${userId}.${sessionId}` — the cookie value for one verified login. */
export async function signTwoFactorSession(args: {
  payloadSecret: string
  userId: string | number
  sessionId: string
}): Promise<string> {
  return toHex(await hmacSha256(args.payloadSecret, `${args.userId}.${args.sessionId}`))
}

/** Constant-time equality (same construction as src/lib/revalidate-signature.ts). */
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
 * Verify a cookie value against the current login. False for a value signed for
 * another user, another session (e.g. before a re-login), another secret, or any
 * non-hex / wrong-length string.
 */
export async function verifyTwoFactorSession(args: {
  payloadSecret: string
  userId: string | number
  sessionId: string
  value: string
}): Promise<boolean> {
  const received = fromHex(args.value)
  if (!received) {
    return false
  }
  const expected = new Uint8Array(
    await hmacSha256(args.payloadSecret, `${args.userId}.${args.sessionId}`),
  )
  return timingSafeEqual(received, expected)
}

/**
 * Serialize the Set-Cookie header that marks the current session verified. The cookie
 * is a browser-session cookie (no Max-Age): its value is bound to the session id, so
 * it can never outlive the login it belongs to, and Secure is on in production only
 * (local dashboard runs on http://localhost).
 */
export async function buildTwoFactorCookie(args: {
  cookiePrefix: string
  payloadSecret: string
  userId: string | number
  sessionId: string
}): Promise<string> {
  const value = await signTwoFactorSession({
    payloadSecret: args.payloadSecret,
    userId: args.userId,
    sessionId: args.sessionId,
  })
  const attributes = ['Path=/', 'HttpOnly', 'SameSite=Lax']
  if (process.env.NODE_ENV === 'production') {
    attributes.push('Secure')
  }
  return `${twoFactorCookieName(args.cookiePrefix)}=${value}; ${attributes.join('; ')}`
}

/** Read one cookie from a request's `cookie` header (no dependencies). */
export function readCookie(headers: Headers, name: string): string | null {
  const header = headers.get('cookie')
  if (!header) {
    return null
  }
  for (const part of header.split(';')) {
    const separator = part.indexOf('=')
    if (separator === -1) {
      continue
    }
    const key = part.slice(0, separator).trim()
    if (key === name) {
      return part.slice(separator + 1).trim()
    }
  }
  return null
}
