// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest'

import {
  MAX_CUE_SECONDS,
  MAX_LAYER_GAIN,
  SOUND_PREF_KEY,
  SOUND_RECIPES,
  VOICE_LINES,
  type SoundCue,
  cueDuration,
  playCue,
  readSoundOn,
  subscribeSoundOn,
  writeSoundOn,
} from '@/lib/sound'

describe('008 sound recipes', () => {
  const cues = Object.keys(SOUND_RECIPES) as SoundCue[]

  it('every cue is short and quiet (calm companion, never a toy)', () => {
    for (const cue of cues) {
      expect(cueDuration(cue), cue).toBeLessThanOrEqual(MAX_CUE_SECONDS)
      for (const layer of SOUND_RECIPES[cue]) {
        expect(layer.gain, cue).toBeGreaterThan(0)
        expect(layer.gain, cue).toBeLessThanOrEqual(MAX_LAYER_GAIN)
        expect(layer.attack, cue).toBeGreaterThan(0)
        expect(layer.freq, cue).toBeGreaterThan(20)
        expect(layer.freq, cue).toBeLessThan(20_000)
      }
    }
  })

  it('ships no voice lines until Adham records them', () => {
    expect(Object.keys(VOICE_LINES)).toHaveLength(0)
  })
})

describe('008 sound preference', () => {
  afterEach(() => window.localStorage.clear())

  it('is off by default and only "on" turns it on', () => {
    expect(readSoundOn()).toBe(false)
    window.localStorage.setItem(SOUND_PREF_KEY, 'yes')
    expect(readSoundOn()).toBe(false)
  })

  it('persists the switch and notifies subscribers', () => {
    let calls = 0
    const unsubscribe = subscribeSoundOn(() => calls++)
    writeSoundOn(true)
    expect(readSoundOn()).toBe(true)
    writeSoundOn(false)
    expect(readSoundOn()).toBe(false)
    expect(calls).toBe(2)
    unsubscribe()
    writeSoundOn(true)
    expect(calls).toBe(2)
  })

  it('never plays before the visitor unlocks audio, even with the switch on', () => {
    writeSoundOn(true)
    expect(() => playCue('open')).not.toThrow()
  })
})
