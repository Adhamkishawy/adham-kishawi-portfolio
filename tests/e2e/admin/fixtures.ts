/**
 * Fixed credentials and 2FA material for the ADMIN e2e suites (T046/T040/T051).
 *
 * Everything here is fake and constant: the e2e seed (tests/e2e/admin/seed-e2e.ts)
 * creates this exact owner in the isolated `.wrangler/e2e-state` D1 — never the
 * owner's real `.wrangler/state` and never the live site — so tests can generate
 * TOTP codes and spend backup codes without reading any real secret.
 */

/** The fake owner the e2e seed creates (same style as tests/int/auth.int.spec.ts). */
export const E2E_OWNER_EMAIL = 'owner@example.test'

/** Fixed test password — valid but worthless outside the e2e database. */
export const E2E_OWNER_PASSWORD = 'e2e-not-a-real-password'

/**
 * A fixed 160-bit base32 TOTP secret (base32 alphabet A–Z2–7 only). The seed
 * stores it AES-GCM-encrypted with TOTP_ENCRYPTION_KEY (loaded from the local
 * .env by `payload run`); tests derive codes from this plain value with
 * `otpauth`, exactly like an authenticator app would.
 */
export const E2E_TOTP_SECRET_BASE32 = 'E2EE2EE2EE2EE2EE2EE2EE2EE2EE2EE2'

/**
 * Ten known backup codes from the unambiguous alphabet
 * (src/auth/backup-codes.ts BACKUP_CODE_ALPHABET, 10 chars each). The seed
 * stores only their SHA-256 hashes; tests spend the plain values through the
 * admin UI (tests/e2e/admin/reset-owner.ts restores them between suites).
 */
export const E2E_BACKUP_CODES = [
  'ABCDEFGH23',
  'DEFGHJKLM4',
  'PQRSTUVW56',
  'E2ETEST234',
  'JKLMPQRS67',
  'TUVWXYZ238',
  '9ABCDEFGHK',
  'MNPQRST246',
  'UVWXY3579Z',
  'STUV3579BD',
] as const
