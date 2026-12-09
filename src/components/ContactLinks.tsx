import { getTranslations } from 'next-intl/server'

import type { PublicSiteSettings } from '@/lib/settings'

type ContactLinksProps = {
  contact: PublicSiteSettings['contact']
  social: PublicSiteSettings['social']
}

type ItemKey = 'email' | 'phone' | 'whatsapp' | keyof PublicSiteSettings['social']

const SOCIAL_ORDER = ['linkedin', 'github', 'facebook', 'instagram'] as const

// Simple single-path glyphs drawn for this project (16x16 viewBox).
const ICONS: Record<ItemKey, { d: string; filled?: boolean }> = {
  email: { d: 'M1.75 3.75h12.5v8.5H1.75Zm.75.75L8 9l5.5-4.5' },
  phone: {
    d: 'M5.1 1.8 6.6 5 5.1 6.2 9.8 10.9 11 9.4l3.2 1.5v2c0 .7-.6 1.3-1.3 1.2C7 13.5 2.5 9 1.9 3.1 1.8 2.4 2.4 1.8 3.1 1.8Z',
  },
  whatsapp: {
    d: 'M8 1.5C4.4 1.5 1.5 4.4 1.5 8c0 1.16.3 2.25.83 3.2L1.5 14.5l3.3-.84A6.5 6.5 0 0 0 8 14.5c3.6 0 6.5-2.9 6.5-6.5S11.6 1.5 8 1.5Z M6.2 9.9C5.5 8.1 6.4 6.1 8.2 5.4',
  },
  linkedin: {
    d: 'M3 2h10a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1V3a1 1 0 0 1 1-1Z M5 5.1h.01 M5 7.4v3.3 M7.4 7.4v3.3 M7.4 8.8c.2-1 1.2-1.7 2.2-1.4.8.2 1.4 1 1.4 1.8v1.5',
  },
  github: {
    d: 'M8 2.75C5.1 2.75 2.75 5.1 2.75 8C2.75 10.9 5.1 13.25 8 13.25C10.9 13.25 13.25 10.9 13.25 8C13.25 5.1 10.9 2.75 8 2.75Z M5.7 4.4L5 2.8 6.9 3.7 M10.3 4.4 11 2.8 9.1 3.7 M5.7 9.3a2.8 2.8 0 0 0 4.6 0',
  },
  facebook: { d: 'M10 1.5v13H7.6V8.6H3.6V6.3h4V4.6C7.6 2.7 8.7 1.5 10 1.5Z', filled: true },
  instagram: {
    d: 'M4.5 2h7A2.5 2.5 0 0 1 14 4.5v7a2.5 2.5 0 0 1-2.5 2.5h-7A2.5 2.5 0 0 1 2 11.5v-7A2.5 2.5 0 0 1 4.5 2Z M8 5.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 1 0 0-5Z M11.6 4.4h.01',
  },
}

function ContactIcon({ d, filled }: { d: string; filled?: boolean }) {
  const strokeProps = filled
    ? {}
    : {
      fill: 'none',
      stroke: 'currentColor',
      strokeWidth: 1.5,
      strokeLinecap: 'round',
      strokeLinejoin: 'round',
    } as const

  return (
    <svg viewBox="0 0 16 16" aria-hidden="true" className="size-4 shrink-0" {...strokeProps}>
      <path d={d} fill={filled ? 'currentColor' : undefined} />
    </svg>
  )
}

export default async function ContactLinks({ contact, social }: ContactLinksProps) {
  const t = await getTranslations('contact')

  const items: Array<{ key: ItemKey; href: string; external: boolean }> = []

  if (contact.email) {
    items.push({ key: 'email', href: `mailto:${contact.email}`, external: false })
  }
  if (contact.phone) {
    items.push({ key: 'phone', href: `tel:${contact.phone}`, external: false })
  }
  if (contact.whatsappUrl) {
    items.push({ key: 'whatsapp', href: contact.whatsappUrl, external: true })
  }
  for (const key of SOCIAL_ORDER) {
    const href = social[key]
    if (href) {
      items.push({ key, href, external: true })
    }
  }

  return (
    <ul aria-label={t('listLabel')} className="flex list-none flex-wrap gap-x-2 gap-y-1 p-0">
      {items.map(({ key, href, external }) => (
        <li key={key}>
          <a
            href={href}
            {...(external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
            className="inline-flex min-h-11 min-w-11 items-center justify-center gap-2 rounded-md px-3 text-sm underline-offset-4 hover:underline"
          >
            <ContactIcon d={ICONS[key].d} filled={ICONS[key].filled} />
            {key === 'phone' ? (
              <>
                <span>{t('phone')}</span>
                <bdi dir="ltr">{contact.phone}</bdi>
              </>
            ) : (
              t(key)
            )}
          </a>
        </li>
      ))}
    </ul>
  )
}
