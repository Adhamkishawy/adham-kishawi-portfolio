import type { CollectionConfig, PayloadRequest } from 'payload'

import { ownerVerified } from '../auth/require-2fa'
import { bilingualText } from '../fields/bilingualText'
import {
  combineTextValidations,
  normalizeSlug,
  trimToEmpty,
  validateDecisionCount,
  validateAltPairOnPublish,
  validateAssetRef,
  validateHttpsUrl,
  validateRequiredOnPublish,
  validateSlug,
} from '../fields/validators'
import { projectPictureEndpoint } from '../endpoints/project-picture'
import { makeRevalidateCollectionHooks } from '../hooks/revalidateContent'

/**
 * Projects & case studies (`projects`, data-model.md §2.3): one bilingual record
 * per project, rendered as a card on Home/Work and as the fixed 9-part case
 * study at `/work/<slug>`. The slug is shared between the EN and AR detail pages
 * (FR-009); drafts stay hidden publicly (FR-018) and unpublished/unknown slugs
 * 404. Optional sections (decisions, diagram, hard part, learnings, visuals)
 * hide cleanly when empty (Q1), and NDA projects simply leave `liveUrl`/
 * `repoUrl` blank (FR-008).
 */

// FR-016a / data-model.md §1.1: every operation needs the fully verified owner
// session (password + 2FA code).
const verifiedOnly = async ({ req }: { req: PayloadRequest }) => ownerVerified({ req })

