/**
 * Feature 008: sound for the studio companion.
 *
 * Decisions (docs/rnd/00-decisions.md, "Voice" and "Audio" rows): muted by
 * default, opt-in toggle, no autoplay, free sound effects, a short spoken
 * line for the greeting and the reactions, raw Web Audio (no library).
 *
 * - The effects are synthesized in the browser from small recipes (tones and
 *   filtered noise): no files to download, nothing to license, $0.
 * - Nothing is created until the visitor turns sound on. After a reload with
 *   sound on, the audio context starts only at the first click or key press
 *   on the page (browsers block audio before a gesture anyway).
 * - Every cue is short (≤ 0.6 s) and quiet: the companion is a calm presence,
 *   never a toy (decisions §3 tone rule).
 * - Voice lines: `playVoiceLine` plays a short clip through the same switch
 *   and volume, only for ids listed in `VOICE_LINES`. The clips are made by
 *   `.github/workflows/voice-lines.yml` (Chatterbox Multilingual, MIT, from
 *   the CMU ARCTIC "rms" speaker; amended decision of 2026-12-25: any clear
 *   voice, not a clone of Adham's).
 */

export const SOUND_PREF_KEY = 'studio-sound'
const SOUND_PREF_EVENT = 'studiosoundchange'

export type SoundCue =
  'open' | 'tap' | 'whoosh' | 'land' | 'thud' | 'brush' | 'clink' | 'page' | 'keys'

type ToneLayer = {
  kind: 'tone'
  wave: OscillatorType
  /** Start frequency (Hz); glides to `endFreq` when set. */
  freq: number
  endFreq?: number
  /** Seconds after the cue starts. */
  delay?: number
  attack: number
  decay: number
  gain: number
}

type NoiseLayer = {
  kind: 'noise'
  filter: BiquadFilterType
  freq: number
  endFreq?: number
  q: number
  delay?: number
  attack: number
  decay: number
  gain: number
}

export type SoundLayer = ToneLayer | NoiseLayer

/** Loudest a single layer may be (before the master volume). */
export const MAX_LAYER_GAIN = 0.3
/** Longest a cue may ring, in seconds. */
export const MAX_CUE_SECONDS = 0.6
/** Master volume: effects sit well under speech and music levels. */
export const MASTER_GAIN = 0.45

export const SOUND_RECIPES: Record<SoundCue, readonly SoundLayer[]> = {
  // Dialog opens: two soft sine notes, a rising fifth.
  open: [
    { kind: 'tone', wave: 'sine', freq: 659, attack: 0.01, decay: 0.28, gain: 0.12 },
    { kind: 'tone', wave: 'sine', freq: 988, delay: 0.07, attack: 0.01, decay: 0.32, gain: 0.09 },
  ],
  // A choice: a tiny paper tick.
  tap: [
    {
      kind: 'noise',
      filter: 'highpass',
      freq: 2400,
      q: 0.7,
      attack: 0.002,
      decay: 0.035,
      gain: 0.12,
    },
  ],
  // Lifted or thrown: air moving past.
  whoosh: [
    {
      kind: 'noise',
      filter: 'bandpass',
      freq: 500,
      endFreq: 1800,
      q: 1.2,
      attack: 0.06,
      decay: 0.24,
      gain: 0.14,
    },
  ],
  // Lands on his feet.
  land: [
    { kind: 'tone', wave: 'sine', freq: 140, endFreq: 80, attack: 0.003, decay: 0.09, gain: 0.16 },
    { kind: 'noise', filter: 'lowpass', freq: 900, q: 0.7, attack: 0.002, decay: 0.05, gain: 0.06 },
  ],
  // Falls on the floor.
  thud: [
    { kind: 'tone', wave: 'sine', freq: 110, endFreq: 48, attack: 0.004, decay: 0.22, gain: 0.26 },
    { kind: 'noise', filter: 'lowpass', freq: 600, q: 0.8, attack: 0.002, decay: 0.12, gain: 0.12 },
  ],
  // Dusts himself off: two short brushes on cloth.
  brush: [
    {
      kind: 'noise',
      filter: 'bandpass',
      freq: 3200,
      q: 0.9,
      attack: 0.02,
      decay: 0.09,
      gain: 0.08,
    },
    {
      kind: 'noise',
      filter: 'bandpass',
      freq: 2800,
      q: 0.9,
      delay: 0.16,
      attack: 0.02,
      decay: 0.09,
      gain: 0.07,
    },
  ],
  // Coffee mug set down.
  clink: [
    { kind: 'tone', wave: 'sine', freq: 2093, attack: 0.002, decay: 0.18, gain: 0.05 },
    { kind: 'tone', wave: 'sine', freq: 3136, attack: 0.002, decay: 0.12, gain: 0.03 },
  ],
  // A page turns.
  page: [
    {
      kind: 'noise',
      filter: 'bandpass',
      freq: 1200,
      endFreq: 3400,
      q: 0.8,
      attack: 0.05,
      decay: 0.18,
      gain: 0.08,
    },
  ],
  // A few soft keystrokes.
  keys: [
    { kind: 'noise', filter: 'bandpass', freq: 3800, q: 2, attack: 0.002, decay: 0.03, gain: 0.07 },
    {
      kind: 'noise',
      filter: 'bandpass',
      freq: 3400,
      q: 2,
      delay: 0.11,
      attack: 0.002,
      decay: 0.03,
      gain: 0.06,
    },
    {
      kind: 'noise',
      filter: 'bandpass',
      freq: 4000,
      q: 2,
      delay: 0.19,
      attack: 0.002,
      decay: 0.03,
      gain: 0.06,
    },
  ],
}

