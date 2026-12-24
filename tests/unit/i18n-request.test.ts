import { describe, expect, it, vi } from 'vitest'

const root = vi.hoisted(() => ({ locale: undefined as string | undefined }))
vi.mock('next-intl/server', () => ({ getRequestConfig: (factory: unknown) => factory }))
vi.mock('next/root-params', () => ({ locale: async () => root.locale }))
vi.mock('next-intl/routing', () => ({ defineRouting: (config: unknown) => config }))

const { default: factory } = await import('@/i18n/request')
const run = factory as unknown as (args: {
  locale?: string
}) => Promise<{ locale: string; messages: object }>
const en = (await import('../../messages/en.json')).default
const ar = (await import('../../messages/ar.json')).default

describe('i18n request config', () => {
  it('prefers the explicit locale over the root param', async () => {
    root.locale = 'en'
    expect(await run({ locale: 'ar' })).toEqual({ locale: 'ar', messages: ar })
  })

  it('uses the root param, and falls back to English for unknown values', async () => {
    root.locale = 'ar'
    expect((await run({})).locale).toBe('ar')
    for (const value of ['fr', undefined, '../../package']) {
      root.locale = value
      expect(await run({})).toEqual({ locale: 'en', messages: en })
    }
  })
})
