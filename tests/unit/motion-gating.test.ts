import { describe, expect, it } from 'vitest'

import {
  motionEnvironment,
  resolveMotionGate,
  resolveStoryGate,
  type MotionGateInput,
} from '@/lib/motion-gating'

/** The four inputs, exhaustive truth table (data-model.md §2). */
const INPUT_KEYS: Array<keyof MotionGateInput> = [
  'prefersReducedMotion',
  'saveData',
  'ambientPaused',
  'hidden',
]

describe('resolveMotionGate', () => {
  it('returns "full" only when every suppressor is false', () => {
    expect(
      resolveMotionGate({
        prefersReducedMotion: false,
        saveData: false,
        ambientPaused: false,
        hidden: false,
      }),
    ).toBe('full')
  })

  it.each(INPUT_KEYS.map((key) => [key] as const))(
    'returns "static" when only %s is true',
    (key) => {
      const input: MotionGateInput = {
        prefersReducedMotion: false,
        saveData: false,
        ambientPaused: false,
        hidden: false,
      }
      input[key] = true
      expect(resolveMotionGate(input)).toBe('static')
    },
  )

  it('exhaustive truth table: 15 of 16 combinations are "static"', () => {
    let full = 0
    let staticCount = 0
    for (let mask = 0; mask < 1 << INPUT_KEYS.length; mask += 1) {
      const input = {
        prefersReducedMotion: Boolean(mask & 1),
        saveData: Boolean(mask & 2),
        ambientPaused: Boolean(mask & 4),
        hidden: Boolean(mask & 8),
      }
      if (resolveMotionGate(input) === 'full') {
        full += 1
      } else {
        staticCount += 1
      }
    }
    expect(full).toBe(1)
    expect(staticCount).toBe(15)
  })

  it('environment reader degrades safely outside the browser', () => {
    // jsdom provides window/matchMedia via the vitest environment; the point of
    // this case is that read() never throws and reflects document visibility.
    const env = motionEnvironment()
    const input = env.read()
    expect(typeof input.prefersReducedMotion).toBe('boolean')
    expect(typeof input.hidden).toBe('boolean')
    expect(typeof input.saveData).toBe('boolean')
    expect(input.ambientPaused).toBe(false)
  })
})

describe('resolveStoryGate', () => {
  const base = { prefersReducedMotion: false, saveData: false, ambientPaused: false, hidden: false }
  it('ignores the ambient toggle and tab visibility', () => {
    expect(resolveStoryGate({ ...base, ambientPaused: true })).toBe('full')
    expect(resolveStoryGate({ ...base, hidden: true })).toBe('full')
  })
  it('goes static only for the system preferences', () => {
    expect(resolveStoryGate({ ...base, prefersReducedMotion: true })).toBe('static')
    expect(resolveStoryGate({ ...base, saveData: true })).toBe('static')
  })
})