/** Seconds a cue lasts (last layer end). */
export function cueDuration(cue: SoundCue): number {
  return Math.max(
    ...SOUND_RECIPES[cue].map((layer) => (layer.delay ?? 0) + layer.attack + layer.decay),
  )
}

/**
 * Voice lines, by id and locale (`/audio/voice/{locale}/{id}.mp3`). Ids match
 * `COMPANION_VOICE_IDS` in `src/lib/companion-voice.ts`.
 */
export const VOICE_LINES: Readonly<Record<string, readonly ('en' | 'ar')[]>> = {
  greeting: ['en', 'ar'],
  throwAngry: ['en', 'ar'],
  dustOff: ['en', 'ar'],
  yawnNight: ['en', 'ar'],
  shadesOn: ['en', 'ar'],
}

// ---------------------------------------------------------------------------
// Preference (off unless the visitor turned it on).
// ---------------------------------------------------------------------------

export function readSoundOn(): boolean {
  try {
    return typeof window !== 'undefined' && window.localStorage.getItem(SOUND_PREF_KEY) === 'on'
  } catch {
    return false
  }
}

export function writeSoundOn(on: boolean): void {
  try {
    if (typeof window === 'undefined') return
    window.localStorage.setItem(SOUND_PREF_KEY, on ? 'on' : 'off')
    window.dispatchEvent(new CustomEvent(SOUND_PREF_EVENT, { detail: on }))
  } catch {
    // Storage unavailable: the switch simply does not persist.
  }
}

export function subscribeSoundOn(listener: () => void): () => void {
  if (typeof window === 'undefined') return () => {}
  const onStorage = (event: StorageEvent) => {
    if (event.key === SOUND_PREF_KEY) listener()
  }
  window.addEventListener(SOUND_PREF_EVENT, listener)
  window.addEventListener('storage', onStorage)
  return () => {
    window.removeEventListener(SOUND_PREF_EVENT, listener)
    window.removeEventListener('storage', onStorage)
  }
}

// ---------------------------------------------------------------------------
// Engine (browser only).
// ---------------------------------------------------------------------------

let context: AudioContext | null = null
let master: GainNode | null = null
let noiseBuffer: AudioBuffer | null = null
let gestureListening = false
let watchingVisibility = false

function audioContextClass(): typeof AudioContext | undefined {
  if (typeof window === 'undefined') return undefined
  return (
    window.AudioContext ??
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
  )
}

/**
 * Create (or wake) the audio context. Call it from a click or key handler:
 * browsers only allow audio to start inside a user gesture.
 */
export function unlockSound(): void {
  if (!watchingVisibility && typeof document !== 'undefined') {
    watchingVisibility = true
    // A hidden tab goes quiet at once, in the middle of a line too.
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) stopVoice()
    })
  }
  const Ctx = audioContextClass()
  if (!Ctx) return
  if (!context) {
    context = new Ctx()
    master = context.createGain()
    master.gain.value = MASTER_GAIN
    master.connect(context.destination)
    // One second of white noise, reused by every noise layer.
    noiseBuffer = context.createBuffer(1, context.sampleRate, context.sampleRate)
    const data = noiseBuffer.getChannelData(0)
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
  }
  if (context.state === 'suspended') void context.resume()
}

