/**
 * Shared component-test helpers (use in files starting with
 * `// @vitest-environment jsdom`).
 *
 * `vi.mock` is hoisted per test file, so the mocks are exported as factories:
 *
 *   vi.mock('next/navigation', async () => (await import('./helpers/render-intl')).nextNavigationMock())
 *   vi.mock('@/i18n/navigation', async () => (await import('./helpers/render-intl')).i18nNavigationMock())
 *   vi.mock('next-intl/server', async () => (await import('./helpers/render-intl')).nextIntlServerMock())
 *
 * - `renderIntl(ui, { locale })`: render inside NextIntlClientProvider with the
 *   real messages, wrapped in a `dir` container.
 * - `renderServer(<Component />, { locale })`: same, but first resolves async
 *   server components (also nested ones passed as JSX).
 * - `router` / `setPathname`: the spies and path behind both navigation mocks.
 */
import { cleanup, render } from '@testing-library/react'
import { createTranslator, NextIntlClientProvider } from 'next-intl'
import {
  cloneElement,
  createElement,
  isValidElement,
  type AnchorHTMLAttributes,
  type ReactElement,
  type ReactNode,
} from 'react'
import { vi } from 'vitest'

import ar from '../../../messages/ar.json'
import en from '../../../messages/en.json'

// jsdom role queries are slow on a loaded machine; the 5s default flakes in a full run.
vi.setConfig({ testTimeout: 30_000 })

export type TestLocale = 'en' | 'ar'
export const messages = { en, ar }
export { cleanup }

/* The mock factories may load a second instance of this module, so the mutable state is global. */
type State = { locale: TestLocale; pathname: string }
const globals = globalThis as unknown as {
  __intlTest?: State & { router: Record<'push' | 'replace' | 'refresh' | 'back' | 'prefetch', ReturnType<typeof vi.fn>> }
}
globals.__intlTest ??= {
  locale: 'en',
  pathname: '/',
  router: { push: vi.fn(), replace: vi.fn(), refresh: vi.fn(), back: vi.fn(), prefetch: vi.fn() },
}
const state = globals.__intlTest

export const router = state.router
export function setPathname(pathname: string) {
  state.pathname = pathname
}
export function setLocale(locale: TestLocale) {
  state.locale = locale
}

export function nextNavigationMock() {
  return {
    usePathname: () => state.pathname,
    useRouter: () => state.router,
    useSearchParams: () => new URLSearchParams(),
  }
}

type LinkProps = AnchorHTMLAttributes<HTMLAnchorElement> & { href: string }

/** Link renders a plain `<a>` with the in-locale href (no prefix). */
export function i18nNavigationMock() {
  return {
    Link: ({ href, children, ...props }: LinkProps) =>
      createElement('a', { href, ...props }, children),
    usePathname: () => state.pathname,
    useRouter: () => state.router,
    redirect: vi.fn(),
    getPathname: ({ href }: { href: string }) => href,
  }
}

export function nextIntlServerMock() {
  return {
    getTranslations: async (arg?: string | { locale?: TestLocale; namespace?: string }) => {
      const namespace = typeof arg === 'string' ? arg : arg?.namespace
      const locale = (typeof arg === 'object' && arg.locale) || state.locale
      return createTranslator({ locale, messages: messages[locale], namespace } as never)
    },
    getLocale: async () => state.locale,
  }
}

function Providers({ locale, children }: { locale: TestLocale; children: ReactNode }) {
  return (
    <NextIntlClientProvider locale={locale} messages={messages[locale]} timeZone="Africa/Cairo">
      <div dir={locale === 'ar' ? 'rtl' : 'ltr'}>{children}</div>
    </NextIntlClientProvider>
  )
}

export function renderIntl(ui: ReactElement, { locale = 'en' }: { locale?: TestLocale } = {}) {
  setLocale(locale)
  return render(ui, {
    wrapper: ({ children }) => <Providers locale={locale}>{children}</Providers>,
  })
}

/** Await every async (server) component found in the element tree. */
export async function resolveServerTree(node: ReactNode): Promise<ReactNode> {
  if (Array.isArray(node)) return Promise.all(node.map(resolveServerTree))
  if (!isValidElement(node)) return node
  const element = node as ReactElement<Record<string, unknown>>
  const type = element.type as unknown
  if (typeof type === 'function' && type.constructor.name === 'AsyncFunction') {
    const rendered = await (type as (props: unknown) => Promise<ReactNode>)(element.props)
    const resolved = await resolveServerTree(rendered)
    return isValidElement(resolved) && element.key !== null
      ? cloneElement(resolved, { key: element.key })
      : resolved
  }
  const { children } = element.props
  if (children === undefined || typeof children === 'function') return element
  const next = await resolveServerTree(children as ReactNode)
  return Array.isArray(next) ? cloneElement(element, undefined, ...next) : cloneElement(element, undefined, next)
}

export async function renderServer(ui: ReactElement, options: { locale?: TestLocale } = {}) {
  setLocale(options.locale ?? 'en')
  const tree = await resolveServerTree(ui)
  return renderIntl(<>{tree}</>, options)
}

/** jsdom has no matchMedia: every query reports `matches(query)`. */
export function stubMatchMedia(matches: (query: string) => boolean = () => false) {
  window.matchMedia = vi.fn((query: string) => ({
    matches: matches(query),
    media: query,
    onchange: null,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    addListener: vi.fn(),
    removeListener: vi.fn(),
    dispatchEvent: vi.fn(),
  })) as unknown as typeof window.matchMedia
}
