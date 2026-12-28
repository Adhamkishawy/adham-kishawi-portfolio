/**
 * What the small painted Adham can do (specs/013-companion-life): one table,
 * one line per act. An act is a painted frame or two, the place it needs
 * (on his feet, on the edge of something, on the floor), and where on the site
 * it makes sense. Pure: no DOM besides `askCompanion`, no React.
 */

export type ActStance = 'stand' | 'edge' | 'floor'

/** What is in front of the visitor right now. */
export type ActPlace = 'projects' | 'books' | 'board' | 'wall' | 'desk' | 'letter'

/** Something in the page that answers when he touches it (globals.css `[data-touched]`). */
export type ActTouch = 'level' | 'lift' | 'plane' | 'rock' | 'wipe' | 'pin'

/** Rest activities he already had before the acts: they stay in the same draw. */
export type RestActivity = 'floorLaptop' | 'floorCoffee' | 'floorBook' | 'sitLaptop' | 'sitCoffee' | 'sitBook'

export interface CompanionAct {
  stance: ActStance
  /** Painted frames with the seconds each is held; they repeat until the act ends. */
  beats: ReadonlyArray<readonly [frame: string, seconds: number]>
  /** Painted half-way into the first beat: passed on the way in and on the way out. */
  half?: string
  /** How long he stays with it on his feet. Sitting acts last as long as he sits. */
  ms?: number
  /** Where it is at home. An act with no place fits everywhere. */
  at?: readonly ActPlace[]
  when?: 'winter' | 'night' | 'day'
  touch?: ActTouch
  /** His raised hand: px in front of him and above his feet. Every touch needs it. */
  hand?: readonly [ahead: number, up: number]
  /** Warm drink: where the steam rises, px from his middle and above his feet. */
  steam?: readonly [dx: number, up: number]
  /** `companion.lines.<key>` in messages: said now and then, not every time. */
  line?: string
  /** Painted from the side: he may be turned towards what he does. */
  turns?: true
  /** Never on his own: only as the answer to something the visitor did. */
  asked?: true
}

const act = (def: CompanionAct) => def

