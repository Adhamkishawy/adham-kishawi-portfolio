// @vitest-environment jsdom
import { existsSync, statSync } from 'node:fs'
import path from 'node:path'

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { COMPANION_VOICE_IDS } from '@/lib/companion-voice'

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

  it('lists every companion voice line in both languages, each with its clip', () => {
    expect(Object.keys(VOICE_LINES).sort()).toEqual([...COMPANION_VOICE_IDS].sort())
    for (const [id, locales] of Object.entries(VOICE_LINES)) {
      expect([...locales].sort(), id).toEqual(['ar', 'en'])
      for (const locale of locales) {
        const file = path.join(process.cwd(), 'public', 'audio', 'voice', locale, `${id}.mp3`)
        expect(existsSync(file), file).toBe(true)
        // A real clip, but small: each line is a few seconds of speech.
        expect(statSync(file).size, file).toBeGreaterThan(2_000)
        expect(statSync(file).size, file).toBeLessThan(120_000)
      }
    }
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

/** A minimal AudioContext that records what the engine builds. */
function installFakeAudio(prefixed = false) {
  const param = () => ({ value: 0, setValueAtTime: vi.fn(), exponentialRampToValueAtTime: vi.fn() })
  const node = () => ({ connect: vi.fn(), disconnect: vi.fn() })
  type Source = { onended: null | (() => void); start: unknown; stop: unknown }
  const sources: Source[] = []
  const source = () => {
    const made = {
      ...node(),
      type: '',
      buffer: null as unknown,
      frequency: param(),
      onended: null as null | (() => void),
      start: vi.fn(),
      stop: vi.fn(),
    }
    sources.push(made)
    return made
  }
  const contexts: FakeContext[] = []
  class FakeContext {
    state = 'suspended'
    currentTime = 1
    sampleRate = 8
    destination = {}
    constructor() {
      contexts.push(this)
    }
    createGain = () => ({ ...node(), gain: param() })
    createOscillator = source
    createBufferSource = source
    createBiquadFilter = () => ({ ...node(), type: '', Q: param(), frequency: param() })
    createBuffer = (_channels: number, length: number) => ({
      getChannelData: () => new Float32Array(length),
    })
    resume = vi.fn(async () => {
      this.state = 'running'
    })
    suspend = vi.fn(async () => {
      this.state = 'suspended'
    })
    decodeAudioData = vi.fn(async () => ({ duration: 1 }))
  }
  vi.stubGlobal(prefixed ? 'webkitAudioContext' : 'AudioContext', FakeContext)
  return { contexts, sources }
}

describe('008 sound engine', () => {
  // The engine keeps its context in module state: load a fresh copy per test.
  beforeEach(() => vi.resetModules())
  afterEach(() => {
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
    window.localStorage.clear()
  })

  it('does nothing without an AudioContext implementation', async () => {
    const sound = await import('@/lib/sound')
    expect(() => {
      sound.unlockSound()
      sound.suspendSound()
      sound.playCue('tap')
    }).not.toThrow()
  })

  it('creates one context, resumes it, and suspends it on demand', async () => {
    const { contexts } = installFakeAudio()
    const sound = await import('@/lib/sound')
    sound.unlockSound()
    sound.unlockSound()
    expect(contexts).toHaveLength(1)
    expect(contexts[0]!.state).toBe('running')
    sound.suspendSound()
    expect(contexts[0]!.state).toBe('suspended')
  })

  it('also accepts the prefixed webkit context', async () => {
    const { contexts } = installFakeAudio(true)
    const sound = await import('@/lib/sound')
    sound.unlockSound()
    expect(contexts).toHaveLength(1)
  })

  it('schedules one source per layer, and none when muted or hidden', async () => {
    const { sources } = installFakeAudio()
    const sound = await import('@/lib/sound')
    sound.unlockSound()
    sound.playCue('open')
    expect(sources).toHaveLength(0) // switch is off

    sound.writeSoundOn(true)
    const hidden = vi.spyOn(document, 'hidden', 'get').mockReturnValue(true)
    sound.playCue('open')
    expect(sources).toHaveLength(0)
    hidden.mockReturnValue(false)

    for (const cue of Object.keys(sound.SOUND_RECIPES) as SoundCue[]) {
      sources.length = 0
      sound.playCue(cue)
      expect(sources, cue).toHaveLength(sound.SOUND_RECIPES[cue].length)
      for (const made of sources) {
        expect(made.start).toHaveBeenCalledOnce()
        expect(made.stop).toHaveBeenCalledOnce()
        expect(() => made.onended?.()).not.toThrow()
      }
    }
  })

  it('arms the first gesture once and unlocks only with the switch on', async () => {
    const { contexts } = installFakeAudio()
    const sound = await import('@/lib/sound')
    sound.armSoundOnFirstGesture()
    sound.armSoundOnFirstGesture() // second arm is a no-op
    window.dispatchEvent(new Event('pointerdown'))
    expect(contexts).toHaveLength(0) // switch off: nothing created

    sound.writeSoundOn(true)
    sound.armSoundOnFirstGesture()
    window.dispatchEvent(new Event('keydown'))
    window.dispatchEvent(new Event('keydown'))
    expect(contexts).toHaveLength(1)
  })

  it('keeps listening until a touch really starts the audio', async () => {
    const { contexts } = installFakeAudio()
    const sound = await import('@/lib/sound')
    sound.writeSoundOn(true)
    sound.armSoundOnFirstGesture()
    // The finger goes down: the browser does not count it as a gesture yet.
    const listeners: (() => void)[] = []
    const Fake = window.AudioContext as unknown as { prototype: Record<string, unknown> }
    Fake.prototype.addEventListener = (_type: string, listener: () => void) => listeners.push(listener)
    const Original = window.AudioContext
    vi.stubGlobal(
      'AudioContext',
      class extends (Original as unknown as { new (): { resume: unknown } }) {
        constructor() {
          super()
          this.resume = vi.fn(async () => {})
        }
      },
    )
    window.dispatchEvent(new Event('pointerdown'))
    expect(contexts[0]!.state).toBe('suspended')
    window.dispatchEvent(new Event('pointerup'))
    expect(contexts[0]!.resume).toHaveBeenCalledTimes(2)
    contexts[0]!.state = 'running'
    listeners.forEach((listener) => listener())
    window.dispatchEvent(new Event('pointerup'))
    expect(contexts[0]!.resume).toHaveBeenCalledTimes(2)
  })

  it('the disarm function removes the gesture listeners', async () => {
    const { contexts } = installFakeAudio()
    const sound = await import('@/lib/sound')
    sound.writeSoundOn(true)
    sound.armSoundOnFirstGesture()()
    window.dispatchEvent(new Event('pointerdown'))
    expect(contexts).toHaveLength(0)
  })

  it('fetches no voice line that is not listed, nor any while sound is off', async () => {
    const fetchMock = vi.fn()
    vi.stubGlobal('fetch', fetchMock)
    const sound = await import('@/lib/sound')
    sound.playVoiceLine('hello', 'en')
    sound.playVoiceLine('greeting', 'en')
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('plays a listed line once fetched, cuts the previous line, and caches the clip', async () => {
    const { sources } = installFakeAudio()
    const fetchMock = vi.fn(async () => ({ ok: true, arrayBuffer: async () => new ArrayBuffer(8) }))
    vi.stubGlobal('fetch', fetchMock)
    const sound = await import('@/lib/sound')
    sound.writeSoundOn(true)
    sound.unlockSound()

    sound.playVoiceLine('greeting', 'ar')
    await vi.waitFor(() => expect(sources).toHaveLength(1))
    expect(fetchMock).toHaveBeenCalledWith('/audio/voice/ar/greeting.mp3')
    expect(sources[0]!.start).toHaveBeenCalledOnce()

    sound.playVoiceLine('greeting', 'ar')
    await vi.waitFor(() => expect(sources).toHaveLength(2))
    expect(fetchMock).toHaveBeenCalledOnce() // cached
    expect(sources[0]!.stop).toHaveBeenCalledOnce() // never two lines at once
    // A hidden tab goes quiet in the middle of the line.
    vi.spyOn(document, 'hidden', 'get').mockReturnValue(true)
    document.dispatchEvent(new Event('visibilitychange'))
    expect(sources[1]!.stop).toHaveBeenCalledOnce()
    expect(() => sources[1]!.onended?.()).not.toThrow()
  })

  it('stays silent when a clip fails to load', async () => {
    const { sources } = installFakeAudio()
    vi.stubGlobal('fetch', vi.fn(async () => ({ ok: false, status: 404 })))
    const sound = await import('@/lib/sound')
    sound.writeSoundOn(true)
    sound.unlockSound()
    sound.playVoiceLine('dustOff', 'en')
    await new Promise((resolve) => setTimeout(resolve, 0))
    expect(sources).toHaveLength(0)
  })

  it('survives blocked storage and reacts to other tabs', async () => {
    const sound = await import('@/lib/sound')
    const listener = vi.fn()
    const unsubscribe = sound.subscribeSoundOn(listener)
    window.dispatchEvent(new StorageEvent('storage', { key: sound.SOUND_PREF_KEY }))
    window.dispatchEvent(new StorageEvent('storage', { key: 'x' }))
    expect(listener).toHaveBeenCalledTimes(1)
    unsubscribe()
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('blocked')
    })
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('blocked')
    })
    expect(sound.readSoundOn()).toBe(false)
    expect(() => sound.writeSoundOn(true)).not.toThrow()
  })
})
