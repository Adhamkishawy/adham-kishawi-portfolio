import type { CollectionConfig, PayloadRequest } from 'payload'

import { AUTH_EVENT_TYPES, cleanupOldAuthEvents, type AuthEventType } from '../auth/events'
import { ownerVerified } from '../auth/require-2fa'

/**
 * The append-only auth event log (data-model.md §2a, T054): every login failure,
 * lock, success and backup-code use, with a salted IP hash instead of the IP.
 *
 * Writes happen only from server code (`logAuthEvent` in src/auth/events.ts, with
 * `overrideAccess`); reads are owner-only; nothing can be updated or deleted through
 * the API. Entries older than 90 days are swept by the afterChange hook — no cron.
 */

// FR-016a (T055): the log is readable only with a fully verified session. Writes
// still come from server code with overrideAccess; edits/deletes stay impossible.
const ownerOnly = async ({ req }: { req: PayloadRequest }) => ownerVerified({ req })

/** Admin labels for the six event types (data-model.md §2a, FR-010a: EN + Egyptian AR). */
const TYPE_LABELS: Record<AuthEventType, { en: string; ar: string }> = {
  'login-failed-password': { en: 'Login failed (wrong password)', ar: 'دخول فاشل (كلمة السر غلط)' },
  'login-failed-code': { en: 'Login failed (wrong code)', ar: 'دخول فاشل (الكود غلط)' },
  locked: { en: 'Account locked', ar: 'الحساب اتقفل' },
  'login-ok': { en: 'Login successful', ar: 'تسجيل الدخول نجح' },
  'backup-code-used': { en: 'Backup code used', ar: 'اتستخدم كود احتياطي' },
  'password-reset-requested': {
    en: 'Password reset requested',
    ar: 'اتعمل طلب إعادة تعيين كلمة السر',
  },
}

export const AuthEvents: CollectionConfig = {
  slug: 'auth-events',
  labels: {
    singular: { en: 'Auth event', ar: 'حدث دخول' },
    plural: { en: 'Auth events', ar: 'أحداث الدخول' },
  },
  admin: {
    defaultColumns: ['type', 'at', 'ipHash'],
    useAsTitle: 'type',
  },
  // Append-only (data-model.md §2a): the owner can read; writes come from server code
  // with overrideAccess; edits and deletes are refused for everyone.
  access: {
    create: () => false,
    read: ownerOnly,
    update: () => false,
    delete: () => false,
  },
  // `at` is the only timestamp (data-model.md §2a lists no createdAt/updatedAt), and
  // document locking is pointless on a log nothing ever edits.
  timestamps: false,
  lockDocuments: false,
  hooks: {
    afterChange: [cleanupOldAuthEvents],
  },
  fields: [
    {
      name: 'type',
      type: 'select',
      required: true,
      label: { en: 'Event', ar: 'الحدث' },
      options: AUTH_EVENT_TYPES.map((value) => ({ value, label: TYPE_LABELS[value] })),
    },
    {
      name: 'at',
      type: 'date',
      required: true,
      defaultValue: () => new Date(),
      label: { en: 'Time', ar: 'الوقت' },
    },
    {
      name: 'ipHash',
      type: 'text',
      required: true,
      maxLength: 64,
      label: { en: 'IP hash', ar: 'بصمة الـ IP' },
      admin: {
        description: {
          en: 'Salted SHA-256. The raw IP is never stored.',
          ar: 'بصمة SHA-256 بملح. الـ IP الخام مش بيتخزن أبدًا.',
        },
      },
    },
  ],
}