export const COMPANION_ACTS = {
  // On his feet
  phone: act({ stance: 'stand', half: 'phoneH', beats: [['phone', 4]], ms: 4200 }),
  call: act({ stance: 'stand', half: 'callH', beats: [['call', 1.9], ['callB', 1.1]], ms: 5200, at: ['letter'] }),
  note: act({ stance: 'stand', half: 'noteH', beats: [['note', 0.5], ['noteB', 0.5]], ms: 4500, at: ['board', 'letter'], line: 'note' }),
  sketch: act({ stance: 'stand', half: 'sketchH', beats: [['sketch', 1.5], ['sketchB', 1.1]], ms: 5200, at: ['projects', 'wall'] }),
  level: act({ stance: 'stand', half: 'levelH', beats: [['level', 3]], ms: 2600, at: ['wall', 'projects'], touch: 'level', hand: [38, 132], turns: true, line: 'level' }),
  reach: act({ stance: 'stand', half: 'reachH', beats: [['reach', 3]], ms: 2400, at: ['books'], touch: 'lift', hand: [37, 148], turns: true, line: 'reach' }),
  carry: act({ stance: 'stand', beats: [['carry', 4]], ms: 3600, at: ['books'] }),
  look: act({ stance: 'stand', half: 'lookH', beats: [['look', 4]], ms: 4200, at: ['wall', 'projects', 'board'], turns: true }),
  water: act({ stance: 'stand', half: 'waterH', beats: [['water', 4]], ms: 3800, at: ['books', 'desk'], turns: true }),
  tea: act({ stance: 'stand', half: 'teaH', beats: [['tea', 1.55], ['teaUp', 0.13], ['teaB', 1.15], ['teaUp', 0.13]], ms: 5800, steam: [-21, 110], line: 'tea' }),
  music: act({ stance: 'stand', half: 'musicH', beats: [['music', 4]], ms: 5200 }),
  present: act({ stance: 'stand', half: 'presentH', beats: [['present', 4]], ms: 3200, at: ['projects', 'board'], turns: true }),
  pointUp: act({ stance: 'stand', half: 'pointUpH', beats: [['pointUp', 4]], ms: 2800, at: ['projects', 'wall'] }),
  pointDown: act({ stance: 'stand', half: 'pointDownH', beats: [['pointDown', 4]], ms: 2800, at: ['desk', 'projects'] }),
  think: act({ stance: 'stand', half: 'thinkH', beats: [['think', 4]], ms: 3400, at: ['board', 'books'] }),
  idea: act({ stance: 'stand', half: 'ideaH', beats: [['idea', 4]], ms: 2400, at: ['board'], line: 'idea' }),
  thanks: act({ stance: 'stand', half: 'thanksH', beats: [['thanks', 4]], ms: 3000, at: ['letter'] }),
  thumb: act({ stance: 'stand', half: 'thumbH', beats: [['thumb', 4]], ms: 2400, at: ['letter', 'board'] }),
  shake: act({ stance: 'stand', half: 'shakeH', beats: [['shake', 4]], ms: 3000, at: ['letter'], turns: true, line: 'shake' }),
  watch: act({ stance: 'stand', half: 'watchH', beats: [['watch', 4]], ms: 2400 }),
  sleeves: act({ stance: 'stand', beats: [['sleeves', 4]], ms: 2800, at: ['desk', 'projects'] }),
  cold: act({ stance: 'stand', beats: [['cold', 4]], ms: 3200, when: 'winter', line: 'cold' }),
  snow: act({ stance: 'stand', beats: [['snow', 4]], ms: 3600, when: 'winter' }),
  photo: act({ stance: 'stand', beats: [['photo', 4]], ms: 2800, at: ['projects', 'wall'] }),
  letter: act({ stance: 'stand', beats: [['letter', 4]], ms: 3400, at: ['letter'], line: 'letter' }),
  plane: act({ stance: 'stand', beats: [['planeFold', 2.1], ['planeThrow', 9]], ms: 3600, at: ['letter', 'board'], touch: 'plane', hand: [49, 129], turns: true }),
  paint: act({ stance: 'stand', beats: [['paint', 4]], ms: 4600, at: ['wall', 'projects'], turns: true }),
  sweep: act({ stance: 'stand', beats: [['sweep', 0.55], ['sweepB', 0.55]], ms: 4400, at: ['desk', 'letter'] }),
  globe: act({ stance: 'stand', beats: [['globe', 4]], ms: 2800, at: ['books'], touch: 'rock', hand: [35, 117], turns: true }),
  wipe: act({ stance: 'stand', beats: [['wipe', 4]], ms: 3000, at: ['projects'], touch: 'wipe', hand: [34, 125], turns: true }),
  pin: act({ stance: 'stand', beats: [['pin', 4]], ms: 2600, at: ['board'], touch: 'pin', hand: [36, 120], turns: true, line: 'level' }),
  // Only when he is asked (specs/014-companion-guide) or the lamp is pulled.
  listen: act({ stance: 'stand', beats: [['listen', 4]], ms: 2600, asked: true }),
  talk: act({ stance: 'stand', beats: [['talk', 1.5], ['talkB', 1.3]], ms: 5200, asked: true }),
  come: act({ stance: 'stand', beats: [['come', 4]], ms: 2600, asked: true }),
  cord: act({ stance: 'stand', beats: [['cord', 4]], ms: 2000, asked: true }),
  lace: act({ stance: 'stand', beats: [['lace', 4]], ms: 3000 }),
  // On the edge of a card, a frame, the bookcase, the computer
  edgeLaptop: act({ stance: 'edge', beats: [] }),
  edgeCoffee: act({ stance: 'edge', beats: [] }),
  edgeBook: act({ stance: 'edge', beats: [], at: ['books', 'desk'] }),
  edgePhone: act({ stance: 'edge', beats: [['edgePhone', 4]] }),
  edgeSketch: act({ stance: 'edge', beats: [['edgeSketch', 1.3], ['edgeSketchB', 0.8]], at: ['projects', 'wall'] }),
  edgeMusic: act({ stance: 'edge', beats: [['edgeMusic', 4]] }),
  edgeSky: act({ stance: 'edge', beats: [['edgeSky', 4]] }),
  edgeLegs: act({ stance: 'edge', beats: [['edgeLegs', 0.7], ['edgeLegsB', 0.7]] }),
  edgeTea: act({ stance: 'edge', beats: [['edgeTea', 4]], steam: [-10, 64] }),
  edgeWatch: act({ stance: 'edge', beats: [['edgeWatch', 4]], at: ['projects', 'letter'] }),
  // On the floor
  groundLaptop: act({ stance: 'floor', beats: [], at: ['projects', 'desk'] }),
  groundCoffee: act({ stance: 'floor', beats: [] }),
  groundBook: act({ stance: 'floor', beats: [], at: ['books', 'desk'] }),
  groundSketch: act({ stance: 'floor', beats: [['groundSketch', 4]], at: ['projects', 'wall'] }),
  groundNap: act({ stance: 'floor', beats: [['groundNap', 4]], when: 'night' }),
  groundCards: act({ stance: 'floor', beats: [['groundCards', 4]], at: ['board'] }),
  groundHouse: act({ stance: 'floor', beats: [['groundHouse', 4]], at: ['board', 'projects'] }),
} as const satisfies Record<string, CompanionAct>

