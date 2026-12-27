import { describe, expect, it } from 'vitest'

import { noteOpening } from '@/lib/note-opening'

describe('noteOpening', () => {
  it('ends at the first dash, as a sentence', () => {
    expect(noteOpening('I build your site in both languages — done properly — with a dashboard. Then more.')).toBe(
      'I build your site in both languages.',
    )
  })

  it('ends at the first sentence when there is no dash', () => {
    expect(noteOpening('بصمّم موقعك. وبعدين الباقي.')).toBe('بصمّم موقعك.')
    expect(noteOpening('Ready? Then we start.')).toBe('Ready?')
  })

  it('a long sentence ends at the last comma that fits, in both scripts', () => {
    const long = `I measure your key pages with Lighthouse and the data that exists, ${'test them '.repeat(12)}`
    expect(noteOpening(long)).toBe('I measure your key pages with Lighthouse and the data that exists.')
    expect(noteOpening(long.replace(',', '،'))).toBe('I measure your key pages with Lighthouse and the data that exists.')
  })

  it('keeps a short text whole, and a long one with no comma too', () => {
    expect(noteOpening('  One call. ')).toBe('One call.')
    const plain = 'word '.repeat(40).trim()
    expect(noteOpening(plain)).toBe(`${plain}.`)
  })
})
