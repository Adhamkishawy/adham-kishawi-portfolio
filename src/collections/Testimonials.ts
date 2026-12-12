import type { CollectionConfig, PayloadRequest } from 'payload'

import { ownerVerified } from '../auth/require-2fa'
import { bilingualText } from '../fields/bilingualText'
import { makeRevalidateCollectionHooks } from '../hooks/revalidateContent'

/**
 * Testimonials (`testimonials`, data-model.md §2.7): real client quotes only
 * (Principle VIII — no fabricated endorsements). The honesty gate lives in the
 * public readers (FR-021): fewer than 2 published entries means NO testimonial
 * section anywhere, so a single quote never looks like cherry-picking.
 */

// FR-016a / data-model.md §1.1: every operation needs the fully verified owner
// session (password + 2FA code).
const verifiedOnly = async ({ req }: { req: PayloadRequest }) => ownerVerified({ req })

export const Testimonials: CollectionConfig = {
  slug: 'testimonials',
  labels: {
    singular: { en: 'Testimonial', ar: 'رأي عميل' },
    plural: { en: 'Testimonials', ar: 'آراء العملاء' },
  },
  admin: {
    // Payload only supports a flat top-level field here; the bilingual
    // `authorName` group would crash the title renderer, so US3 (T057) will
    // revisit this.
    useAsTitle: 'status',
    defaultColumns: ['status', 'sortOrder', 'updatedAt'],
  },
  access: {
    read: verifiedOnly,
    create: verifiedOnly,
    update: verifiedOnly,
    delete: verifiedOnly,
  },
  // FR-019 (data-model.md §1.4): drop the `testimonials` tag after every
  // save/delete — Home re-checks the >= 2 gate on the fresh list.
  hooks: makeRevalidateCollectionHooks(['testimonials']),
  fields: [
    bilingualText({
      name: 'authorName',
      label: { en: 'Author name', ar: 'اسم صاحب الرأي' },
      maxLength: 80,
      required: 'bothOnPublish',
    }),
    bilingualText({
      name: 'authorRole',
      label: { en: 'Author role', ar: 'دور صاحب الرأي' },
      maxLength: 100,
      required: 'bothOnPublish',
    }),
    bilingualText({
      name: 'companyOrContext',
      label: { en: 'Company / context (optional)', ar: 'الشركة / السياق (اختياري)' },
      maxLength: 100,
      required: 'bothIfAnyOnPublish',
    }),
    bilingualText({
      name: 'quote',
      label: { en: 'Quote', ar: 'الاقتباس' },
      maxLength: 600,
      required: 'bothOnPublish',
      textarea: true,
    }),
    bilingualText({
      name: 'resultHighlight',
      label: { en: 'Result highlight (optional)', ar: 'أبرز نتيجة (اختياري)' },
      maxLength: 120,
      required: 'bothIfAnyOnPublish',
    }),
    {
      name: 'relatedProject',
      type: 'relationship',
      relationTo: 'projects',
      label: { en: 'Related project', ar: 'المشروع المرتبط' },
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
