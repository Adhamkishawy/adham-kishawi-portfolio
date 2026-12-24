import { describe, expect, it } from 'vitest'

import { COMPANION_VOICE_IDS, voiceLineFor } from '@/lib/companion-voice'
import { DEFAULT_COMPANION_TOUR } from '@/lib/companion-tour-defaults'

describe('voiceLineFor', () => {
  it.each(['en', 'ar'] as const)('maps every default line to its clip (%s)', (locale) => {
    const tour = DEFAULT_COMPANION_TOUR[locale]
    expect(voiceLineFor(tour.greeting, locale)).toBe('greeting')
    for (const id of COMPANION_VOICE_IDS.filter((v) => v !== 'greeting')) {
      expect(voiceLineFor(tour.reactions[id as keyof typeof tour.reactions], locale)).toBe(id)
    }
  })

  it('ignores punctuation, spacing, case and Arabic diacritics', () => {
    expect(voiceLineFor('  hey EASY there — watch the jacket!! ', 'en')).toBe('throwAngry')
    expect(voiceLineFor('ماشي ماشي... نفضّنا الجاكيت', 'ar')).toBe('dustOff')
  })

  it('stays silent for a line the owner rewrote in the dashboard', () => {
    expect(voiceLineFor('Careful with the jacket, please.', 'en')).toBeNull()
  })

  it('never crosses locales', () => {
    expect(voiceLineFor(DEFAULT_COMPANION_TOUR.en.reactions.shadesOn, 'ar')).toBeNull()
  })

  it('has no clip for empty text or lines without one', () => {
    expect(voiceLineFor(null, 'en')).toBeNull()
    expect(voiceLineFor('', 'en')).toBeNull()
    expect(voiceLineFor('—', 'en')).toBeNull()
    expect(voiceLineFor(DEFAULT_COMPANION_TOUR.en.reactions.askTeaser, 'en')).toBeNull()
  })
})
