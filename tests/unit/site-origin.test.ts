import { afterEach, beforeEach, describe, expect, it } from 'vitest'

import { siteOrigin } from '@/lib/site-origin'

const KEYS = ['SITE_ORIGIN', 'PUBLIC_SITE_URL'] as const
const saved: Record<string, string | undefined> = {}

function setEnv(key: string, value: string | undefined): void {
  if (value === undefined) delete process.env[key]
  else process.env[key] = value
}

beforeEach(() => {
  for (const key of KEYS) {
    saved[key] = process.env[key]
    setEnv(key, undefined)
  }
})

afterEach(() => {
  for (const key of KEYS) setEnv(key, saved[key])
})

describe('siteOrigin', () => {
  it('is undefined when nothing is configured', () => {
    expect(siteOrigin()).toBeUndefined()
  })

  it('returns the origin of SITE_ORIGIN, without path or trailing slash', () => {
    setEnv('SITE_ORIGIN', ' https://adham.example/some/path/ ')
    expect(siteOrigin()).toBe('https://adham.example')
  })

  it('falls back to PUBLIC_SITE_URL', () => {
    setEnv('PUBLIC_SITE_URL', 'https://preview.example')
    expect(siteOrigin()).toBe('https://preview.example')
  })

  it('skips values that are not http(s) URLs', () => {
    setEnv('SITE_ORIGIN', 'not a url')
    setEnv('PUBLIC_SITE_URL', 'ftp://files.example')
    expect(siteOrigin()).toBeUndefined()
  })
})
