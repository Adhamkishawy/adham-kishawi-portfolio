import { getTranslations } from 'next-intl/server'

import type { Locale } from '@/i18n/routing'
import type { SeasonId } from '@/lib/seasons'

import MascotRuntimeLoader from './MascotRuntimeLoader'

type MascotStageProps = {
  locale: Locale
  initialSeason: SeasonId
}

/**
 * Server wrapper mounted in `[locale]/layout.tsx`: resolves localized strings
 * on the server so `CLIENT_NAMESPACES` stays untouched (zero i18n client bloat).
 */
export default async function MascotStage({ locale, initialSeason }: MascotStageProps) {
  const t = await getTranslations({ locale, namespace: 'mascot' })

  return (
    <MascotRuntimeLoader
      initialSeason={initialSeason}
      restLabel={t('restAdham')}
      callLabel={t('callAdham')}
    />
  )
}
