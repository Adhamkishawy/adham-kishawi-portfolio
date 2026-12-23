import type { MetadataRoute } from 'next'

import { getPublicSettingsSafe } from '@/lib/settings'

/**
 * 010: the web app manifest (install name, icons, colours). The PNG icons are
 * rasterized from `src/app/icon.svg` (the AK monogram) on the paper colour;
 * the maskable one keeps the monogram inside the 80 % safe zone.
 */
export default async function manifest(): Promise<MetadataRoute.Manifest> {
  const s = await getPublicSettingsSafe('en')
  const name = s?.owner.name || 'Adham Kishawi'

  return {
    name: s?.owner.role ? `${name} — ${s.owner.role}` : name,
    short_name: name,
    description: s?.owner.intro || undefined,
    start_url: '/',
    display: 'browser',
    background_color: '#F7F3EC',
    theme_color: '#F7F3EC',
    icons: [
      { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
      {
        src: '/icons/icon-maskable-512.png',
        sizes: '512x512',
        type: 'image/png',
        purpose: 'maskable',
      },
    ],
  }
}
