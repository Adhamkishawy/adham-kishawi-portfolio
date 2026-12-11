import type { GlobalConfig, PayloadRequest, TextFieldSingleValidation } from 'payload'

import { ownerVerified } from '../auth/require-2fa'
import { bilingualText } from '../fields/bilingualText'
import { makeRevalidateGlobalHook } from '../hooks/revalidateContent'

/**
 * Privacy policy (`privacy-policy`, data-model.md §3.2): the dashboard-editable
 * disclosures rendered on `/privacy`. Everything is live immediately (no draft
 * state), so every bilingual field is `required: 'both'`.
 */

// FR-016a / data-model.md §1.1: the global is readable and editable only with
// the fully verified owner session (password + 2FA code).
const verifiedOnly = async ({ req }: { req: PayloadRequest }) => ownerVerified({ req })

// YYYY-MM-DD with a real calendar date behind it (data-model.md §3.2):
// 2026-13-45 matches the shape but is not a date anyone updated the policy on.
const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/

const validateIsoDate: TextFieldSingleValidation = (value, args) => {
  const message =
    args?.req?.i18n?.language === 'ar'
      ? 'اكتب التاريخ بصيغة YYYY-MM-DD، زي 2026-12-10.'
      : 'Use the YYYY-MM-DD format, like 2026-12-10.'
  if (typeof value !== 'string' || !ISO_DATE_RE.test(value)) {
    return message
  }
  // Round-trip check: V8 rolls impossible dates over instead of returning NaN
  // (Date.parse('2026-02-30') is March 2nd), so only a real calendar date
  // re-serializes to exactly the input.
  const parsed = new Date(`${value}T00:00:00Z`)
  return Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== value
    ? message
    : true
}

export const PrivacyPolicy: GlobalConfig = {
  slug: 'privacy-policy',
  label: { en: 'Privacy policy', ar: 'سياسة الخصوصية' },
  access: {
    read: verifiedOnly,
    update: verifiedOnly,
  },
  // FR-019 (data-model.md §1.4): drop the `privacy-policy` tag after every save.
  hooks: {
    afterChange: [makeRevalidateGlobalHook(['privacy-policy'])],
  },
  fields: [
    {
      name: 'lastUpdated',
      type: 'text',
      required: true,
      maxLength: 20,
      label: { en: 'Last updated', ar: 'آخر تحديث' },
      validate: validateIsoDate,
      admin: {
        description: {
          en: 'YYYY-MM-DD, e.g. 2026-12-10',
          ar: 'YYYY-MM-DD، زي 2026-12-10',
        },
      },
    },
    bilingualText({
      name: 'intro',
      label: { en: 'Intro', ar: 'المقدمة' },
      maxLength: 600,
      required: 'both',
      textarea: true,
    }),
    {
      name: 'sections',
      type: 'array',
      minRows: 1,
      maxRows: 10,
      labels: {
        singular: { en: 'Section', ar: 'قسم' },
        plural: { en: 'Sections', ar: 'الأقسام' },
      },
      fields: [
        bilingualText({
          name: 'heading',
          label: { en: 'Heading', ar: 'العنوان' },
          maxLength: 100,
          required: 'both',
        }),
        bilingualText({
          name: 'body',
          label: { en: 'Body', ar: 'النص' },
          maxLength: 2000,
          required: 'both',
          textarea: true,
        }),
      ],
    },
  ],
}
