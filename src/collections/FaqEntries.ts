import type { CollectionConfig, PayloadRequest } from 'payload'

import { ownerVerified } from '../auth/require-2fa'
import { bilingualText } from '../fields/bilingualText'
import { trimToEmpty } from '../fields/validators'
import { makeRevalidateCollectionHooks } from '../hooks/revalidateContent'

/**
 * FAQ entries (`faq-entries`, data-model.md §2.8): bilingual answers grouped by
 * topic on `/faq`. The optional `aliases` rows are alternative English / Arabic /
 * Franco-Arabic phrasings stored for the Feature 008 "Ask me" search (FR-013) —
 * plain text, never shown on the page.
 */

// FR-016a / data-model.md §1.1: every operation needs the fully verified owner
// session (password + 2FA code).
const verifiedOnly = async ({ req }: { req: PayloadRequest }) => ownerVerified({ req })

export const FaqEntries: CollectionConfig = {
  slug: 'faq-entries',
  labels: {
    singular: { en: 'FAQ entry', ar: 'سؤال شائع' },
    plural: { en: 'FAQ entries', ar: 'الأسئلة الشائعة' },
  },
  admin: {
    useAsTitle: 'topic',
    defaultColumns: ['topic', 'featuredOnServices', 'status', 'sortOrder'],
  },
  access: {
    read: verifiedOnly,
    create: verifiedOnly,
    update: verifiedOnly,
    delete: verifiedOnly,
  },
  // FR-019 (data-model.md §1.4): drop the `faq` tag after every save/delete.
  hooks: makeRevalidateCollectionHooks(['faq']),
  fields: [
    {
      name: 'topic',
      type: 'select',
      required: true,
      label: { en: 'Topic', ar: 'الموضوع' },
      options: [
        { value: 'hiring', label: { en: 'Hiring', ar: 'التوظيف' } },
        { value: 'freelance', label: { en: 'Freelance', ar: 'الفريلانس' } },
        { value: 'pricing', label: { en: 'Pricing', ar: 'الأسعار' } },
        { value: 'technical', label: { en: 'Technical', ar: 'التقني' } },
        { value: 'general', label: { en: 'General', ar: 'عام' } },
      ],
    },
    bilingualText({
      name: 'question',
      label: { en: 'Question', ar: 'السؤال' },
      maxLength: 180,
      required: 'bothOnPublish',
    }),
    bilingualText({
      name: 'answer',
      label: { en: 'Answer', ar: 'الإجابة' },
      maxLength: 1500,
      required: 'bothOnPublish',
      textarea: true,
    }),
    {
      name: 'aliases',
      type: 'array',
      maxRows: 10,
      labels: {
        singular: { en: 'Alias', ar: 'صياغة بديلة' },
        plural: { en: 'Aliases', ar: 'صياغات بديلة' },
      },
      admin: {
        description: {
          en: 'Alternative phrasings for the future "Ask me" search. Not shown on the site.',
          ar: 'صياغات بديلة لمحرك "اسألني" المستقبلي. مش بتظهر في الموقع.',
        },
      },
      fields: [
        {
          name: 'phrase',
          type: 'text',
          required: true,
          maxLength: 140,
          label: { en: 'Phrase', ar: 'الصياغة' },
          hooks: { beforeValidate: [trimToEmpty] },
        },
      ],
    },
    {
      name: 'featuredOnServices',
      type: 'checkbox',
      defaultValue: false,
      label: { en: 'Featured on Services', ar: 'يظهر في صفحة الخدمات' },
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