export type ActId = keyof typeof COMPANION_ACTS

export const ACT_IDS = Object.keys(COMPANION_ACTS) as ActId[]

/** The acts that were there first are drawn by their own code, not from this table's frames. */
export const REST_OF_ACT: Readonly<Partial<Record<ActId, RestActivity>>> = {
  edgeLaptop: 'sitLaptop',
  edgeCoffee: 'sitCoffee',
  edgeBook: 'sitBook',
  groundLaptop: 'floorLaptop',
  groundCoffee: 'floorCoffee',
  groundBook: 'floorBook',
}

export const getAct = (id: ActId): CompanionAct => COMPANION_ACTS[id]

export const actFrameUrl = (frame: string) => `/studio/mascot/acts/${frame}.webp`

export function actFrameUrls(id: ActId): string[] {
  const { beats, half } = getAct(id)
  return [...new Set([...beats.map(([frame]) => frame), ...(half ? [half] : [])])].map(actFrameUrl)
}

/** How long an arm is half-way: with the dissolve around it, a quarter of a second up or down. */
const HALF_SEC = 0.13

/** The painted frame on show `elapsedSec` into an act. */
export function sampleActFrame(id: ActId, elapsedSec: number): string | undefined {
  const { beats, half, ms } = getAct(id)
  if (beats.length === 0) return undefined
  const whole = beats.reduce((sum, [, seconds]) => sum + seconds, 0)
  const at = Number.isFinite(elapsedSec) ? Math.max(0, elapsedSec) : 0
  if (half && (at < HALF_SEC || (ms !== undefined && at >= ms / 1000 - HALF_SEC))) return actFrameUrl(half)
  let t = at % whole
  for (const [frame, seconds] of beats) {
    if (t < seconds) return actFrameUrl(frame)
    t -= seconds
  }
  return actFrameUrl(beats[beats.length - 1][0])
}

/**
 * The life on top of a painted act: he settles into it, breathes, and shifts
 * his weight a little. Small numbers on purpose: a real person, not a puppet.
 */
export function actLife(elapsedSec: number): { sx: number; sy: number; ty: number; rotDeg: number } {
  const t = Number.isFinite(elapsedSec) ? Math.max(0, elapsedSec) : 0
  // A small give in the knees that starts from nothing: no jump when the pose changes.
  const settle = t * 11 * Math.exp(1 - t * 11)
  const breath = Math.sin(t * 1.75)
  return {
    sx: 1 + 0.02 * settle,
    sy: 1 - 0.03 * settle + 0.0045 * breath,
    ty: 0,
    rotDeg: 0.35 * Math.sin(t * 0.8) * (1 - settle),
  }
}

export interface ActScene {
  places: readonly ActPlace[]
  night: boolean
  winter: boolean
}

export function actFits(id: ActId, scene: ActScene): boolean {
  const { when } = getAct(id)
  return !when || (when === 'winter' ? scene.winter : (when === 'night') === scene.night)
}

/** How many acts he remembers: none of them comes back before this many others. */
export const ACT_MEMORY = 9

/**
 * The next thing he does. What belongs to this place comes first (three times
 * as likely), acts of other places are left for those places, and what he has
 * just done waits its turn.
 */
