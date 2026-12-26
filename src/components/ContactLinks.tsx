import { getTranslations } from 'next-intl/server'

import type { PublicSiteSettings } from '@/lib/settings'

type ContactLinksProps = {
  contact: PublicSiteSettings['contact']
  social: PublicSiteSettings['social']
  /** Footer displays large 44x44 icon-only tiles that fill with brand color on hover. */
  iconOnly?: boolean
  /** Channels already shown elsewhere in the same block (never listed twice). */
  exclude?: readonly ContactChannel[]
}

export type ContactChannel = 'email' | 'phone' | 'whatsapp' | keyof PublicSiteSettings['social']

const SOCIAL_ORDER = ['linkedin', 'github', 'facebook', 'instagram'] as const

function ContactIcon({ kind, className }: { kind: ContactChannel; className: string }) {
  switch (kind) {
    case 'email':
      return (
        <svg
          viewBox="0 0 24 24"
          aria-hidden="true"
          className={className}
          fill="none"
          stroke="currentColor"
          strokeWidth={1.9}
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <rect x="2.5" y="4.5" width="19" height="15" rx="3" />
          <path d="M3.5 7.5 10.7 12.4a2.3 2.3 0 0 0 2.6 0l7.2-4.9" />
        </svg>
      )
    case 'phone':
      return (
        <svg
          viewBox="0 0 24 24"
          aria-hidden="true"
          className={className}
          fill="none"
          stroke="currentColor"
          strokeWidth={1.9}
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M21.5 16.92v2.76a2 2 0 0 1-2.18 2 19.6 19.6 0 0 1-8.54-3.04 19.2 19.2 0 0 1-5.94-5.94A19.6 19.6 0 0 1 1.8 4.18 2 2 0 0 1 3.78 2h2.76a2 2 0 0 1 2 1.72c.13.94.36 1.86.7 2.74a2 2 0 0 1-.45 2.11L7.6 9.76a15.8 15.8 0 0 0 5.94 5.94l1.19-1.19a2 2 0 0 1 2.11-.45c.88.34 1.8.57 2.74.7a2 2 0 0 1 1.92 2.16Z" />
        </svg>
      )
    case 'whatsapp':
      return (
        <svg viewBox="0 0 24 24" aria-hidden="true" className={className} fill="currentColor">
          <path d="M12.04 2C6.54 2 2.08 6.46 2.08 11.96c0 1.75.46 3.46 1.32 4.97L2 22l5.2-1.36a9.95 9.95 0 0 0 4.84 1.24h.01c5.5 0 9.96-4.46 9.96-9.96C22 6.46 17.54 2 12.04 2Zm5.8 14.12c-.24.68-1.42 1.3-1.96 1.38-.52.08-1.18.11-1.9-.12-.44-.14-1-.32-1.72-.63-3.02-1.3-4.99-4.36-5.14-4.56-.15-.2-1.22-1.63-1.22-3.1 0-1.48.77-2.2 1.05-2.5.27-.3.6-.38.8-.38.2 0 .4 0 .58.01.18.01.43-.07.68.52.25.6.85 2.07.92 2.22.08.15.13.33.03.53-.1.2-.15.33-.3.5-.15.18-.32.4-.45.53-.15.15-.3.31-.13.61.18.3.78 1.29 1.67 2.08 1.15 1.03 2.12 1.35 2.42 1.5.3.15.48.13.66-.08.18-.2.75-.88.95-1.18.2-.3.4-.25.68-.15.28.1 1.76.83 2.06.98.3.15.5.23.58.35.08.13.08.73-.17 1.4Z" />
        </svg>
      )
    case 'linkedin':
      return (
        <svg viewBox="0 0 24 24" aria-hidden="true" className={className} fill="currentColor">
          <path d="M19 3a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h14m-.5 15.5v-5.3a3.26 3.26 0 0 0-3.26-3.26c-.85 0-1.84.52-2.28 1.3v-1.11h-2.79v8.37h2.79v-4.93c0-.77.62-1.4 1.39-1.4a1.4 1.4 0 0 1 1.4 1.4v4.93h2.75M6.88 8.56a1.68 1.68 0 0 0 1.68-1.68c0-.93-.75-1.69-1.68-1.69a1.69 1.69 0 0 0-1.69 1.69c0 .93.76 1.68 1.69 1.68m1.39 9.94v-8.37H5.5v8.37h2.77Z" />
        </svg>
      )
    case 'github':
      return (
        <svg viewBox="0 0 24 24" aria-hidden="true" className={className} fill="currentColor">
          <path d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.53 1.032 1.53 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0 1 12 6.844a9.59 9.59 0 0 1 2.504.337c1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.019 10.019 0 0 0 22 12.017C22 6.484 17.522 2 12 2Z" />
        </svg>
      )
    case 'facebook':
      return (
        <svg viewBox="0 0 24 24" aria-hidden="true" className={className} fill="currentColor">
          <path d="M12 2a10 10 0 0 0-1.56 19.88v-7H7.9v-2.88h2.54V9.8c0-2.5 1.49-3.89 3.78-3.89 1.09 0 2.24.2 2.24.2v2.46H15.2c-1.24 0-1.63.77-1.63 1.56v1.87h2.78l-.44 2.88h-2.34v7A10 10 0 0 0 12 2Z" />
        </svg>
      )
    case 'instagram':
      return (
        <svg
          viewBox="0 0 24 24"
          aria-hidden="true"
          className={className}
          fill="none"
          stroke="currentColor"
          strokeWidth={1.9}
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <rect x="3" y="3" width="18" height="18" rx="5" />
          <circle cx="12" cy="12" r="4" />
          <circle cx="17.35" cy="6.65" r="1.25" fill="currentColor" stroke="none" />
        </svg>
      )
  }
}

