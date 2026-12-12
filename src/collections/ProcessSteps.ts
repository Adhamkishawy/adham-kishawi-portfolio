import type { CollectionConfig, PayloadRequest } from 'payload'

import { ownerVerified } from '../auth/require-2fa'
import { bilingualText } from '../fields/bilingualText'
import { makeRevalidateCollectionHooks } from '../hooks/revalidateContent'

/**
 * Process steps (`process-steps`, data-model.md §2.6): the numbered "how we'll
 * work" flow on the Services page. `stepNumber` is the number visitors see
 * (starting at 1); `sortOrder` orders the steps in lists.
 */

// FR-016a / data-model.md §1.1: every operation needs the fully verified owner
// session (password + 2FA code).
const verifiedOnly = async ({ req }: { req: PayloadRequest }) => ownerVerified({ req })

export const ProcessSteps: CollectionConfig = {
  slug: 'process-steps',
  labels: {
    singular: { en: 'Process step', ar: 'خطوة عمل' },
    plural: { en: 'Process steps', ar: 'خطوات العمل' },
  },
  admin: {
    useAsTitle: 'stepNumber',
    defaultColumns: ['stepNumber', 'status', 'sortOrder', 'updatedAt'],
  },
  access: {
    read: verifiedOnly,
    create: verifiedOnly,
    update: verifiedOnly,
    delete: verifiedOnly,
  },
  // FR-019 (data-model.md §1.4): shares the `services` tag with Services.
  hooks: makeRevalidateCollectionHooks(['services']),
  fields: [
    {
      name: 'stepNumber',
      type: 'number',
      required: true,
      min: 1,
      label: { en: 'Step number', ar: 'رقم الخطوة' },
    },
    bilingualText({
      name: 'title',
      label: { en: 'Title', ar: 'العنوان' },
      maxLength: 80,
      required: 'bothOnPublish',
    }),
    bilingualText({
      name: 'description',
      label: { en: 'Description', ar: 'الوصف' },
      maxLength: 400,
      required: 'bothOnPublish',
      textarea: true,
    }),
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
