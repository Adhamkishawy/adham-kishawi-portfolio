import type { Access, CollectionConfig } from 'payload'

/**
 * The single owner account (data-model.md §2). No registration exists: the account is
 * created once by the seed with `overrideAccess` (src/seed/run-seed.ts) and `access.create`
 * stays closed forever, so `/admin/create-first-user` never works (FR-016).
 *
 * T052 (US3): 5 failures / 15 minutes lock (FR-017) and self-only read/update. Password
 * hashing iterations are a Payload-wide setting in payload.config.ts (T012 spike results),
 * not a collection option.
 */

/**
 * Limit an operation to the requester's own document. Returns a where-constraint rather
 * than a boolean so both `find` and `findByID` stay scoped to self.
 */
const selfOnly: Access = ({ req }) => (req.user ? { id: { equals: req.user.id } } : false)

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
    // FR-017: 5 consecutive failures lock the account for 15 minutes. Password failures
    // are counted by Payload here; 2FA code failures join the same lock in T055.
    maxLoginAttempts: 5,
    lockTime: 900000,
  },
  access: {
    // FR-016: exactly one owner, no public sign-up. The seed bypasses this once.
    create: () => false,
    // Reads and writes are limited to the owner's own document.
    read: selfOnly,
    update: selfOnly,
    // The one account must never disappear (FR-016), and a lock must hold until it
    // expires on its own after lockTime (FR-017) — so no force delete or unlock.
    delete: () => false,
    unlock: () => false,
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
    // data-model.md OwnerAccount.twoFactor.*: the fields arrive with T055 (batch B,
    // custom 2FA per the T047 spike decision). `twoFactor.secret` will be AES-GCM
    // encrypted with TOTP_ENCRYPTION_KEY and hidden from every API read (FR-020).
  ],
}
