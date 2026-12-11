import type { GlobalConfig, PayloadRequest } from 'payload'

import { ownerVerified } from '../auth/require-2fa'
import { bilingualText } from '../fields/bilingualText'
import {
  combineTextValidations,
  trimToEmpty,
  validateAltPairOnPublish,
  validateAssetRef,
} from '../fields/validators'
import { makeRevalidateGlobalHook } from '../hooks/revalidateContent'

/**
 * About & resume profile (`about-profile`, data-model.md §3.1): the one global
 * behind the Home hero (headline + two intent CTAs), the About page (story,
 * real photo, values, spoken languages) and the Resume summary. All bilingual
 * fields are `required: 'both'` — a global is always "live", so there is no
 * draft state to lean on (§1.2).
 *
 * The photo is Adham's real public photo (`/images/...` or `https://...`);
 * `references/` photos are private and never published.
 */

// FR-016a / data-model.md §1.1: the global is readable and editable only with
// the fully verified owner session (password + 2FA code).
const verifiedOnly = async ({ req }: { req: PayloadRequest }) => ownerVerified({ req })

export const AboutProfile: GlobalConfig = {
  slug: 'about-profile',
  label: { en: 'About & resume profile', ar: 'الملف الشخصي والسيرة الذاتية' },
  access: {
    read: verifiedOnly,
    update: verifiedOnly,
  },
  // FR-019 (data-model.md §1.4): drop the `about-profile` tag after every save.
  hooks: {
    afterChange: [makeRevalidateGlobalHook(['about-profile'])],
  },
  fields: [
    bilingualText({
      name: 'heroHeadline',
      label: { en: 'Hero headline', ar: 'عنوان الواجهة' },
      maxLength: 140,
      required: 'both',
    }),
    bilingualText({
      name: 'primaryCtaHiring',
      label: { en: 'Primary CTA — hiring teams', ar: 'الزر الأساسي — التوظيف' },
      maxLength: 50,
      required: 'both',
      description: { en: 'E.g. "For hiring teams"', ar: 'مثال: "لشركات التوظيف"' },
    }),
    bilingualText({
      name: 'primaryCtaClient',
      label: { en: 'Primary CTA — clients', ar: 'الزر الأساسي — العملاء' },
      maxLength: 50,
      required: 'both',
      description: { en: 'E.g. "Start a project"', ar: 'مثال: "ابدأ مشروعك"' },
    }),
    bilingualText({
      name: 'story',
      label: { en: 'Story', ar: 'القصة' },
      maxLength: 2500,
      required: 'both',
      textarea: true,
    }),
    // FR-025: globals have no draft state, so a filled photo ALWAYS needs the
    // paired bilingual alt (enforce: 'always', data-model.md §1.3).
    {
      name: 'photoSrc',
      type: 'text',
      label: { en: 'Photo', ar: 'الصورة' },
      validate: combineTextValidations(
        validateAssetRef,
        validateAltPairOnPublish({ altField: 'photoAlt', enforce: 'always' }),
      ),
      hooks: { beforeValidate: [trimToEmpty] },
      admin: {
        description: {
          en: 'A real public photo: /images/... path or an https:// link.',
          ar: 'صورة حقيقية عامة: مسار /images/... أو لينك https://',
        },
      },
    },
    bilingualText({
      name: 'photoAlt',
      label: { en: 'Photo alt text', ar: 'النص البديل للصورة' },
      maxLength: 160,
      required: 'bothIfAny',
    }),
    {
      name: 'values',
      type: 'array',
      maxRows: 6,
      labels: {
        singular: { en: 'Value', ar: 'قيمة' },
        plural: { en: 'Values', ar: 'القيم' },
      },
      fields: [
        bilingualText({
          name: 'title',
          label: { en: 'Title', ar: 'العنوان' },
          maxLength: 80,
          required: 'both',
        }),
        bilingualText({
          name: 'description',
          label: { en: 'Description', ar: 'الوصف' },
          maxLength: 240,
          required: 'both',
          textarea: true,
        }),
      ],
    },
    {
      name: 'spokenLanguages',
      type: 'array',
      maxRows: 4,
      labels: {
        singular: { en: 'Language', ar: 'لغة' },
        plural: { en: 'Languages', ar: 'اللغات' },
      },
      fields: [
        bilingualText({
          name: 'language',
          label: { en: 'Language', ar: 'اللغة' },
          maxLength: 50,
          required: 'both',
        }),
        bilingualText({
          name: 'level',
          label: { en: 'Level', ar: 'المستوى' },
          maxLength: 50,
          required: 'both',
        }),
      ],
    },
    bilingualText({
      name: 'resumeSummary',
      label: { en: 'Resume summary', ar: 'ملخص السيرة الذاتية' },
      maxLength: 600,
      required: 'both',
      textarea: true,
    }),
    {
      name: 'cvPdfEn',
      type: 'text',
      label: { en: 'CV PDF — English', ar: 'سيرة PDF — إنجليزي' },
      validate: validateAssetRef,
      hooks: { beforeValidate: [trimToEmpty] },
    },
    {
      name: 'cvPdfAr',
      type: 'text',
      label: { en: 'CV PDF — Arabic', ar: 'سيرة PDF — عربي' },
      validate: validateAssetRef,
      hooks: { beforeValidate: [trimToEmpty] },
    },
  ],
}
