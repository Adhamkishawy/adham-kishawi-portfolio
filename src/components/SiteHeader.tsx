import { getTranslations } from 'next-intl/server'

import LampSwitch from '@/components/LampSwitch'
import LanguageSwitch from '@/components/LanguageSwitch'
import { Link } from '@/i18n/navigation'

type SiteHeaderProps = {
  name: string
}

export default async function SiteHeader({ name }: SiteHeaderProps) {
  const t = await getTranslations('common')

  return (
    <header className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 px-4 py-3">
      {/* First focusable element: visually hidden until focused. */}
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:z-50 focus:top-3 focus:start-3 focus:rounded-md focus:bg-surface focus:px-4 focus:py-2 focus:text-ink focus:shadow-sm"
      >
        {t('skipToContent')}
      </a>
      <Link
        href="/"
        className="font-[family-name:var(--font-display)] text-lg font-medium underline-offset-4 hover:underline"
      >
        {name}
      </Link>
      <div className="flex items-center gap-2">
        {/* T071 (US5): the lamp pull-string — appearance toggle. */}
        <LampSwitch />
        <LanguageSwitch />
      </div>
    </header>
  )
}
