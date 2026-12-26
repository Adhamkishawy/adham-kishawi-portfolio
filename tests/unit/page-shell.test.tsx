// @vitest-environment jsdom
import { existsSync, readFileSync } from 'node:fs'

import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { preloadedFonts } from '@/app/(frontend)/fonts'
import CatchAll from '@/app/(frontend)/[locale]/[...rest]/page'
import LocaleError from '@/app/(frontend)/[locale]/error'
import RootLayout, * as layout from '@/app/(frontend)/[locale]/layout'
import NotFound, { generateMetadata as notFoundMetadata } from '@/app/(frontend)/[locale]/not-found'
import PageNotFound, * as pageNotFound from '@/app/(frontend)/[locale]/page-not-found/page'

import { MESSAGES } from './helpers/render-pages'

const data = vi.hoisted(() => ({ settings: vi.fn(), tour: vi.fn(async () => null) }))

// The real provider infers the locale from the RSC request; record what crosses it instead.
vi.mock('next-intl', async (original) => ({
  ...(await original<typeof import('next-intl')>()),
  NextIntlClientProvider: ({ children, messages }: { children: React.ReactNode; messages: object }) => (
    <div data-client-namespaces={Object.keys(messages).join(',')}>{children}</div>
  ),
}))
vi.mock('next-intl/server', async () => (await import('./helpers/render-pages')).intlServerMock())
vi.mock('next/navigation', async () => (await import('./helpers/render-pages')).nextNavigationMock())
vi.mock('@/lib/settings', () => ({ getPublicSettingsSafe: data.settings }))
vi.mock('@/lib/content/companion-tour', () => ({ getPublicCompanionTourSafe: data.tour }))
vi.mock('@/styles/globals.css', () => ({}))
vi.mock('@/lib/appearance-script', () => ({ appearanceScript: '/*appearance*/' }))
const { stubbed } = vi.hoisted(() => ({
  stubbed: async (name: string) => (await import('./helpers/render-pages')).stub(name),
}))
vi.mock('@/components/NotFoundContent', () => stubbed('not-found'))
vi.mock('@/components/AmbientSeasonLoader', () => stubbed('ambient'))
vi.mock('@/components/companion/CompanionDockLoader', () => stubbed('companion'))
vi.mock('@/components/studio/StudioMotionLoader', () => stubbed('motion'))
vi.mock('@/components/studio/StudioRoomStage', () => stubbed('room'))

const settings = {
  owner: { name: 'Adham', role: 'Dev', intro: 'Intro' },
  dir: 'ltr',
  activeSeason: 'winter',
  ambientEffects: 'off',
}
const params = (locale: string) => ({ params: Promise.resolve({ locale }) }) as never

beforeEach(() => data.settings.mockResolvedValue(settings))
afterEach(cleanup)

const html = async (locale: string) => {
  const markup = renderToStaticMarkup(await RootLayout({ children: <main>child</main>, params: Promise.resolve({ locale }) }))
  return new DOMParser().parseFromString(markup, 'text/html')
}

