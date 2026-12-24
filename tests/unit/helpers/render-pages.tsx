// Shared mocks for the studio / route-page unit tests. Use from vi.mock factories:
//   vi.mock('@/i18n/navigation', async () => (await import('./helpers/render-pages')).navigationMock())
import { createElement, type ReactNode } from 'react'
import { createTranslator } from 'next-intl'
import { vi } from 'vitest'

import ar from '../../../messages/ar.json'
import en from '../../../messages/en.json'

export const MESSAGES = { en, ar }

export function translator(locale: 'en' | 'ar', namespace?: string) {
  return createTranslator({
    locale,
    messages: MESSAGES[locale],
    namespace: namespace as never,
  }) as unknown as ((key: string, values?: Record<string, unknown>) => string) & {
    raw: (key: string) => unknown
  }
}

export function intlServerMock() {
  let requestLocale: 'en' | 'ar' = 'en'
  return {
    setRequestLocale: vi.fn((locale: 'en' | 'ar') => {
      requestLocale = locale
    }),
    getTranslations: vi.fn(async (arg?: string | { locale: 'en' | 'ar'; namespace: string }) =>
      typeof arg === 'object'
        ? translator(arg.locale, arg.namespace)
        : translator(requestLocale, arg),
    ),
    getMessages: vi.fn(async ({ locale }: { locale: 'en' | 'ar' }) => MESSAGES[locale]),
  }
}

export function navigationMock() {
  return {
    Link: ({ href, children, ...rest }: { href: string; children?: ReactNode }) =>
      createElement('a', { href, ...rest }, children),
    usePathname: () => '/',
    useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn() }),
    redirect: vi.fn(),
    getPathname: () => '/',
  }
}

export class NotFoundSignal extends Error {
  constructor() {
    super('NEXT_NOT_FOUND')
  }
}

export function nextNavigationMock() {
  return {
    notFound: vi.fn(() => {
      throw new NotFoundSignal()
    }),
  }
}

/** A stub child component that records its props as JSON on a marker element. */
export function stub(name: string) {
  return {
    default: (props: Record<string, unknown>) =>
      createElement(
        'div',
        {
          'data-stub': name,
          'data-props': JSON.stringify(props, (key, value) =>
            key === 'children' ? undefined : value,
          ),
        },
        props.children as ReactNode,
      ),
  }
}

export function stubProps(root: Element, name: string) {
  return Array.from(root.querySelectorAll(`[data-stub="${name}"]`), (el) =>
    JSON.parse(el.getAttribute('data-props') ?? '{}'),
  )
}
