import type { CollectionConfig, PayloadRequest } from 'payload'

import { ownerVerified } from '../auth/require-2fa'
import { bilingualText } from '../fields/bilingualText'
import {
  normalizeSlug,
  validateRequiredOnPublish,
  validateSlug,
} from '../fields/validators'
import { makeRevalidateCollectionHooks } from '../hooks/revalidateContent'

/**
 * Skills (`skills`, data-model.md §2.2): stack chips rendered on the Resume, the
 * skills summary and every case study. The `slug` drives `/work?skill=<slug>`
 * (Q4), so it is unique and stays lowercase kebab-case.
 *
 * FR-016 anti-pattern guard: NO percentage, score or proficiency-bar fields —
 * skills are plain named chips, never measured "levels".
 */

// FR-016a / data-model.md §1.1: every operation needs the fully verified owner
// session (password + 2FA code).
const verifiedOnly = async ({ req }: { req: PayloadRequest }) => ownerVerified({ req })

export const Skills: CollectionConfig = {
  slug: 'skills',
  labels: {
    singular: { en: 'Skill', ar: 'مهارة' },
    plural: { en: 'Skills', ar: 'المهارات' },
  },
  admin: {
    useAsTitle: 'slug',
    defaultColumns: ['slug', 'group', 'status', 'sortOrder'],
  },
  access: {
    read: verifiedOnly,
    create: verifiedOnly,
    update: verifiedOnly,
    delete: verifiedOnly,
  },
  // FR-019 (data-model.md §1.4): same tag as skill-groups — one revalidation
  // drop covers both sides of the grouped skills summary.
  hooks: makeRevalidateCollectionHooks(['skills']),
  fields: [
    // data-model.md §2.2 Skills.slug (§1.3): unique, drives /work?skill=<slug>.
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
      maxLength: 60,
      required: 'bothOnPublish',
    }),
    // data-model.md §2.2 Skills.group: required once status === 'published' —
    // the relationship validator reuses the shared publish-gate (§1.2, FR-018).
    {
      name: 'group',
      type: 'relationship',
      relationTo: 'skill-groups',
      label: { en: 'Group', ar: 'المجموعة' },
      validate: validateRequiredOnPublish({
        en: 'Pick a skill group before publishing.',
        ar: 'اختار مجموعة للمهارة قبل النشر.',
      }) as never,
    },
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
