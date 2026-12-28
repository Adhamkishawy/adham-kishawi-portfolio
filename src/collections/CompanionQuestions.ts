import type { CollectionConfig, PayloadRequest } from 'payload'

import { ownerVerified } from '../auth/require-2fa'

/**
 * What visitors asked the companion and he could not answer
 * (specs/014-companion-guide decision 4, FR-005): the words, the language, the
 * page and how often. Never who asked. Rows are written only by the server
 * action, already cleaned of addresses and numbers, and leave 90 days after
 * the question was last asked (src/lib/ask/forget.ts).
 */
const verifiedOnly = async ({ req }: { req: PayloadRequest }) => ownerVerified({ req })

export const CompanionQuestions: CollectionConfig = {
  slug: 'companion-questions',
  defaultSort: '-updatedAt',
  labels: {
    singular: { en: 'Unanswered question', ar: 'سؤال من غير إجابة' },
    plural: { en: 'Unanswered questions', ar: 'أسئلة من غير إجابة' },
  },
  admin: {
    useAsTitle: 'question',
    defaultColumns: ['question', 'times', 'locale', 'page', 'updatedAt'],
    description: {
      en: 'Questions the companion had no answer for, without any name. Add the answer to your FAQ and he will know it next time. Each one is deleted after 90 days.',
      ar: 'أسئلة الشخصية معرفتش ترد عليها، من غير اسم اللي سأل. ضيف الإجابة في الأسئلة الشائعة وهي ترد بيها المرة الجاية. كل سؤال بيتمسح بعد 90 يوم.',
    },
  },
  access: {
    read: verifiedOnly,
    create: () => false,
    update: () => false,
    delete: verifiedOnly,
  },
  fields: [
    {
      name: 'question',
      type: 'text',
      required: true,
      maxLength: 200,
      label: { en: 'Question', ar: 'السؤال' },
    },
    {
      name: 'times',
      type: 'number',
      required: true,
      defaultValue: 1,
      label: { en: 'Asked', ar: 'اتسأل كام مرة' },
    },
    {
      name: 'locale',
      type: 'select',
      required: true,
      label: { en: 'Language', ar: 'اللغة' },
      options: [
        { value: 'en', label: { en: 'English', ar: 'الإنجليزية' } },
        { value: 'ar', label: { en: 'Arabic', ar: 'العربية' } },
      ],
    },
    {
      name: 'page',
      type: 'text',
      maxLength: 80,
      label: { en: 'Asked on', ar: 'اتسأل في صفحة' },
    },
  ],
}
