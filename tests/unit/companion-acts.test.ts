// @vitest-environment jsdom
import { existsSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'

import { afterEach, describe, expect, it, vi } from 'vitest'

import {
  ACT_IDS,
  ACT_MEMORY,
  REST_OF_ACT,
  actFits,
  actFrameUrls,
  actLife,
  askCompanion,
  getAct,
  nextMove,
  pickAct,
  placesOf,
  sampleActFrame,
  subscribeCompanionAsk,
  type ActId,
  type ActPlace,
  type ActScene,
  type Move,
} from '@/lib/companion-acts'
import { answerTouch, findTouchTarget, flyPlane, followPerch, scanVisiblePerches, stationInView } from '@/lib/companion-stage'

const ROOT = join(import.meta.dirname, '..', '..')
const PLACES: ActPlace[] = ['projects', 'books', 'board', 'wall', 'desk', 'letter']
const scene = (over: Partial<ActScene> = {}): ActScene => ({ places: ['desk'], night: false, winter: false, ...over })
/** A repeatable stand-in for Math.random. */
const dice = (seed = 7) => () => {
  seed = (seed * 16807) % 2147483647
  return seed / 2147483647
}

describe('what he can do (feature 013)', () => {
  /** What he did before the table: walk, wave, jump, climb, shades, stretch, being carried, falling, and the rest. */
  const EARLIER = ['walk', 'wave', 'jump', 'shades on', 'shades off', 'stretch', 'carried', 'thrown', 'fall', 'get up', 'dust off', 'annoyed look']

  it('is at least fifty different things', () => {
    expect(ACT_IDS.length + EARLIER.length).toBeGreaterThanOrEqual(50)
    expect(new Set(ACT_IDS.flatMap((id) => actFrameUrls(id).slice(0, 1))).size + Object.keys(REST_OF_ACT).length).toBe(ACT_IDS.length)
  })

  it.each(ACT_IDS)('%s has its painted frames, light enough to fetch on the way', (id) => {
    const urls = actFrameUrls(id)
    expect(urls.length > 0 || id in REST_OF_ACT).toBe(true)
    for (const url of urls) {
      const path = join(ROOT, 'public', url)
      expect(existsSync(path), url).toBe(true)
      expect(statSync(path).size).toBeLessThanOrEqual(20 * 1024)
    }
    if (getAct(id).stance === 'stand') expect(getAct(id).ms).toBeGreaterThanOrEqual(2_000)
  })

  it('has words in both languages for every line', () => {
    for (const locale of ['en', 'ar']) {
      const { lines } = JSON.parse(readFileSync(join(ROOT, 'messages', `${locale}.json`), 'utf8')).companion
      for (const id of ACT_IDS) {
        const { line } = getAct(id)
        if (line) expect(lines[line], `${locale} ${line}`).toBeTruthy()
      }
      expect(lines.asked.thanks && lines.asked.thumb).toBeTruthy()
    }
  })

  it('finds something to do in every place, posture, light and season', () => {
    for (const place of PLACES)
      for (const night of [true, false])
        for (const winter of [true, false])
          for (const stance of ['stand', 'edge', 'floor'] as const) {
            const id = pickAct(stance, scene({ places: [place], night, winter }), [], dice())
            expect(id && getAct(id).stance).toBe(stance)
          }
  })

  it('leaves winter to winter and the nap to the night', () => {
    expect(actFits('snow', scene())).toBe(false)
    expect(actFits('snow', scene({ winter: true }))).toBe(true)
    expect(actFits('groundNap', scene())).toBe(false)
    expect(actFits('groundNap', scene({ night: true }))).toBe(true)
  })

  it('does not repeat himself, and keeps to what belongs to the place', () => {
    const random = dice(41)
    const done: ActId[] = []
    for (let i = 0; i < 60; i += 1) {
      const id = pickAct('stand', scene({ places: ['letter'], winter: true }), done.slice(-ACT_MEMORY), random)!
      const { at } = getAct(id)
      expect(!at || at.includes('letter')).toBe(true)
      expect(done.slice(-ACT_MEMORY)).not.toContain(id)
      done.push(id)
    }
    expect(new Set(done).size).toBeGreaterThanOrEqual(12)
  })

  it('takes only what is possible right now, and says so when nothing is', () => {
    expect(pickAct('edge', scene(), [], dice(), (id) => id === 'edgeTea')).toBe('edgeTea')
    expect(pickAct('edge', scene(), ['edgeTea'], dice(), (id) => id === 'edgeTea')).toBe('edgeTea')
    expect(pickAct('edge', scene(), [], dice(), () => false)).toBeNull()
  })

  it('knows the places of the site', () => {
    expect(placesOf('/en', 'shelf')).toEqual(['books'])
    expect(placesOf('/ar')).toEqual(['desk'])
    expect(placesOf('/en/work/one')).toEqual(['projects'])
    expect(placesOf('/ar/contact')).toEqual(['letter'])
    expect(placesOf('/services')).toEqual(['board'])
    expect(placesOf('/en/about')).toContain('wall')
    expect(placesOf('/en/resume')).toContain('books')
  })
})

describe('how an act plays', () => {
  it('holds each painted beat for its time and comes round again', () => {
    expect(sampleActFrame('tea', 1)).toMatch(/\/tea\.webp$/)
    expect(sampleActFrame('tea', 2)).toMatch(/\/teaB\.webp$/)
    expect(sampleActFrame('tea', 3)).toMatch(/\/tea\.webp$/)
    expect(sampleActFrame('tea', Number.NaN)).toMatch(/\/teaH\.webp$/)
    expect(sampleActFrame('edgeLaptop', 1)).toBeUndefined()
  })

  it('is alive but never bounces', () => {
    for (let t = 0; t < 12; t += 0.05) {
      const { sx, sy, rotDeg } = actLife(t)
      expect(Math.abs(sx - 1)).toBeLessThanOrEqual(0.021)
      expect(Math.abs(sy - 1)).toBeLessThanOrEqual(0.035)
      expect(Math.abs(rotDeg)).toBeLessThanOrEqual(0.36)
    }
  })
})

describe('an arm on its way (specs/014-companion-guide)', () => {
  it('passes half-way going up and coming down', () => {
    expect(sampleActFrame('phone', 0)).toMatch(/\/phoneH\.webp$/)
    expect(sampleActFrame('phone', 0.2)).toMatch(/\/phone\.webp$/)
    expect(sampleActFrame('phone', getAct('phone').ms! / 1000 - 0.05)).toMatch(/\/phoneH\.webp$/)
    expect(sampleActFrame('tea', 1.6)).toMatch(/\/teaUp\.webp$/)
  })

  it('settles from nothing: the pose does not jump when it starts', () => {
    expect(actLife(0)).toMatchObject({ sx: 1, sy: 1, rotDeg: 0 })
  })

  it('never does on his own what only answers a visitor', () => {
    const scene: ActScene = { places: ['projects', 'books', 'board', 'letter'], night: true, winter: true }
    const random = dice(7)
    const seen = new Set<ActId>()
    for (let i = 0; i < 600; i += 1) {
      const id = pickAct('stand', scene, [], random)
      if (id) seen.add(id)
    }
    expect(seen.size).toBeGreaterThan(15)
    for (const id of ['listen', 'talk', 'come', 'cord'] as const) expect(seen).not.toContain(id)
  })
})

describe('what he does next', () => {
  const run = (footing: Parameters<typeof nextMove>[0], n: number) => {
    const random = dice(99)
    const moves: Move[] = []
    for (let i = 0; i < n; i += 1) moves.push(nextMove(footing, 0, moves, random))
    return moves
  }

  it('mixes his moves on the ground: no pacing, never three acts in a row', () => {
    const moves = run('ground', 300)
    expect(new Set(moves)).toEqual(new Set(['act', 'walk', 'climb', 'sit', 'rest']))
    moves.forEach((move, i) => {
      if (move !== 'act') expect(moves[i - 1]).not.toBe(move)
      else expect(moves[i - 1] === 'act' && moves[i - 2] === 'act').toBe(false)
    })
  })

  it('does a thing or two where he sits, then moves on', () => {
    expect(nextMove('floor', 1, [], dice())).toBe('up')
    expect(nextMove('edge', 2, [], dice())).toBe('down')
    expect(nextMove('ledge', 2, [], dice())).toBe('down')
    expect(nextMove('edge', 0, [], () => 0)).toBe('swap')
    expect(nextMove('edge', 0, [], () => 0.9999999)).toBe('down')
  })
})

describe('what he touches and what he sits on', () => {
  const box = (el: Element, left: number, top: number, width: number, height: number) => {
    el.getBoundingClientRect = () => new DOMRect(left, top, width, height)
  }
  afterEach(() => {
    document.body.innerHTML = ''
  })

  it('stands where his hand meets the frame, facing it, or leaves it alone', () => {
    document.body.innerHTML = '<div class="framed"></div>'
    const frame = document.querySelector('.framed')!
    box(frame, 600, 400, 300, 200)
    const hand = [38, 132] as const
    const near = findTouchTarget('level', hand, { x: 500, y: 700 }, 1400)!
    expect(near).toMatchObject({ el: frame, facing: 'right', x: 600 + 14 - 38 })
    expect(findTouchTarget('level', hand, { x: 1100, y: 700 }, 1400)).toMatchObject({ facing: 'left', x: 900 - 14 + 38 })
    expect(findTouchTarget('level', hand, { x: 500, y: 1000 }, 1400)).toBeNull()
    expect(findTouchTarget('lift', hand, { x: 500, y: 700 }, 1400)).toBeNull()
    expect(findTouchTarget('plane', hand, { x: 500, y: 700 }, 1400)).toBeNull()
  })

  it.each([
    ['rock', '<ul class="case-books"><li><a class="volume"></a></li></ul>', '.volume'],
    ['pin', '<ol class="cork-steps"><li></li></ol>', 'li'],
    ['wipe', '<div class="pc-shell"></div>', '.pc-shell'],
  ] as const)('has something within reach on Home to %s', (touch, html, selector) => {
    document.body.innerHTML = html
    const el = document.querySelector(selector)!
    box(el, 600, 400, 300, 200)
    expect(findTouchTarget(touch, [36, 120], { x: 500, y: 700 }, 1400)?.el).toBe(el)
  })

  it('moves the thing on top of its own style and leaves nothing behind', () => {
    const el = document.createElement('div')
    const animate = vi.fn()
    el.animate = animate as unknown as Element['animate']
    answerTouch(el, 'level')
    answerTouch(el, 'lift')
    answerTouch(el, 'plane')
    expect(animate).toHaveBeenCalledTimes(2)
    for (const [frames, options] of animate.mock.calls) {
      expect(options.composite).toBe('add')
      expect(options.fill).toBeUndefined()
      expect(frames.at(-1)).toEqual(frames[0])
    }
    expect(() => answerTouch(document.createElement('div'), 'level')).not.toThrow()
  })

  it('lets the plane fly the way he faces and takes it out of the page afterwards', () => {
    const flights: { frames: Keyframe[]; flight: { onfinish?: () => void; oncancel?: () => void } }[] = []
    const animate = (frames: Keyframe[]) => {
      const flight = {}
      flights.push({ frames, flight })
      return flight
    }
    Object.defineProperty(HTMLImageElement.prototype, 'animate', { configurable: true, value: animate })
    flyPlane({ x: 300, y: 500 }, 'right')
    flyPlane({ x: 300, y: 500 }, 'left')
    const planes = document.querySelectorAll<HTMLElement>('.companion-plane')
    expect(planes).toHaveLength(2)
    expect(planes[0].getAttribute('aria-hidden')).toBe('true')
    expect(flights[0].frames.at(-1)!.transform).toMatch(/translate\(\d+px/)
    expect(flights[1].frames.at(-1)!.transform).toMatch(/translate\(-\d+px/)
    for (const { flight } of flights) flight.onfinish!()
    expect(document.querySelector('.companion-plane')).toBeNull()
    Reflect.deleteProperty(HTMLImageElement.prototype, 'animate')
    expect(() => flyPlane({ x: 0, y: 0 }, 'right')).not.toThrow()
  })

  it('sees cards on the page and objects of the room, and rides with those', () => {
    document.body.innerHTML = `
      <div class="paper" id="sheet"></div>
      <section data-room-object="board" data-station="board" style="position:fixed"><div class="cork"></div></section>
      <section data-room-object="frames" data-station="frames" style="position:fixed;opacity:0"><div class="framed"></div></section>`
    const cork = document.querySelector('.cork')!
    box(document.querySelector('.paper')!, 100, 300, 400, 200)
    box(cork, 600, 260, 500, 400)
    box(document.querySelector('.framed')!, 0, 260, 500, 400)
    box(document.querySelector('[data-station="board"]')!, 0, 0, 1400, 800)
    box(document.querySelector('[data-station="frames"]')!, 0, 0, 1400, 800)
    const [sheet, board, ...more] = scanVisiblePerches()
    expect(more).toEqual([])
    expect(sheet.docTop).toBe(300)
    expect(stationInView()).toBe('board')
    box(cork, 640, 240, 500, 400)
    expect(followPerch(board)).toBe(40)
    expect(board).toMatchObject({ left: 640, right: 1140, top: 240 })
    cork.remove()
    expect(followPerch(board)).toBeNull()
  })
})

describe('askCompanion', () => {
  it('reaches him with a known act only, and stops when he is gone', () => {
    const heard = vi.fn()
    const stop = subscribeCompanionAsk(heard)
    askCompanion('thanks')
    window.dispatchEvent(new CustomEvent('companionact', { detail: 'toString' }))
    window.dispatchEvent(new CustomEvent('companionact', { detail: 3 }))
    stop()
    askCompanion('thumb')
    expect(heard.mock.calls).toEqual([['thanks']])
  })
})
