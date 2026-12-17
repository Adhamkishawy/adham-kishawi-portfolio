import type { GlobalConfig, PayloadRequest } from 'payload'

import { ownerVerified } from '../auth/require-2fa'
import { bilingualText } from '../fields/bilingualText'
import {
  lowercaseTrim,
  trimToEmpty,
  validateEmail,
  validatePhone,
  validateSocialUrl,
} from '../fields/validators'
import { revalidateSiteSettings } from '../hooks/revalidateSiteSettings'

/**
 * The one site-wide settings record (data-model.md §1). Edited in the dashboard, read by every
 * public page through the server-side local API (src/lib/settings.ts), never through REST.
 *
 * Format validation and save hooks (T041/T042) live in src/fields/validators.ts; the
 * afterChange hook (T043, src/hooks/revalidateSiteSettings.ts) drops the site-settings
 * cache locally and on the live site on every save.
 */
// FR-019 + FR-016a (T055): the REST endpoint rejects unauthenticated requests, and
// even a logged-in owner needs a fully verified session (password + code) — the
// public site keeps reading through src/lib/settings.ts with overrideAccess.
const verifiedOnly = async ({ req }: { req: PayloadRequest }) => ownerVerified({ req })

export const SiteSettings: GlobalConfig = {
  slug: 'site-settings',
  label: { en: 'Site settings', ar: 'إعدادات الموقع' },
  access: {
    read: verifiedOnly,
    update: verifiedOnly,
  },
  // T043 (FR-013): drop the site-settings cache (local + live) after every save.
  hooks: {
    afterChange: [revalidateSiteSettings],
  },
  fields: [
    {
      type: 'collapsible',
      label: { en: 'Owner', ar: 'صاحب الموقع' },
      fields: [
        // data-model.md SiteSettings.ownerName, .ownerRole, .ownerIntro
        bilingualText({
          name: 'ownerName',
          label: { en: 'Name', ar: 'الاسم' },
          maxLength: 80,
          required: 'both',
        }),
        bilingualText({
          name: 'ownerRole',
          label: { en: 'Role', ar: 'الدور' },
          maxLength: 80,
          required: 'both',
        }),
        bilingualText({
          name: 'ownerIntro',
          label: { en: 'Short intro', ar: 'نبذة قصيرة' },
          maxLength: 280,
          required: 'both',
          textarea: true,
        }),
      ],
    },
    {
      type: 'group',
      name: 'contact',
      label: { en: 'Contact', ar: 'التواصل' },
      fields: [
        // data-model.md SiteSettings.contact.email, .contact.phone: format checks in
        // src/fields/validators.ts (FR-012); the email is stored trimmed and lowercased.
        // `text` + our validator (not type 'email'): Payload's email field types its
        // `validate` as EmailFieldValidation and would fight ours; this way the bilingual
        // RFC 5322 message is the only one the owner sees.
        {
          name: 'email',
          type: 'text',
          required: true,
          label: { en: 'Email', ar: 'الإيميل' },
          validate: validateEmail,
          hooks: { beforeValidate: [lowercaseTrim] },
          admin: { autoComplete: 'email' },
        },
        {
          name: 'phone',
          type: 'text',
          required: true,
          label: { en: 'Phone / WhatsApp', ar: 'الموبايل / واتساب' },
          validate: validatePhone,
          admin: {
            description: {
              en: 'International format, e.g. +201031445949',
              ar: 'بالصيغة الدولية، زي +201031445949',
            },
          },
        },
        // data-model.md SiteSettings.contact.whatsappPrefill
        bilingualText({
          name: 'whatsappPrefill',
          label: { en: 'WhatsApp pre-written message', ar: 'رسالة واتساب الجاهزة' },
          maxLength: 160,
          required: 'both',
        }),
        // Feature 004 data-model.md §2: shown on the contact success state and
        // inside the auto-reply email (FR-004/FR-009).
        bilingualText({
          name: 'responseTimePromise',
          label: { en: 'Response-time promise', ar: 'وعد وقت الرد' },
          maxLength: 100,
          required: 'both',
          description: {
            en: 'Shown after a form submit and in the auto-reply, e.g. "I reply within 24 hours".',
            ar: 'بيظهر بعد إرسال الفورم وفي رد التأكيد، زي "بردّ خلال ٢٤ ساعة".',
          },
        }),
      ],
    },
    {
      type: 'group',
      name: 'social',
      label: { en: 'Social links', ar: 'روابط السوشيال' },
      admin: {
        description: {
          en: 'Leave a link empty to hide it from the site.',
          ar: 'سيب اللينك فاضي عشان يختفي من الموقع.',
        },
      },
      // data-model.md SiteSettings.social.*: optional https links, checked per network in
      // src/fields/validators.ts (FR-012 / FR-014); an empty link is hidden from the site.
      fields: [
        {
          type: 'row',
          fields: [
            {
              name: 'linkedin',
              type: 'text',
              label: 'LinkedIn',
              validate: validateSocialUrl('linkedin'),
              hooks: { beforeValidate: [trimToEmpty] },
              admin: { width: '50%' },
            },
            {
              name: 'github',
              type: 'text',
              label: 'GitHub',
              validate: validateSocialUrl('github'),
              hooks: { beforeValidate: [trimToEmpty] },
              admin: { width: '50%' },
            },
          ],
        },
        {
          type: 'row',
          fields: [
            {
              name: 'facebook',
              type: 'text',
              label: 'Facebook',
              validate: validateSocialUrl('facebook'),
              hooks: { beforeValidate: [trimToEmpty] },
              admin: { width: '50%' },
            },
            {
              name: 'instagram',
              type: 'text',
              label: 'Instagram',
              validate: validateSocialUrl('instagram'),
              hooks: { beforeValidate: [trimToEmpty] },
              admin: { width: '50%' },
            },
          ],
        },
      ],
    },
    {
      type: 'group',
      name: 'availability',
      label: { en: 'Availability', ar: 'التفرغ' },
      fields: [
        // data-model.md SiteSettings.availability.status
        {
          name: 'status',
          type: 'select',
          required: true,
          defaultValue: 'available',
          label: { en: 'Status', ar: 'الحالة' },
          options: [
            { value: 'available', label: { en: 'Available', ar: 'متاح' } },
            { value: 'limited', label: { en: 'Limited', ar: 'متاح بشكل محدود' } },
            { value: 'unavailable', label: { en: 'Not available', ar: 'غير متاح' } },
          ],
        },
        // data-model.md SiteSettings.availability.note
        bilingualText({
          name: 'note',
          label: { en: 'Note (optional)', ar: 'ملاحظة (اختياري)' },
          maxLength: 120,
          required: 'bothIfAny',
        }),
      ],
    },
    // data-model.md SiteSettings.activeSeason
    {
      name: 'activeSeason',
      type: 'select',
      required: true,
      defaultValue: 'default',
      label: { en: 'Active season', ar: 'الموسم الحالي' },
      options: [
        { value: 'default', label: { en: 'Default', ar: 'افتراضي' } },
        { value: 'winter', label: { en: 'Winter', ar: 'شتا' } },
        { value: 'spring', label: { en: 'Spring', ar: 'ربيع' } },
        { value: 'summer', label: { en: 'Summer', ar: 'صيف' } },
        { value: 'autumn', label: { en: 'Autumn', ar: 'خريف' } },
      ],
    },
    // Feature 003 data-model.md §1: SiteSettings.ambientEffects
    {
      name: 'ambientEffects',
      type: 'select',
      required: true,
      defaultValue: 'subtle',
      label: { en: 'Ambient seasonal effects', ar: 'التأثيرات الموسمية في الخلفية' },
      admin: {
        description: {
          en: 'Controls subtle drifting seasonal particles across the site. "Off" disables particles and hides the visitor pause button.',
          ar: 'بيتحكم في حركة الجزيئات الموسمية الخفيفة في الخلفية. خيار "متوقف" بيقفلها ويخفي زر الإيقاف للزوار.',
        },
      },
      options: [
        { value: 'off', label: { en: 'Off', ar: 'متوقف' } },
        { value: 'subtle', label: { en: 'Subtle', ar: 'خفيف' } },
        { value: 'normal', label: { en: 'Normal', ar: 'عادي' } },
      ],
    },
    // Feature 006: the mascot runtime. Progressive enhancement; the site is
    // complete without it, so turning it off removes it entirely.
    {
      name: 'mascotEnabled',
      type: 'checkbox',
      defaultValue: true,
      label: { en: 'Show the mascot', ar: 'اعرض الشخصية (المascot)' },
      admin: {
        description: {
          en: 'When off, no mascot code is requested or rendered on any page.',
          ar: 'لما تتقفل، مفيش أي كود للشخصية بيتحمّل أو بيظهر في أي صفحة.',
        },
      },
    },
    {
      name: 'mascotOnMobile',
      type: 'checkbox',
      defaultValue: false,
      label: { en: 'Show the mascot on mobile', ar: 'اعرض الشخصية على الموبايل' },
      admin: {
        description: {
          en: 'On small screens only a still portrait appears (no animation loop).',
          ar: 'على الشاشات الصغيرة بتظهر صورة ثابتة بس (من غير أي حركة).',
        },
      },
    },
    // Starting prices on the service cards (Home + /services): off by default.
    // A card shows its price only when this is on AND the service has a
    // "Starting price" filled in — a blank price never renders a placeholder.
    {
      name: 'showServicePrices',
      type: 'checkbox',
      defaultValue: false,
      label: { en: 'Show starting prices on services', ar: 'اعرض أسعار البداية في الخدمات' },
      admin: {
        description: {
          en: 'When on, each service card shows its "Starting price" (if you filled one in). Services without a price stay as they are.',
          ar: 'لما تبقى شغالة، كل كارت خدمة بيعرض "سعر البداية" بتاعه (لو كتبته). الخدمات اللي من غير سعر بتفضل زي ما هي.',
        },
      },
    },
  ],
}