/** Turning sound off puts the audio context to sleep (no idle CPU). */
export function suspendSound(): void {
  stopVoice()
  if (context && context.state === 'running') void context.suspend()
}

/**
 * With sound already on from an earlier visit, wait for the first click or key
 * press on the page before creating anything (no autoplay). A touch only counts
 * as a gesture when the finger lifts, so it keeps listening until the context
 * is really running.
 */
export function armSoundOnFirstGesture(): () => void {
  if (typeof window === 'undefined' || gestureListening || context) return () => {}
  gestureListening = true
  const onGesture = () => {
    if (!readSoundOn()) return cleanup()
    unlockSound()
    if (!context || context.state === 'running') return cleanup()
    const waiting = context
    waiting.addEventListener(
      'statechange',
      () => {
        if (waiting.state === 'running') cleanup()
      },
      { once: true },
    )
  }
  const cleanup = () => {
    gestureListening = false
    window.removeEventListener('pointerdown', onGesture, true)
    window.removeEventListener('pointerup', onGesture, true)
    window.removeEventListener('keydown', onGesture, true)
  }
  window.addEventListener('pointerdown', onGesture, true)
  window.addEventListener('pointerup', onGesture, true)
  window.addEventListener('keydown', onGesture, true)
  return cleanup
}

/** Play a cue if sound is on, the context is awake, and the tab is visible. */
export function playCue(cue: SoundCue): void {
  if (!context || !master || !noiseBuffer || context.state !== 'running') return
  if (document.hidden || !readSoundOn()) return
  const now = context.currentTime + 0.005
  for (const layer of SOUND_RECIPES[cue]) {
    const start = now + (layer.delay ?? 0)
    const end = start + layer.attack + layer.decay
    const envelope = context.createGain()
    envelope.gain.setValueAtTime(0.0001, start)
    envelope.gain.exponentialRampToValueAtTime(layer.gain, start + layer.attack)
    envelope.gain.exponentialRampToValueAtTime(0.0001, end)
    envelope.connect(master)

    let source: AudioScheduledSourceNode
    if (layer.kind === 'tone') {
      const osc = context.createOscillator()
      osc.type = layer.wave
      osc.frequency.setValueAtTime(layer.freq, start)
      if (layer.endFreq) osc.frequency.exponentialRampToValueAtTime(layer.endFreq, end)
      osc.connect(envelope)
      source = osc
    } else {
      const noise = context.createBufferSource()
      noise.buffer = noiseBuffer
      const filter = context.createBiquadFilter()
      filter.type = layer.filter
      filter.Q.value = layer.q
      filter.frequency.setValueAtTime(layer.freq, start)
      if (layer.endFreq) filter.frequency.exponentialRampToValueAtTime(layer.endFreq, end)
      noise.connect(filter)
      filter.connect(envelope)
      source = noise
    }
    source.start(start)
    source.stop(end + 0.02)
    source.onended = () => envelope.disconnect()
  }
}

const voiceCache = new Map<string, Promise<AudioBuffer | null>>()
/** The line playing now: a new line cuts it, so two lines never overlap. */
let currentVoice: AudioBufferSourceNode | null = null

function stopVoice(): void {
  try {
    currentVoice?.stop()
  } catch {
    // already ended
  }
  currentVoice = null
}

/** Play one of the companion's voice lines, if it exists for this locale. */
export function playVoiceLine(id: string, locale: 'en' | 'ar'): void {
  if (!VOICE_LINES[id]?.includes(locale)) return
  if (!context || !master || context.state !== 'running' || !readSoundOn()) return
  const ctx = context
  const out = master
  const key = `${locale}/${id}`
  let pending = voiceCache.get(key)
  if (!pending) {
    pending = fetch(`/audio/voice/${key}.mp3`)
      .then((res) => (res.ok ? res.arrayBuffer() : Promise.reject(new Error(String(res.status)))))
      .then((bytes) => ctx.decodeAudioData(bytes))
      .catch(() => null)
    voiceCache.set(key, pending)
  }
  void pending.then((buffer) => {
    if (!buffer || document.hidden || !readSoundOn()) return
    stopVoice()
    const source = ctx.createBufferSource()
    source.buffer = buffer
    source.connect(out)
    source.onended = () => {
      if (currentVoice === source) currentVoice = null
    }
    currentVoice = source
    source.start()
  })
}