describe('root layout', () => {
  it('prerenders both locales and revalidates daily', () => {
    expect(layout.generateStaticParams()).toEqual([{ locale: 'en' }, { locale: 'ar' }])
    expect(layout.revalidate).toBe(86400)
  })

  it('404s an unknown locale and gives it no metadata', async () => {
    await expect(RootLayout({ children: null, params: Promise.resolve({ locale: 'fr' }) })).rejects.toThrow(
      'NEXT_NOT_FOUND',
    )
    expect(await layout.generateMetadata(params('fr'))).toEqual({})
  })

  it.each(['en', 'ar'] as const)('%s metadata: owner title, else the localized fallback', async (locale) => {
    expect((await layout.generateMetadata(params(locale))).title).toBe('Adham — Dev')
    data.settings.mockResolvedValue(null)
    const meta = await layout.generateMetadata(params(locale))
    expect(meta.title).toBe(MESSAGES[locale].unavailable.title)
    expect(meta.description).toBeUndefined()
  })

  it('sets lang, dir and season, with the appearance script as the first script', async () => {
    const doc = await html('en')
    const root = doc.documentElement
    expect([root.lang, root.dir, root.dataset.season]).toEqual(['en', 'ltr', 'winter'])
    expect(doc.head.querySelector('script')!.innerHTML).toBe('/*appearance*/')
    expect(doc.querySelector('main')!.textContent).toBe('child')
    expect(doc.querySelector('[data-client-namespaces]')!.getAttribute('data-client-namespaces')).toBe(
      'unavailable,companion',
    )
    for (const name of ['room', 'companion', 'ambient', 'motion'])
      expect(doc.querySelector(`[data-stub="${name}"]`), name).toBeTruthy()
  })

  it.each([
    ['ar', 'rtl'],
    ['en', 'ltr'],
  ])('%s without settings still gets the right direction and default season', async (locale, dir) => {
    data.settings.mockResolvedValue(null)
    const doc = await html(locale)
    expect(doc.documentElement.dir).toBe(dir)
    expect(doc.documentElement.dataset.season).toBe('default')
    expect(doc.querySelector('[data-stub="ambient"]')!.getAttribute('data-props')).toContain('subtle')
  })

  it.each([
    ['en', 'arabic'],
    ['ar', 'latin'],
  ])('%s preloads its own two faces and no %s one', async (locale, other) => {
    const links = [...(await html(locale)).querySelectorAll('link[rel="preload"][as="font"]')]
    const hrefs = links.map((link) => link.getAttribute('href')!)
    expect(hrefs).toEqual(preloadedFonts(locale))
    expect(hrefs).toHaveLength(2)
    expect(hrefs.some((href) => href.includes(`${other}.v`))).toBe(false)
    for (const link of links) expect(link.hasAttribute('crossorigin')).toBe(true)
  })

  it('every font file in the style sheet exists, and what is preloaded is in it', () => {
    const css = readFileSync('src/styles/fonts.css', 'utf8')
    const files = [...css.matchAll(/url\('([^']+)'\)/g)].map((match) => match[1])
    for (const file of files) expect(existsSync(`public${file}`), file).toBe(true)
    for (const href of [...preloadedFonts('en'), ...preloadedFonts('ar')]) expect(files).toContain(href)
  })
})

describe('404 and error routes', () => {
  it('the catch-all answers 404', () => {
    expect(() => CatchAll()).toThrow('NEXT_NOT_FOUND')
  })

  it.each(['en', 'ar'] as const)('%s page-not-found: localized noindex metadata', async (locale) => {
    const meta = await pageNotFound.generateMetadata(params(locale))
    expect(meta.title).toBe(MESSAGES[locale].meta.notFoundTitle)
    expect(meta.robots).toEqual({ index: false, follow: false })
    expect(meta.openGraph).toMatchObject({ title: meta.title, url: undefined, images: undefined })
    const { container } = render(await PageNotFound(params(locale)))
    expect(container.querySelector('[data-stub="not-found"]')).toBeTruthy()
  })

  it('not-found boundary renders the content and stays unindexed', async () => {
    const meta = await notFoundMetadata()
    expect(meta.robots).toEqual({ index: false, follow: false })
    expect(meta.title).toBeTruthy()
    const { container } = render(<NotFound />)
    expect(container.querySelector('[data-stub="not-found"]')).toBeTruthy()
  })

  it.each(['en', 'ar'] as const)('%s error boundary: friendly copy, logs, retries', async (locale) => {
    const { NextIntlClientProvider } = await vi.importActual<typeof import('next-intl')>('next-intl')
    const log = vi.spyOn(console, 'error').mockImplementation(() => {})
    const retry = vi.fn()
    const error = new Error('secret detail')
    render(
      <NextIntlClientProvider locale={locale} messages={MESSAGES[locale]}>
        <LocaleError error={error} retry={retry} />
      </NextIntlClientProvider>,
    )
    expect(screen.getByRole('heading').textContent).toBe(MESSAGES[locale].unavailable.title)
    expect(document.body.textContent).not.toContain('secret detail')
    expect(log).toHaveBeenCalledWith(error)
    fireEvent.click(screen.getByRole('button', { name: MESSAGES[locale].unavailable.tryAgain }))
    expect(retry).toHaveBeenCalledOnce()
    log.mockRestore()
  })
})
