import type {
  Access,
  CollectionAfterChangeHook,
  CollectionAfterErrorHook,
  CollectionAfterForgotPasswordHook,
  CollectionAfterLoginHook,
  CollectionConfig,
  PayloadRequest,
} from 'payload'

import { ownerVerified } from '../auth/require-2fa'
import { logAuthEvent } from '../auth/events'
import { backupCodeEndpoints } from '../endpoints/backup-code-login'
import { twoFactorEndpoints } from '../endpoints/two-factor'
import { resetPasswordEmailHTML, resetPasswordEmailSubject } from '../email/reset-password'

/**
 * The single owner account (data-model.md §2). No registration exists: the account is
 * created once by the seed with `overrideAccess` (src/seed/run-seed.ts) and `access.create`
 * stays closed forever, so `/admin/create-first-user` never works (FR-016).
 *
 * T052/T055 (US3): 5 failures / 15 minutes lock (FR-017) shared by passwords AND 2FA
 * codes; custom TOTP 2FA (spike T047) with the secret AES-GCM encrypted at rest and
 * hidden from every API read (FR-020); reads/updates need a fully verified session
 * (FR-016a: password + code) — enrol/confirm stay reachable while 2FA is off.
 */

/**
 * FR-016a gate for the owner's own document: the requester must be logged in AND
 * have completed the second factor for THIS login (valid `${cookiePrefix}-2fa`
 * cookie). Returns a self-scoped where-constraint so `find`/`findByID` stay scoped.
 */
const selfOnlyVerified: Access = async ({ req }) => {
  if (!(await ownerVerified({ req }))) {
    return false
  }
  return { id: { equals: req.user?.id } }
}

/**
 * T057: a wrong password logs `login-failed-password`; when that failure is the one
 * that reaches the lock, `locked` is logged too. The afterError hook only runs from
 * the REST error handler (routeError), whose args carry neither `operation` nor
 * `data` — so the login failure is recognized by error class, and the lock is read
 * from the single owner account (FR-016: exactly one user). Logging never breaks the
 * login itself (`logAuthEvent` swallows its own errors).
 */
const logLoginFailure: CollectionAfterErrorHook = async (hookArgs) => {
  const { error } = hookArgs
  const { req } = hookArgs as { req?: PayloadRequest }
  if (!req) {
    return
  }
  // Only authentication failures count — not validation or access errors.
  const name = (error as { name?: unknown } | null | undefined)?.name
  if (name !== 'AuthenticationError' && name !== 'LockedAuth') {
    return
  }
  await logAuthEvent(req, 'login-failed-password')
  try {
    // Did this attempt just reach the lock (FR-017)? The counter was incremented
    // before the error was raised, so read the authoritative lockUntil from the DB
    // (lockUntil is sanitized out of normal reads).
    const state = (await req.payload.db.findOne({
      collection: 'users',
      where: { id: { greater_than: 0 } },
      select: { lockUntil: true },
    })) as { lockUntil?: string | null } | null
    if (state?.lockUntil && new Date(state.lockUntil).getTime() > Date.now()) {
      await logAuthEvent(req, 'locked')
    }
  } catch {
    // Lock detection is best-effort; the failure event above is already written.
  }
}

/**
 * T059: copy `preferredAdminLanguage` into the `${cookiePrefix}-lng` admin cookie —
 * the one Payload's dashboard reads for its UI language. Setting a cookie needs an
 * HTTP response context: `cookies()` throws without one (Local API: seed, tests), so
 * the write is guarded and local calls simply skip it (spike T047, Q2). The cookie is
 * deliberately not httpOnly — Payload's own language switcher writes it client-side.
 */
const setLanguageCookie = async (
  req: PayloadRequest,
  language: string | null | undefined,
): Promise<void> => {
  if (language !== 'en' && language !== 'ar') {
    return
  }
  try {
    const { cookies } = await import('next/headers')
    const cookieStore = await cookies()
    cookieStore.set(`${req.payload.config.cookiePrefix}-lng`, language, {
      path: '/',
      sameSite: 'lax',
    })
  } catch {
    // No request context (Local API) — nothing to do.
  }
}

/** T057 + T059: the password step succeeded — log it and apply the saved language. */
const logLoginSuccess: CollectionAfterLoginHook = async ({ req, user }) => {
  await logAuthEvent(req, 'login-ok')
  await setLanguageCookie(req, user?.preferredAdminLanguage)
}

/**
 * T059: a language change on the account takes effect immediately for the session
 * that made the edit. Only `update` can change it, and an unchanged value (the 2FA
 * endpoints rewrite the user too) skips the write.
 */
const applyLanguageAfterChange: CollectionAfterChangeHook = async ({
  req,
  doc,
  operation,
  previousDoc,
}) => {
  if (operation !== 'update') {
    return
  }
  const language = doc?.preferredAdminLanguage
  if (previousDoc && language === previousDoc.preferredAdminLanguage) {
    return
  }
  await setLanguageCookie(req, language)
}