export function pickAct(
  stance: ActStance,
  scene: ActScene,
  recent: readonly ActId[],
  random: () => number = Math.random,
  can: (id: ActId) => boolean = () => true,
): ActId | null {
  const pool = ACT_IDS.filter((id) => {
    const { stance: own, at, asked } = getAct(id)
    return own === stance && !asked && actFits(id, scene) && can(id) && (!at || at.some((place) => scene.places.includes(place)))
  })
  if (pool.length === 0) return null
  // The longest memory that still leaves a choice.
  let fresh: ActId[] = []
  for (let n = Math.min(ACT_MEMORY, recent.length); n >= 0 && fresh.length === 0; n -= 1) {
    const last = n === 0 ? [] : recent.slice(-n)
    fresh = pool.filter((id) => !last.includes(id))
  }
  const weight = (id: ActId) => (getAct(id).at ? 3 : 1)
  let ticket = random() * fresh.reduce((sum, id) => sum + weight(id), 0)
  for (const id of fresh) {
    ticket -= weight(id)
    if (ticket < 0) return id
  }
  return fresh[fresh.length - 1]
}

/* ------------------------------------------------------ what he does next */

/** Where he is: on the floor's boards, sitting there, on a ledge's top, sitting on its edge. */
export type Footing = 'ground' | 'floor' | 'ledge' | 'edge'

/** `swap` changes what is in his hands, `up` gets him on his feet, `down` off the ledge. */
export type Move = 'act' | 'walk' | 'climb' | 'sit' | 'rest' | 'swap' | 'up' | 'down'

const MOVES: Readonly<Record<Footing, ReadonlyArray<readonly [Move, number]>>> = {
  ground: [['act', 6], ['walk', 2], ['climb', 4], ['sit', 3], ['rest', 1]],
  ledge: [['act', 3], ['sit', 4], ['down', 1]],
  floor: [['swap', 2], ['up', 3]],
  edge: [['swap', 3], ['down', 2]],
}

/** After this many things in one spot he moves on. */
const STAY: Readonly<Record<Footing, number>> = { ground: Infinity, ledge: 2, floor: 1, edge: 2 }

/**
 * His next move. `done` counts what he has already done in this spot; `last`
 * are his moves so far, so he neither paces up and down nor stands there doing
 * one act after another.
 */
export function nextMove(
  footing: Footing,
  done: number,
  last: readonly Move[],
  random: () => number = Math.random,
): Move {
  const leave = footing === 'floor' ? 'up' : 'down'
  if (done >= STAY[footing]) return leave
  const [before, previous] = last.slice(-2)
  const open = MOVES[footing].filter(([move]) =>
    footing !== 'ground' || (move === 'act' ? !(before === 'act' && previous === 'act') : move !== last.at(-1)),
  )
  let ticket = random() * open.reduce((sum, [, weight]) => sum + weight, 0)
  for (const [move, weight] of open) {
    ticket -= weight
    if (ticket < 0) return move
  }
  return open[open.length - 1][0]
}

const PLACE_OF_STATION: Readonly<Record<string, ActPlace>> = {
  monitor: 'projects',
  shelf: 'books',
  board: 'board',
  frames: 'wall',
  door: 'letter',
}

/** The places of a page: on Home the station in view, elsewhere what the page is about. */
export function placesOf(pathname: string, station?: string | null): ActPlace[] {
  const own = station ? PLACE_OF_STATION[station] : undefined
  if (own) return [own]
  const clean = pathname.replace(/^\/(en|ar)(?=\/|$)/, '') || '/'
  if (clean.startsWith('/work')) return ['projects']
  if (clean.startsWith('/services')) return ['board']
  if (clean.startsWith('/about')) return ['wall', 'desk']
  if (clean.startsWith('/contact')) return ['letter']
  if (clean.startsWith('/resume')) return ['books', 'desk']
  return ['desk']
}

/* ------------------------------------------------- the page asks him something */

const ASK_EVENT = 'companionact'

/** The page has news for him (a letter was sent, an address copied): he answers with an act. */
export function askCompanion(id: ActId): void {
  if (typeof window !== 'undefined') window.dispatchEvent(new CustomEvent(ASK_EVENT, { detail: id }))
}

export function subscribeCompanionAsk(listener: (id: ActId) => void): () => void {
  const on = (event: Event) => {
    const id = (event as CustomEvent<unknown>).detail
    if (typeof id === 'string' && Object.hasOwn(COMPANION_ACTS, id)) listener(id as ActId)
  }
  window.addEventListener(ASK_EVENT, on)
  return () => window.removeEventListener(ASK_EVENT, on)
}
