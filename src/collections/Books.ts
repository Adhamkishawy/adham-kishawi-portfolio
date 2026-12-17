import type { CollectionConfig, PayloadRequest } from 'payload'

import { ownerVerified } from '../auth/require-2fa'
import { bilingualText } from '../fields/bilingualText'
import { makeRevalidateCollectionHooks } from '../hooks/revalidateContent'
import { DEFAULT_SPINE_COLOR, SPINE_COLORS, SPINE_PALETTE } from '../lib/bookshelf'

/**
 * Books (`books`): the real books on Adham's shelf, rendered as typographic
 * spines on the About page ("My bookshelf / مكتبتي"). No cover images (they
 * are copyrighted) and no reviews or notes: the shelf only shows what he reads.
 * `spineColor` picks a curated cloth tone (src/lib/bookshelf.ts) whose spine
 * text colour already clears WCAG AA in both themes.
 */

// FR-016a / data-model.md §1.1: every operation needs the fully verified owner
// session (password + 2FA code).
const verifiedOnly = async ({ req }: { req: PayloadRequest }) => ownerVerified({ req })

export const Books: CollectionConfig = {
  slug: 'books',
  labels: {
    singular: { en: 'Book', ar: 'كتاب' },
    plural: { en: 'Books', ar: 'الكتب' },
  },
  admin: {
    // Payload only supports a flat top-level field here; the bilingual `title`
    // group would crash the title renderer (same as Services / Testimonials).
    useAsTitle: 'status',
    defaultColumns: ['status', 'favorite', 'shelfOrder', 'updatedAt'],
  },
  access: {
    read: verifiedOnly,
    create: verifiedOnly,
    update: verifiedOnly,
    delete: verifiedOnly,
  },
  // FR-019 (data-model.md §1.4): drop the `books` tag after every save/delete.
  hooks: makeRevalidateCollectionHooks(['books']),
  fields: [
    bilingualText({
      name: 'title',
      label: { en: 'Title', ar: 'العنوان' },
      maxLength: 80,
      required: 'both',
    }),
    bilingualText({
      name: 'author',
      label: { en: 'Author', ar: 'المؤلف' },
      maxLength: 80,
      required: 'both',
    }),
    {
      name: 'year',
      type: 'number',
      min: 1000,
      max: 2100,
      label: { en: 'Year (optional)', ar: 'سنة النشر (اختياري)' },
      admin: {
        description: {
          en: 'First publication year. Leave empty when unsure.',
          ar: 'سنة أول نشر. سيبها فاضية لو مش متأكد.',
        },
      },
    },
    {
      name: 'spineColor',
      type: 'select',
      required: true,
      defaultValue: DEFAULT_SPINE_COLOR,
      label: { en: 'Spine colour', ar: 'لون الكعب' },
      options: SPINE_COLORS.map((value) => ({ value, label: SPINE_PALETTE[value].label })),
    },
    {
      name: 'favorite',
      type: 'checkbox',
      defaultValue: false,
      label: { en: 'Favourite (gilt band on the spine)', ar: 'من المفضلين (شريط دهبي على الكعب)' },
    },
    {
      name: 'shelfOrder',
      type: 'number',
      required: true,
      defaultValue: 0,
      label: { en: 'Shelf order', ar: 'ترتيب على الرف' },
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
