import { readFileSync } from 'node:fs'
import path from 'node:path'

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

describe('voice clip sources', () => {
  // The clips are generated from scripts/voice/lines.json: each one must say
  // exactly the default line it is played for.
  const lines = JSON.parse(
    readFileSync(path.join(process.cwd(), 'scripts', 'voice', 'lines.json'), 'utf8'),
  ) as Record<string, Record<'en' | 'ar', string>>

  it.each(['en', 'ar'] as const)('every clip was made from the line it plays for (%s)', (locale) => {
    for (const id of COMPANION_VOICE_IDS) {
      expect(lines[id]?.[locale], id).toBeTruthy()
      expect(voiceLineFor(lines[id]![locale], locale), id).toBe(id)
    }
  })
})
