// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  MASCOT_POSES,
  chooseClearPerchX,
  syncPerchesToScroll,
  type PerchSurface,
} from '@/lib/companion-dock'
import {
  ACTION_SEQUENCES,
  FRAME_FOOT_BASELINE,
  frameFootDropRatio,
} from '@/lib/companion-sequences'
import {
  isActionFramesReady,
  loadActionFrames,
  resetMascotImageCaches,
} from '@/components/companion/MascotWarpCanvas'

describe('syncPerchesToScroll', () => {
  it('derives viewport tops from document tops for the current scroll', () => {
    const perches: PerchSurface[] = [
      { id: 'a', left: 0, right: 200, top: 400, docTop: 400 },
      { id: 'b', left: 0, right: 200, top: 900, docTop: 900 },
    ]
    const out = syncPerchesToScroll(perches, 250)
    expect(out).toBe(perches)
    expect(perches.map((p) => p.top)).toEqual([150, 650])
  })

  it('leaves perches without a document top untouched', () => {
    const perches: PerchSurface[] = [{ id: 'legacy', left: 0, right: 200, top: 300 }]
    syncPerchesToScroll(perches, 999)
    expect(perches[0].top).toBe(300)
  })

  it('is idempotent for the same scroll offset', () => {
    const perches: PerchSurface[] = [{ id: 'a', left: 0, right: 200, top: 0, docTop: 500 }]
    syncPerchesToScroll(perches, 100)
    syncPerchesToScroll(perches, 100)
    expect(perches[0].top).toBe(400)
  })
})

describe('chooseClearPerchX leg zone', () => {
  const ledge: PerchSurface = { id: 'card', left: 100, right: 700, top: 400 }

  it('rejects a spot whose shins would cover the card title just under the ledge', () => {
    const title = { left: 100, right: 700, top: 412, bottom: 440 }
    expect(chooseClearPerchX(ledge, 400, [title])).toBeNull()
  })

  it('ignores content deeper in the card than the shins reach', () => {
    const body = { left: 100, right: 700, top: 460, bottom: 520 }
    expect(chooseClearPerchX(ledge, 400, [body])).toBe(400)
  })

  it('slides aside when the title only covers part of the ledge', () => {
    const title = { left: 100, right: 380, top: 410, bottom: 440 }
    const x = chooseClearPerchX(ledge, 300, [title])
    expect(x).not.toBeNull()
    expect(x! - 44 * 0.7).toBeGreaterThanOrEqual(380)
  })

  it('legDrop 0 restores the head-only check', () => {
    const title = { left: 100, right: 700, top: 412, bottom: 440 }
    expect(chooseClearPerchX(ledge, 400, [title], { legDrop: 0 })).toBe(400)
  })
})

describe('painted foot alignment', () => {
  it('drops the mid-air tucks onto the shared baseline', () => {
    expect(frameFootDropRatio('/studio/mascot/jump03.webp')).toBeCloseTo((FRAME_FOOT_BASELINE - 266) / 320)
    expect(frameFootDropRatio('/studio/mascot/jump04.webp')).toBeCloseTo((FRAME_FOOT_BASELINE - 284) / 320)
  })

  it('leaves baseline frames and unknown sources in place', () => {
    for (const url of ACTION_SEQUENCES.walk.frameUrls) expect(frameFootDropRatio(url)).toBe(0)
    expect(frameFootDropRatio('/studio/mascot/jump01.webp')).toBe(0)
    expect(frameFootDropRatio(undefined)).toBe(0)
  })

  it('anchors the jumpFall pose at its painted feet (row 282)', () => {
    expect(MASCOT_POSES.jumpFall.anchorRatio * 320).toBeCloseTo(282)
  })
})

describe('loadActionFrames', () => {
  let decode: ReturnType<typeof vi.fn>

  beforeEach(() => {
    resetMascotImageCaches()
    decode = vi.fn(() => Promise.resolve())
    Object.defineProperty(HTMLImageElement.prototype, 'decode', {
      configurable: true,
      writable: true,
      value: decode,
    })
  })

  afterEach(() => {
    resetMascotImageCaches()
    delete (HTMLImageElement.prototype as { decode?: unknown }).decode
  })

  it('marks an action ready only after every frame decodes', async () => {
    let release!: () => void
    const gate = new Promise<void>((r) => (release = r))
    decode.mockImplementationOnce(() => gate)
    loadActionFrames('jump')
    expect(decode).toHaveBeenCalledTimes(ACTION_SEQUENCES.jump.frameUrls.length)
    await Promise.resolve()
    expect(isActionFramesReady('jump')).toBe(false)
    release()
    await gate
    await new Promise((r) => setTimeout(r, 0))
    expect(isActionFramesReady('jump')).toBe(true)
  })

  it('starts each action once', () => {
    loadActionFrames('walk')
    loadActionFrames('walk')
    expect(decode).toHaveBeenCalledTimes(ACTION_SEQUENCES.walk.frameUrls.length)
  })

  it('keeps a failed action on its fallback and lets a later play retry', async () => {
    decode.mockImplementationOnce(() => Promise.reject(new Error('404')))
    loadActionFrames('sitCard')
    await new Promise((r) => setTimeout(r, 0))
    expect(isActionFramesReady('sitCard')).toBe(false)
    loadActionFrames('sitCard')
    await new Promise((r) => setTimeout(r, 0))
    expect(isActionFramesReady('sitCard')).toBe(true)
  })
})