export default async function ContactLinks({
  contact,
  social,
  iconOnly = false,
  exclude = [],
}: ContactLinksProps) {
  const t = await getTranslations('contact')

  const items: Array<{ key: ContactChannel; href: string; external: boolean }> = []

  if (contact.email && !exclude.includes('email')) {
    items.push({ key: 'email', href: `mailto:${contact.email}`, external: false })
  }
  if (contact.phone && !exclude.includes('phone')) {
    items.push({ key: 'phone', href: `tel:${contact.phone}`, external: false })
  }
  if (contact.whatsappUrl && !exclude.includes('whatsapp')) {
    items.push({ key: 'whatsapp', href: contact.whatsappUrl, external: true })
  }
  for (const key of SOCIAL_ORDER) {
    const href = social[key]
    if (href && !exclude.includes(key)) {
      items.push({ key, href, external: true })
    }
  }

  if (items.length === 0) return null

  return (
    <ul
      aria-label={t('listLabel')}
      className={
        iconOnly
          ? 'flex list-none flex-wrap items-center justify-center gap-1.5 p-0 sm:gap-2.5'
          : 'flex list-none flex-wrap gap-x-2 gap-y-1 p-0'
      }
    >
      {items.map(({ key, href, external }) => {
        const accessibleLabel =
          key === 'phone' ? `${t('phone')} ${contact.phone}` : t(key)

        return (
          <li key={key}>
            <a
              href={href}
              data-channel={key}
              aria-label={iconOnly ? accessibleLabel : undefined}
              title={iconOnly ? accessibleLabel : undefined}
              {...(external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
              className={
                iconOnly
                  ? 'inline-flex size-11 items-center justify-center rounded-2xl'
                  : 'inline-flex min-h-11 min-w-11 items-center justify-center gap-2 rounded-md px-3 text-sm underline-offset-4 hover:underline'
              }
            >
              <ContactIcon
                kind={key}
                className={iconOnly ? 'size-[22px] shrink-0' : 'size-4 shrink-0'}
              />
              {iconOnly ? (
                <span className="sr-only">{accessibleLabel}</span>
              ) : key === 'phone' ? (
                <>
                  <span>{t('phone')}</span>
                  <bdi dir="ltr">{contact.phone}</bdi>
                </>
              ) : (
                t(key)
              )}
            </a>
          </li>
        )
      })}
    </ul>
  )
}