export const Projects: CollectionConfig = {
  slug: 'projects',
  labels: {
    singular: { en: 'Project', ar: 'مشروع' },
    plural: { en: 'Projects & case studies', ar: 'المشاريع ودراسات الحالة' },
  },
  admin: {
    useAsTitle: 'slug',
    defaultColumns: ['slug', 'category', 'featured', 'status', 'sortOrder'],
  },
  access: {
    read: verifiedOnly,
    create: verifiedOnly,
    update: verifiedOnly,
    delete: verifiedOnly,
  },
  // FR-019 (data-model.md §1.4): drop the `projects` tag after every save/delete.
  hooks: makeRevalidateCollectionHooks(['projects']),
  // Picture uploads (specs/011-work-orbit US2): POST /api/projects/picture.
  endpoints: [projectPictureEndpoint],
  fields: [
    // --- Identity & listing (data-model.md §2.3) ---
    {
      name: 'slug',
      type: 'text',
      unique: true,
      required: true,
      label: { en: 'Slug', ar: 'الـ Slug' },
      validate: validateSlug,
      hooks: { beforeValidate: [normalizeSlug] },
    },
    {
      name: 'category',
      type: 'select',
      required: true,
      label: { en: 'Category', ar: 'التصنيف' },
      options: [
        { value: 'client', label: { en: 'Client work', ar: 'شغل عملاء' } },
        { value: 'product', label: { en: 'Product', ar: 'منتج' } },
        {
          value: 'open-source',
          label: { en: 'Open source', ar: 'مفتوح المصدر' },
        },
      ],
    },
    // Home shows up to 3 published featured projects by `sortOrder` asc (§5).
    {
      name: 'featured',
      type: 'checkbox',
      defaultValue: false,
      label: { en: 'Featured', ar: 'مميز' },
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
    bilingualText({
      name: 'title',
      label: { en: 'Title', ar: 'العنوان' },
      maxLength: 100,
      required: 'bothOnPublish',
    }),
    bilingualText({
      name: 'summary',
      label: { en: 'Summary', ar: 'الملخص' },
      maxLength: 240,
      required: 'bothOnPublish',
      textarea: true,
      description: {
        en: 'Card summary shown on Home and Work.',
        ar: 'الملخص اللي بيظهر في كروت الرئيسية وصفحة الأعمال.',
      },
    }),
    bilingualText({
      name: 'outcomeHeadline',
      label: { en: 'Outcome headline', ar: 'عنوان النتيجة' },
      maxLength: 140,
      required: 'bothOnPublish',
      description: {
        en: 'One crisp outcome line shown on cards (FR-004).',
        ar: 'سطر نتيجة مختصر يظهر على الكروت (FR-004).',
      },
    }),

    // --- TL;DR card (FR-007 part 1, FR-008 NDA) ---
    {
      name: 'isNda',
      type: 'checkbox',
      defaultValue: false,
      label: { en: 'Confidential (NDA)', ar: 'سري (NDA)' },
    },
    bilingualText({
      name: 'clientOrContext',
      label: { en: 'Client / context', ar: 'العميل / السياق' },
      maxLength: 80,
      required: 'bothOnPublish',
      description: {
        en: 'Client name or an anonymized label, like "Confidential fintech client".',
        ar: 'اسم العميل أو وصف مبطّل، زي "عميل سري في مجال التكنولوجيا المالية".',
      },
    }),
    {
      name: 'year',
      type: 'text',
      maxLength: 20,
      label: { en: 'Year', ar: 'السنة' },
      validate: validateRequiredOnPublish({
        en: 'Add the year before publishing, like 2026 or 2025–2026.',
        ar: 'اكتب السنة قبل النشر، زي 2026 أو 2025–2026.',
      }),
      hooks: { beforeValidate: [trimToEmpty] },
    },
    bilingualText({
      name: 'duration',
      label: { en: 'Duration', ar: 'المدة' },
      maxLength: 60,
      required: 'bothOnPublish',
    }),
    bilingualText({
      name: 'role',
      label: { en: 'Role', ar: 'الدور' },
      maxLength: 80,
      required: 'bothOnPublish',
    }),
    bilingualText({
      name: 'teamSize',
      label: { en: 'Team size', ar: 'حجم الفريق' },
      maxLength: 60,
      required: 'bothOnPublish',
    }),
    // Stack chips: each skill links to /work?skill=<slug> (Q4).
    {
      name: 'skills',
      type: 'relationship',
      relationTo: 'skills',
      hasMany: true,
      label: { en: 'Stack / skills', ar: 'التقنيات / المهارات' },
    },
    {
      name: 'liveUrl',
      type: 'text',
      label: { en: 'Live URL', ar: 'لينك الموقع' },
      validate: validateHttpsUrl,
      hooks: { beforeValidate: [trimToEmpty] },
      admin: {
        description: {
          en: 'Optional https:// link. Leave empty for NDA projects.',
          ar: 'لينك https:// اختياري. سيبه فاضي في مشاريع الـ NDA.',
        },
      },
    },
    {
      name: 'repoUrl',
      type: 'text',
      label: { en: 'Repository URL', ar: 'لينك الكود' },
      validate: validateHttpsUrl,
      hooks: { beforeValidate: [trimToEmpty] },
      admin: {
        description: {
          en: 'Optional https:// link. Leave empty for NDA projects.',
          ar: 'لينك https:// اختياري. سيبه فاضي في مشاريع الـ NDA.',
        },
      },
    },
    // FR-007 part 1 / Q1: at most 3 verified metrics — never fabricated (P-VIII).
    {
      name: 'metrics',
      type: 'array',
      maxRows: 3,
      labels: {
        singular: { en: 'Result', ar: 'نتيجة' },
        plural: { en: 'Results', ar: 'النتائج' },
      },
      fields: [
        bilingualText({
          name: 'value',
          label: { en: 'Value', ar: 'القيمة' },
          maxLength: 40,
          required: 'bothOnPublish',
          description: { en: 'E.g. "4.1s → 1.3s"', ar: 'مثال: "4.1s → 1.3s"' },
        }),
        bilingualText({
          name: 'label',
          label: { en: 'Label', ar: 'الوصف' },
          maxLength: 80,
          required: 'bothOnPublish',
          description: { en: 'E.g. "Mobile LCP"', ar: 'مثال: "LCP على الموبايل"' },
        }),
        bilingualText({
          name: 'source',
          label: { en: 'Source', ar: 'المصدر' },
          maxLength: 80,
          required: 'bothIfAnyOnPublish',
          description: {
            en: 'Where the number comes from / timeframe.',
            ar: 'مصدر الرقم أو الفترة الزمنية.',
          },
        }),
      ],
    },

    // --- Core narrative: required on publish (Q1) ---
    bilingualText({
      name: 'contextProblem',
      label: { en: 'Context & problem', ar: 'السياق والمشكلة' },
      maxLength: 2000,
      required: 'bothOnPublish',
      textarea: true,
    }),
    bilingualText({
      name: 'roleAndAi',
      label: { en: 'My role & the AI part', ar: 'دوري ودور الذكاء الاصطناعي' },
      maxLength: 2000,
      required: 'bothOnPublish',
      textarea: true,
      description: {
        en: 'What Adham did and what AI tools did — stated explicitly (Principle VII).',
        ar: 'أدهم عمل إيه وأدوات الذكاء الاصطناعي عملت إيه — بوضوح (المبدأ السابع).',
      },
    }),
    bilingualText({
      name: 'outcome',
      label: { en: 'Outcome', ar: 'النتيجة' },
      maxLength: 2000,
      required: 'bothOnPublish',
      textarea: true,
    }),

    // --- Optional narrative & visuals: hidden cleanly when empty (Q1) ---
    // FR-007 part 4: none, or 2 to 4 key decisions.
    {
      name: 'decisions',
      type: 'array',
      maxRows: 4,
      validate: validateDecisionCount,
      labels: {
        singular: { en: 'Decision', ar: 'قرار' },
        plural: { en: 'Decisions', ar: 'القرارات' },
      },
      fields: [
        bilingualText({
          name: 'decision',
          label: { en: 'Decision', ar: 'القرار' },
          maxLength: 140,
          required: 'bothOnPublish',
        }),
        bilingualText({
          name: 'alternatives',
          label: { en: 'Alternatives considered', ar: 'البدايل المتاحة' },
          maxLength: 400,
          required: 'bothOnPublish',
          textarea: true,
        }),
        bilingualText({
          name: 'rationale',
          label: { en: 'Why', ar: 'ليه' },
          maxLength: 500,
          required: 'bothOnPublish',
          textarea: true,
        }),
      ],
    },
    // Optional architecture/flow diagram inside part 4. FR-025: once the src is
    // filled, publishing requires the paired bilingual alt (§1.3).
    {
      name: 'diagramSrc',
      type: 'text',
      label: { en: 'Diagram', ar: 'المخطط' },
      validate: combineTextValidations(
        validateAssetRef,
        validateAltPairOnPublish({ altField: 'diagramAlt' }),
      ),
      hooks: { beforeValidate: [trimToEmpty] },
    },
    bilingualText({
      name: 'diagramAlt',
      label: { en: 'Diagram alt text', ar: 'النص البديل للمخطط' },
      maxLength: 160,
      required: 'bothIfAnyOnPublish',
    }),
    bilingualText({
      name: 'hardPart',
      label: { en: 'The hard part', ar: 'أصعب جزء' },
      maxLength: 2000,
      required: 'bothIfAnyOnPublish',
      textarea: true,
    }),
    // Language-neutral code / before-after excerpt: rendered LTR in a <pre>.
    {
      name: 'hardPartSnippet',
      type: 'textarea',
      maxLength: 2500,
      label: { en: 'Code snippet', ar: 'مقتطف الكود' },
      admin: {
        description: {
          en: 'Code or before/after excerpt. Rendered left-to-right, never translated.',
          ar: 'كود أو مقارنة قبل/بعد. بيتعرض من الشمال لليمين ومش بيتترجم.',
        },
      },
    },
    bilingualText({
      name: 'hardPartSnippetCaption',
      label: { en: 'Snippet caption', ar: 'تعليق المقتطف' },
      maxLength: 140,
      required: 'bothIfAnyOnPublish',
    }),
    bilingualText({
      name: 'learnings',
      label: { en: 'What I learned', ar: 'اتعلمت إيه' },
      maxLength: 1500,
      required: 'bothIfAnyOnPublish',
      textarea: true,
    }),
    // FR-007 part 8: at most 6 visuals, never mirrored (Principle II).
    {
      name: 'visuals',
      type: 'array',
      maxRows: 6,
      labels: {
        singular: { en: 'Visual', ar: 'عنصر بصري' },
        plural: { en: 'Visuals', ar: 'العناصر البصرية' },
      },
      fields: [
        {
          name: 'kind',
          type: 'select',
          defaultValue: 'image',
          label: { en: 'Kind', ar: 'النوع' },
          options: [
            { value: 'image', label: { en: 'Image', ar: 'صورة' } },
            { value: 'video', label: { en: 'Video', ar: 'فيديو' } },
          ],
        },
        {
          name: 'layout',
          type: 'select',
          defaultValue: 'standard',
          label: { en: 'Layout', ar: 'التنسيق' },
          options: [
            { value: 'standard', label: { en: 'Standard', ar: 'عادي' } },
            { value: 'mobile', label: { en: 'Mobile', ar: 'موبايل' } },
            { value: 'rtl-ltr', label: { en: 'RTL / LTR side-by-side', ar: 'يمين-يسار / يسار-يمين' } },
          ],
        },
        // FR-025: an image src requires the paired bilingual alt on publish; a
        // video row needs none (its caption covers description duties).
        {
          name: 'src',
          type: 'text',
          required: true,
          label: { en: 'Picture', ar: 'الصورة' },
          admin: { components: { Field: '/components/admin/PictureField#PictureField' } },
          validate: combineTextValidations(
            validateAssetRef,
            validateAltPairOnPublish({
              altField: 'alt',
              kindField: 'kind',
              requiredKind: 'image',
            }),
          ),
          hooks: { beforeValidate: [trimToEmpty] },
        },
        bilingualText({
          name: 'alt',
          label: { en: 'Alt text', ar: 'النص البديل' },
          maxLength: 160,
          required: 'bothIfAnyOnPublish',
        }),
        bilingualText({
          name: 'caption',
          label: { en: 'Caption', ar: 'التعليق' },
          maxLength: 220,
          required: 'bothIfAnyOnPublish',
        }),
      ],
    },
  ],
}
