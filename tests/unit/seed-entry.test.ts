import { resolve } from 'node:path'

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

// `src/seed/seed.ts` is a top-level script: import it with the files, the
// database and the process mocked.
const mocks = vi.hoisted(() => ({
  readFile: vi.fn(),
  getPayload: vi.fn(),
  runSeed: vi.fn(),
  destroy: vi.fn(),
}))

vi.mock('node:fs/promises', () => ({
  readFile: mocks.readFile,
  default: { readFile: mocks.readFile },
}))
vi.mock('@payload-config', () => ({ default: {} }))
vi.mock('payload', () => ({ getPayload: mocks.getPayload }))
vi.mock('@/seed/run-seed', () => ({ runSeed: mocks.runSeed }))

const exit = vi.fn()
const fake = { destroy: mocks.destroy }
let log: string[]
let errors: string[]

beforeEach(() => {
  vi.resetModules()
  vi.resetAllMocks()
  log = []
  errors = []
  vi.spyOn(process, 'exit').mockImplementation(exit as never)
  vi.spyOn(console, 'log').mockImplementation((line) => void log.push(String(line)))
  vi.spyOn(console, 'error').mockImplementation((line) => void errors.push(String(line)))
  vi.stubEnv('OWNER_EMAIL', 'owner@example.com')
  vi.stubEnv('OWNER_PASSWORD', 'not-a-real-password')
  mocks.readFile.mockImplementation(async (file: string) =>
    JSON.stringify({ from: file.endsWith('site-settings.json') ? 'settings' : 'content' }),
  )
  mocks.getPayload.mockResolvedValue(fake)
  mocks.runSeed.mockResolvedValue({
    settings: 'created',
    owner: 'kept',
    content: { projects: 'created' },
  })
})
afterEach(() => {
  vi.unstubAllEnvs()
  vi.restoreAllMocks()
})

describe('seed script', () => {
  it('passes both seed files and the owner env to runSeed', async () => {
    await import('@/seed/seed')
    expect(mocks.readFile.mock.calls.map(([file]) => file)).toEqual([
      resolve('content/seed/site-settings.json'),
      resolve('content/seed/portfolio-content.json'),
    ])
    expect(mocks.runSeed).toHaveBeenCalledExactlyOnceWith(fake, {
      ownerEmail: 'owner@example.com',
      ownerPassword: 'not-a-real-password',
      settings: { from: 'settings' },
      content: { from: 'content' },
    })
  })

  it('prints only statuses, closes the database and exits 0', async () => {
    await import('@/seed/seed')
    expect(log).toEqual(['settings: created', 'owner: kept', 'projects: created'])
    expect(mocks.destroy).toHaveBeenCalledOnce()
    expect(exit).toHaveBeenCalledExactlyOnceWith(0)
  })

  it('copes with a result without content', async () => {
    mocks.runSeed.mockResolvedValue({ settings: 'kept', owner: 'kept' })
    await import('@/seed/seed')
    expect(log).toEqual(['settings: kept', 'owner: kept'])
    expect(exit).toHaveBeenCalledExactlyOnceWith(0)
  })

  it.each([
    ['an Error', new Error('no db'), 'seed failed: no db'],
    ['a non-Error', 'boom', 'seed failed: boom'],
  ])('reports %s and exits 1', async (_label, thrown, message) => {
    mocks.runSeed.mockRejectedValue(thrown)
    await import('@/seed/seed')
    expect(errors).toEqual([message])
    expect(exit).toHaveBeenCalledExactlyOnceWith(1)
  })

  it('never touches the database when a seed file is unreadable or malformed', async () => {
    mocks.readFile.mockResolvedValue('{not json')
    mocks.readFile.mockRejectedValueOnce(new Error('ENOENT'))
    await import('@/seed/seed')
    expect(mocks.getPayload).not.toHaveBeenCalled()
    expect(exit).toHaveBeenCalledExactlyOnceWith(1)
  })
})
