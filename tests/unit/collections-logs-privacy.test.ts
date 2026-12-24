import { describe, expect, it, vi } from 'vitest'

import { AuthEvents } from '@/collections/AuthEvents'
import { ContactMessages } from '@/collections/ContactMessages'
import { PrivacyPolicy } from '@/globals/PrivacyPolicy'

type Fn = (args: unknown) => unknown
const anon = { req: { user: null } }

describe('AuthEvents (append-only)', () => {
  const access = AuthEvents.access as Record<string, Fn>

  it('refuses create/update/delete and anonymous reads', async () => {
    for (const key of ['create', 'update', 'delete']) expect(access[key]!(anon)).toBe(false)
    expect(await access.read!(anon)).toBe(false)
  })

  it('stamps `at` by default', () => {
    const at = AuthEvents.fields.find((f) => 'name' in f && f.name === 'at') as {
      defaultValue: () => Date
    }
    expect(at.defaultValue()).toBeInstanceOf(Date)
  })
})

describe('ContactMessages', () => {
  const access = ContactMessages.access as Record<string, Fn>
  const afterRead = ContactMessages.hooks!.afterRead![0] as unknown as Fn

  it('is closed to anonymous users', async () => {
    expect(access.create!(anon)).toBe(false)
    for (const key of ['read', 'update', 'delete']) expect(await access[key]!(anon)).toBe(false)
  })

  const run = async (args: {
    url?: string
    findMany?: boolean
    user?: unknown
    doc?: Record<string, unknown>
    update?: () => Promise<unknown>
  }) => {
    const update = vi.fn(args.update ?? (async () => ({})))
    const doc = args.doc ?? { id: 3 }
    await afterRead({
      doc,
      findMany: args.findMany,
      req: { url: args.url, user: 'user' in args ? args.user : { id: 1 }, payload: { update } },
    })
    return { update, doc }
  }

  it('marks an unread message read on a single-document open', async () => {
    const byFlag = await run({ findMany: false })
    expect(byFlag.update).toHaveBeenCalledWith(expect.objectContaining({ id: 3 }))
    expect(byFlag.doc.readAt).toEqual(expect.any(String))
    const byUrl = await run({ url: 'http://x/api/contact-messages/3', findMany: true })
    expect(byUrl.update).toHaveBeenCalledOnce()
  })

  it.each([
    ['list view', { url: 'http://x/api/contact-messages', findMany: true }],
    ['server read', { findMany: false, user: null }],
    ['already read', { findMany: false, doc: { id: 3, readAt: '2026-01-01' } }],
    ['non-numeric id', { findMany: false, doc: { id: 'a' } }],
  ])('does not mark on %s', async (_name, args) => {
    expect((await run(args)).update).not.toHaveBeenCalled()
  })

  it('never fails the read when the mark fails', async () => {
    const { doc } = await run({
      findMany: false,
      update: async () => {
        throw new Error('db')
      },
    })
    expect(doc.readAt).toBeUndefined()
  })
})

describe('PrivacyPolicy global', () => {
  const field = PrivacyPolicy.fields.find((f) => 'name' in f && f.name === 'lastUpdated') as {
    validate: (value: unknown, args?: unknown) => string | true
  }

  it('is owner-only', async () => {
    const access = PrivacyPolicy.access as Record<string, Fn>
    expect(await access.read!(anon)).toBe(false)
    expect(await access.update!(anon)).toBe(false)
  })

  it('accepts only real calendar dates', () => {
    expect(field.validate('2026-12-10')).toBe(true)
    expect(field.validate('2028-02-29')).toBe(true)
    for (const bad of ['2026-02-30', '2026-13-01', '2027-02-29', '10/12/2026', '', null, 5]) {
      expect(field.validate(bad), String(bad)).not.toBe(true)
    }
  })

  it('answers in Arabic for an Arabic admin', () => {
    expect(field.validate('x', { req: { i18n: { language: 'ar' } } })).toContain('YYYY-MM-DD')
    expect(field.validate('x', { req: { i18n: { language: 'ar' } } })).not.toBe(field.validate('x'))
  })
})
