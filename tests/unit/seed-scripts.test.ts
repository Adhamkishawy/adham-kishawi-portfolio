import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

// The two seed entry points are top-level scripts: import them with everything
// that touches a database or the process mocked.
const mocks = vi.hoisted(() => ({
  getPayload: vi.fn(),
  create: vi.fn(),
  remove: vi.fn(),
  revalidate: vi.fn(),
}))

vi.mock('@payload-config', () => ({ default: {} }))
vi.mock('payload', () => ({ getPayload: mocks.getPayload }))
vi.mock('@/seed/content-entries', () => ({
  createContentEntries: mocks.create,
  removeDemoEntries: mocks.remove,
}))
vi.mock('@/hooks/revalidateContent', () => ({ revalidateContentTags: mocks.revalidate }))
vi.mock('@/lib/content/companion-tour', () => ({ STARTER_COMPANION_TOUR_DATA: { greeting: {} } }))

const exit = vi.fn()
const originalArgv = process.argv

function payload(globals: Record<string, unknown>) {
  return {
    findGlobal: vi.fn(async ({ slug }: { slug: string }) => globals[slug] ?? {}),
    updateGlobal: vi.fn(),
    destroy: vi.fn(),
  }
}

beforeEach(() => {
  vi.resetModules()
  vi.clearAllMocks()
  vi.spyOn(process, 'exit').mockImplementation(exit as never)
  vi.spyOn(console, 'log').mockImplementation(() => {})
  vi.spyOn(console, 'error').mockImplementation(() => {})
})
afterEach(() => {
  process.argv = originalArgv
  vi.restoreAllMocks()
})

describe('seed:starter', () => {
  it('removes demo rows, creates content, sets empty globals, revalidates once', async () => {
    const fake = payload({})
    mocks.getPayload.mockResolvedValue(fake)
    await import('@/seed/starter-content')
    expect(mocks.remove.mock.invocationCallOrder[0]!).toBeLessThan(
      mocks.create.mock.invocationCallOrder[0]!,
    )
    expect(fake.updateGlobal).toHaveBeenCalledTimes(2)
    expect(mocks.revalidate).toHaveBeenCalledOnce()
    expect(exit).toHaveBeenCalledWith(0)
  })

  it('never overwrites a photo or tour the owner already set', async () => {
    const fake = payload({
      'about-profile': { photoSrc: '/me.jpg' },
      'companion-tour': { greeting: { en: 'Hi' } },
    })
    mocks.getPayload.mockResolvedValue(fake)
    await import('@/seed/starter-content')
    expect(fake.updateGlobal).not.toHaveBeenCalled()
  })

  it('exits 1 on failure', async () => {
    mocks.getPayload.mockRejectedValue(new Error('no db'))
    await import('@/seed/starter-content')
    expect(exit).toHaveBeenCalledWith(1)
  })
})

describe('seed:dummy', () => {
  it('creates by default', async () => {
    mocks.getPayload.mockResolvedValue(payload({}))
    await import('@/seed/dummy-preview')
    expect(mocks.create).toHaveBeenCalledOnce()
    expect(mocks.remove).not.toHaveBeenCalled()
    expect(exit).toHaveBeenCalledWith(0)
  })

  it('only removes with --remove', async () => {
    process.argv = [...originalArgv, '--remove']
    mocks.getPayload.mockResolvedValue(payload({}))
    await import('@/seed/dummy-preview')
    expect(mocks.remove).toHaveBeenCalledOnce()
    expect(mocks.create).not.toHaveBeenCalled()
  })

  it('exits 1 on failure', async () => {
    mocks.getPayload.mockRejectedValue('x')
    await import('@/seed/dummy-preview')
    expect(exit).toHaveBeenCalledWith(1)
  })
})
