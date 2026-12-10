import type { CollectionConfig, PayloadRequest } from 'payload'

import { ownerVerified } from '../auth/require-2fa'
import { bilingualText } from '../fields/bilingualText'
import { normalizeSlug, validateSlug } from '../fields/validators'
import { makeRevalidateCollectionHooks } from '../hooks/revalidateContent'

/**
 * Skill groups (`skill-groups`, data-model.md §2.1): the named buckets the Home
 * skills summary and the Resume group published skills under (e.g. "Frontend").
 * Public pages order groups and their skills by `sortOrder` ascending.
 */

// FR-016a / data-model.md §1.1: every operation needs the fully verified owner
// session (password + 2FA code). The public site never reads this through REST —
// only through the cached server-side readers with overrideAccess.
const verifiedOnly = async ({ req }: { req: PayloadRequest }) => ownerVerified({ req })

export const SkillGroups: CollectionConfig = {
  slug: 'skill-groups',
  labels: {
    singular: { en: 'Skill group', ar: 'مجموعة مهارات' },
    plural: { en: 'Skill groups', ar: 'مجموعات المهارات' },
  },
  admin: {
    useAsTitle: 'slug',
    defaultColumns: ['slug', 'status', 'sortOrder', 'updatedAt'],
  },
  access: {
    read: verifiedOnly,
    create: verifiedOnly,
    update: verifiedOnly,
    delete: verifiedOnly,
  },
  // FR-019 (data-model.md §1.4): drop the `skills` tag after every save/delete —
  // groups and skills share one tag because they always render together.
  hooks: makeRevalidateCollectionHooks(['skills']),
  fields: [
    // data-model.md §2.1 SkillGroups.slug (§1.3): unique, trimmed + lowercased
    // into lowercase ASCII kebab-case before validation.
    {
      name: 'slug',
      type: 'text',
      unique: true,
      required: true,
      label: { en: 'Slug', ar: 'الـ Slug' },
      validate: validateSlug,
      hooks: { beforeValidate: [normalizeSlug] },
    },
    bilingualText({
      name: 'name',
      label: { en: 'Name', ar: 'الاسم' },
      maxLength: 80,
      required: 'bothOnPublish',
    }),
    // data-model.md §1.2 (FR-018): ascending display order + draft/published gate.
    {
      name: 'sortOrder',
      type: 'number',
      required: true,
      defaultValue: 0,
      label: { en: 'Sort order', ar: 'ترتيب العرض' },
    },
    {
      name: 'status',
      type: 'select',
      required: true,
      defaultValue: 'draft',
      label: { en: 'Status', ar: 'الحالة' },
      options: [
        { value: 'draft', label: { en: 'Draft', ar: 'مسودة' } },
        { value: 'published', label: { en: 'Published', ar: 'منشور' } },
      ],
    },
  ],
}