/** T057: a reset was requested (the link goes only to the owner's email, FR-018). */
const logPasswordResetRequest: CollectionAfterForgotPasswordHook = async (hookArgs) => {
  // The typed args carry the request inside `args`; logging must stay best-effort.
  const req = (hookArgs as { args?: { req?: PayloadRequest } }).args?.req
  if (req) {
    await logAuthEvent(req, 'password-reset-requested')
  }
}

export const Users: CollectionConfig = {
  slug: 'users',
  labels: {
    singular: { en: 'User', ar: 'مستخدم' },
    plural: { en: 'Users', ar: 'المستخدمين' },
  },
  admin: {
    useAsTitle: 'email',
    defaultColumns: ['email', 'preferredAdminLanguage', 'updatedAt'],
  },
  auth: {
    // FR-017: 5 consecutive failures (wrong password OR wrong code, T055) lock the
    // account for 15 minutes.
    maxLoginAttempts: 5,
    lockTime: 900000,
    // T058: the reset token is single-use and expires after one hour. The email is
    // bilingual by the owner's preferredAdminLanguage (src/email/reset-password.ts);
    // the adapter stays as configured in payload.config.ts (Resend only when its key
    // is set, otherwise Payload logs the email to the console).
    forgotPassword: {
      expiration: 3600000,
      generateEmailHTML: resetPasswordEmailHTML,
      generateEmailSubject: resetPasswordEmailSubject,
    },
  },
  access: {
    // FR-016: exactly one owner, no public sign-up. The seed bypasses this once.
    create: () => false,
    // FR-016a: the owner reaches their own document only with a fully verified
    // session. While 2FA is off, only the enrol/confirm endpoints are usable.
    read: selfOnlyVerified,
    update: selfOnlyVerified,
    // The one account must never disappear (FR-016), and a lock must hold until it
    // expires on its own after lockTime (FR-017) — so no force delete or unlock.
    delete: () => false,
    unlock: () => false,
  },
  // T055/T056: enrol / confirm / verify / status / backup live under
  // /api/users/2fa/* (custom endpoints get req.user from the session cookie but are
  // NOT bound by collection access control).
  endpoints: [...twoFactorEndpoints, ...backupCodeEndpoints],
  hooks: {
    afterError: [logLoginFailure],
    afterLogin: [logLoginSuccess],
    afterChange: [applyLanguageAfterChange],
    afterForgotPassword: [logPasswordResetRequest],
  },
  fields: [
    // Email + hash + loginAttempts/lockUntil are managed by Payload's auth system.
    // data-model.md OwnerAccount.preferredAdminLanguage (FR-010a): the dashboard
    // language is saved on the account and copied into the `${cookiePrefix}-lng`
    // admin cookie by the afterLogin/afterChange hooks added in T059 (spike T047
    // confirmed hooks can set that cookie).
    {
      name: 'preferredAdminLanguage',
      type: 'select',
      defaultValue: 'en',
      required: true,
      label: { en: 'Admin language', ar: 'لغة لوحة التحكم' },
      options: [
        { value: 'en', label: { en: 'English', ar: 'الإنجليزية' } },
        { value: 'ar', label: { en: 'Arabic', ar: 'العربية' } },
      ],
    },
    // data-model.md OwnerAccount.twoFactor.* (FR-016a/FR-020, T055): the whole group
    // is invisible to every API/admin read and cannot be written through the API —
    // server code writes it with `overrideAccess: true` only. `secret` holds the
    // AES-256-GCM blob from src/auth/totp.ts, never the base32 secret itself.
    {
      name: 'twoFactor',
      type: 'group',
      label: { en: 'Two-step verification', ar: 'التحقق بخطوتين' },
      admin: {
        hidden: true,
        description: {
          en: 'Managed by the 2FA endpoints. Never edited by hand.',
          ar: 'بتُدار من نقاط الـ 2FA. مش بتتعدل يدويًا.',
        },
      },
      access: {
        read: () => false,
        update: () => false,
      },
      fields: [
        {
          name: 'enabled',
          type: 'checkbox',
          defaultValue: false,
          label: { en: 'Enabled', ar: 'مُفعَّل' },
        },
        {
          name: 'secret',
          type: 'text',
          label: { en: 'Encrypted secret', ar: 'السر المُشفَّر' },
        },
        {
          name: 'backupCodes',
          type: 'array',
          labels: {
            singular: { en: 'Backup code', ar: 'كود احتياطي' },
            plural: { en: 'Backup codes', ar: 'أكواد الاحتياط' },
          },
          fields: [
            {
              name: 'hash',
              type: 'text',
              required: true,
              label: { en: 'SHA-256 hash', ar: 'بصمة SHA-256' },
            },
            {
              name: 'usedAt',
              type: 'date',
              label: { en: 'Used at', ar: 'تاريخ الاستخدام' },
            },
          ],
        },
        {
          name: 'lastUsedStep',
          type: 'number',
          label: { en: 'Last used time step', ar: 'آخر خطوة زمنية اتستخدمت' },
        },
        {
          // T056: set when a backup code was spent at login — the view then prompts a
          // fresh enrolment (ten new codes). Cleared by the next successful enrol.
          name: 'mustReEnrol',
          type: 'checkbox',
          defaultValue: false,
          label: { en: 'Must re-enrol', ar: 'محتاج إعادة تفعيل' },
        },
      ],
    },
  ],
}
