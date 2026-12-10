import type { CollectionConfig, PayloadRequest } from 'payload'

import { ownerVerified } from '../auth/require-2fa'
import { bilingualText } from '../fields/bilingualText'
import { makeRevalidateCollectionHooks } from '../hooks/revalidateContent'

/**
 * Experience & education (`timeline-entries`, data-model.md §2.4): one record
 * per job or degree, shared by the About compact timeline and the print-friendly
 * Resume. Lower `sortOrder` appears higher on the public timeline (newest first).
 */

// FR-016a / data-model.md §1.1: every operation needs the fully verified owner
// session (password + 2FA code).
const verifiedOnly = async ({ req }: { req: PayloadRequest }) => ownerVerified({ req })

export const TimelineEntries: CollectionConfig = {
  slug: 'timeline-entries',
  labels: {
    singular: { en: 'Timeline entry', ar: 'مدخل سيرة' },
    plural: { en: 'Experience & education', ar: 'الخبرة والتعليم' },
  },
  admin: {
    useAsTitle: 'entryType',
    defaultColumns: ['entryType', 'status', 'sortOrder', 'updatedAt'],
  },
  access: {
    read: verifiedOnly,
    create: verifiedOnly,
    update: verifiedOnly,
    delete: verifiedOnly,
  },
  // FR-019 (data-model.md §1.4): drop the `timeline` tag after every save/delete.
  hooks: makeRevalidateCollectionHooks(['timeline']),
  fields: [
    {
      name: 'entryType',
      type: 'select',
      required: true,
      label: { en: 'Type', ar: 'النوع' },
      options: [
        { value: 'experience', label: { en: 'Experience', ar: 'خبرة' } },
        { value: 'education', label: { en: 'Education', ar: 'تعليم' } },
      ],
    },
    bilingualText({
      name: 'organization',
      label: { en: 'Organization', ar: 'الجهة' },
      maxLength: 100,
      required: 'bothOnPublish',
    }),
    bilingualText({
      name: 'title',
      label: { en: 'Title', ar: 'المسمى' },
      maxLength: 100,
      required: 'bothOnPublish',
      description: {
        en: 'The role (experience) or the degree (education).',
        ar: 'الدور في الخبرة أو الشهادة في التعليم.',
      },
    }),
    bilingualText({
      name: 'timeframe',
      label: { en: 'Timeframe', ar: 'الفترة' },
      maxLength: 60,
      required: 'bothOnPublish',
      description: { en: 'E.g. "2024 – Present"', ar: 'مثال: "٢٠٢٤ – الآن"' },
    }),
    bilingualText({
      name: 'location',
      label: { en: 'Location (optional)', ar: 'المكان (اختياري)' },
      maxLength: 80,
      required: 'bothIfAnyOnPublish',
    }),
    {
      name: 'highlights',
      type: 'array',
      maxRows: 5,
      labels: {
        singular: { en: 'Highlight', ar: 'نقطة بارزة' },
        plural: { en: 'Highlights', ar: 'النقاط البارزة' },
      },
      fields: [
        bilingualText({
          name: 'text',
          label: { en: 'Text', ar: 'النص' },
          maxLength: 220,
          required: 'bothOnPublish',
        }),
      ],
    },
    {
      name: 'sortOrder',
      type: 'number',
      required: true,
      defaultValue: 0,
      label: { en: 'Sort order', ar: 'ترتيب العرض' },
      admin: {
        description: {
          en: '0 = newest / top of timeline',
          ar: '٠ = الأحدث في أعلى السيرة',
        },
      },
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
