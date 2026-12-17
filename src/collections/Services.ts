import type { CollectionConfig, PayloadRequest } from 'payload'

import { ownerVerified } from '../auth/require-2fa'
import { bilingualText } from '../fields/bilingualText'
import { makeRevalidateCollectionHooks } from '../hooks/revalidateContent'

/**
 * Services (`services`, data-model.md §2.5): freelance offers rendered on the
 * Services page and the Home services strip. `featuredOnHome` picks what the
 * strip shows; `startingPrice` is an optional bilingual label hidden cleanly
 * when blank (Q2) — never a fabricated number — and shown only while the
 * Site settings `showServicePrices` toggle is on.
 */

// FR-016a / data-model.md §1.1: every operation needs the fully verified owner
// session (password + 2FA code).
const verifiedOnly = async ({ req }: { req: PayloadRequest }) => ownerVerified({ req })

export const Services: CollectionConfig = {
  slug: 'services',
  labels: {
    singular: { en: 'Service', ar: 'خدمة' },
    plural: { en: 'Services', ar: 'الخدمات' },
  },
  admin: {
    // Payload only supports a flat top-level field here; the bilingual `title`
    // group would crash the title renderer, so US3 (T057) will revisit this.
    useAsTitle: 'status',
    defaultColumns: ['status', 'featuredOnHome', 'sortOrder', 'updatedAt'],
  },
  access: {
    read: verifiedOnly,
    create: verifiedOnly,
    update: verifiedOnly,
    delete: verifiedOnly,
  },
  // FR-019 (data-model.md §1.4): same tag as process-steps — one revalidation
  // drop covers the whole Services page.
  hooks: makeRevalidateCollectionHooks(['services']),
  fields: [
    bilingualText({
      name: 'title',
      label: { en: 'Title', ar: 'العنوان' },
      maxLength: 100,
      required: 'bothOnPublish',
    }),
    bilingualText({
      name: 'idealFor',
      label: { en: 'Ideal for', ar: 'مناسب لـ' },
      maxLength: 180,
      required: 'bothOnPublish',
      description: {
        en: 'Who this service fits best.',
        ar: 'مين أنسب شخص للخدمة دي.',
      },
    }),
    bilingualText({
      name: 'summary',
      label: { en: 'Summary', ar: 'الملخص' },
      maxLength: 500,
      required: 'bothOnPublish',
      textarea: true,
    }),
    {
      name: 'deliverables',
      type: 'array',
      maxRows: 6,
      labels: {
        singular: { en: 'Deliverable', ar: 'مخرج' },
        plural: { en: 'Deliverables', ar: 'المخرجات' },
      },
      fields: [
        bilingualText({
          name: 'item',
          label: { en: 'Item', ar: 'البند' },
          maxLength: 140,
          required: 'bothOnPublish',
        }),
      ],
    },
    bilingualText({
      name: 'startingPrice',
      label: { en: 'Starting price (optional)', ar: 'سعر البداية (اختياري)' },
      maxLength: 60,
      required: 'bothIfAnyOnPublish',
      description: {
        en: 'Free text, your own wording and currency, e.g. "From $1,500". Shown only while "Show starting prices on services" is on in Site settings; hidden when empty.',
        ar: 'نص حر بصياغتك وعملتك، مثال: "يبدأ من ١٥٠٠ دولار". بيظهر بس لما "اعرض أسعار البداية في الخدمات" تبقى شغالة في إعدادات الموقع، وبيختفي لما يبقى فاضي.',
      },
    }),
    bilingualText({
      name: 'timelineEstimate',
      label: { en: 'Timeline estimate (optional)', ar: 'المدة المتوقعة (اختياري)' },
      maxLength: 60,
      required: 'bothIfAnyOnPublish',
    }),
    {
      name: 'featuredOnHome',
      type: 'checkbox',
      defaultValue: true,
      label: { en: 'Featured on Home', ar: 'يظهر في الرئيسية' },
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
