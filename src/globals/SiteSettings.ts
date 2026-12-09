import type { GlobalConfig } from 'payload'

import { bilingualText } from '../fields/bilingualText'

/**
 * The one site-wide settings record (data-model.md §1). Edited in the dashboard, read by every
 * public page through the server-side local API (src/lib/settings.ts), never through REST.
 *
 * Format validators (T041), admin labels polish (T042) and revalidation (T043) come in US2.
 */
const ownerOnly = ({ req }: { req: { user?: unknown } }) => Boolean(req.user)

export const SiteSettings: GlobalConfig = {
  slug: 'site-settings',
  label: { en: 'Site settings', ar: 'إعدادات الموقع' },
  // FR-019: the REST endpoint rejects unauthenticated reads and writes.
  access: {
    read: ownerOnly,
    update: ownerOnly,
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
        // data-model.md SiteSettings.contact.email, .contact.phone (format checks in T041)
        { name: 'email', type: 'email', required: true, label: { en: 'Email', ar: 'الإيميل' } },
        {
          name: 'phone',
          type: 'text',
          required: true,
          label: { en: 'Phone / WhatsApp', ar: 'الموبايل / واتساب' },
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
      // data-model.md SiteSettings.social.* (optional; URL checks in T041)
      fields: [
        {
          type: 'row',
          fields: [
            { name: 'linkedin', type: 'text', label: 'LinkedIn', admin: { width: '50%' } },
            { name: 'github', type: 'text', label: 'GitHub', admin: { width: '50%' } },
          ],
        },
        {
          type: 'row',
          fields: [
            { name: 'facebook', type: 'text', label: 'Facebook', admin: { width: '50%' } },
            { name: 'instagram', type: 'text', label: 'Instagram', admin: { width: '50%' } },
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
  ],
}
