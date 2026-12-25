/* Prototype: "Into the painting" (docs/rnd/06-into-the-painting.md).
 *
 * The room painting is cut into plates that stand at real depths; one camera
 * travels from the snowy street, through the window, to Adham. World units are
 * the pixels of the room painting (3200 x 1800); z grows towards the visitor.
 * x and y are physical: the painting is never mirrored for Arabic.
 */
const LENS = 1500
const FLOOR_Y = 1546 // where wall and floor meet in the painting
const WALL = { w: 3200, h: 1800 }
const STREET_Z = 2900 // the house wall the window sits in
const ROOM_DEPTH = 2850

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v))
const mix = (a, b, t) => a + (b - a) * t
const smooth = (t) => t * t * t * (t * (t * 6 - 15) + 10)
const span = (t, a, b) => clamp((t - a) / (b - a))
const still = matchMedia('(prefers-reduced-motion: reduce)').matches
const tall = innerWidth / innerHeight < 0.8 // phones: the name goes above the window

const ground = document.getElementById('floorWorld') // lies under everything that stands, so it is its own world
const room = document.getElementById('roomWorld')
const out = document.getElementById('outWorld')

/** A painted plate standing upright: bottom-centre at (x, y), depth z. */
function stand(parent, { src, x, y = FLOOR_Y, w, h, z = 0, cls = '', html, res = 1 }) {
  const el = document.createElement('div')
  el.className = `plate ${cls}`
  el.style.width = `${w * res}px`
  el.style.height = `${h * res}px`
  if (src) el.style.backgroundImage = `url(${src})`
  if (html) el.innerHTML = html
  const base = `translate3d(${x - w / 2}px, ${y - h}px, ${z}px) scale(${1 / res})`
  el.style.transform = base
  parent.append(el)
  return { el, x, y, w, h, z, base }
}

/** A plate lying on the floor: far edge at z, near edge at z + depth. */
function lie(parent, { src, x, w, z, depth, cls = '', lift = 0, res = 1 }) {
  const el = document.createElement('div')
  el.className = `plate ${cls}`
  el.style.width = `${w * res}px`
  el.style.height = `${depth * res}px`
  el.style.backfaceVisibility = 'visible'
  if (src) el.style.backgroundImage = `url(${src})`
  el.style.transform = `translate3d(${x - w / 2}px, ${FLOOR_Y - lift}px, ${z}px) rotateX(90deg) scale(${1 / res})`
  parent.append(el)
  return { el }
}

window.SCENE = { stand, lie, room, out, LENS, FLOOR_Y, WALL, STREET_Z, ROOM_DEPTH }

// ---------------------------------------------------------------- the room
const S = 'img/'
// The wall ends where the real floor starts; prepare.py carries it past the painting's edges.
stand(room, { src: `${S}wall.webp`, x: WALL.w / 2, w: WALL.w + 2400, h: FLOOR_Y + 500, z: 0, res: 0.67 })
const floor = lie(ground, { x: WALL.w / 2, w: WALL.w + 2400, z: 0, depth: ROOM_DEPTH, res: 0.5 })
floor.el.style.background = `url(${S}floor.webp) 0 0 / 1500px 380px`
lie(ground, { src: `${S}rug.webp`, x: 700, w: 1500, z: 230, depth: 900, lift: 1 })

/** Things on the floor: art, place, and the soft shadow they throw on the wall and floor. */
const things = [
  { id: 'bookcase', x: 1385, w: 520, h: 1130, z: 120 },
  { id: 'desk', x: 640, w: 1040, h: 780, z: 420 },
  { id: 'adham', x: 1900, w: 316, h: 900, z: 640 },
  { id: 'chair', x: 640, w: 300, h: 560, z: 760 },
]
const shadows = []
for (const t of things) {
  const onWall = stand(room, { src: `${S}${t.id}-shadow.webp`, x: t.x, w: t.w * 1.24, h: t.h * 1.12, z: 2, cls: 'shadow' })
  shadows.push({ ...onWall, dz: t.z })
  const foot = lie(ground, { x: t.x, w: t.w * 1.1, z: t.z - 90, depth: 190, lift: 2, cls: 'shadow' })
  foot.el.style.background = 'radial-gradient(closest-side, rgb(58 34 18 / .42), transparent)'
  stand(room, { src: `${S}${t.id}.webp`, x: t.x, w: t.w, h: t.h, z: t.z })
}

// ------------------------------------------------------------- ink lettering
const defs = document.getElementById('defs')
const NS = 'http://www.w3.org/2000/svg'
function svg(name, attrs, parent) {
  const n = document.createElementNS(NS, name)
  for (const k in attrs) n.setAttribute(k, attrs[k])
  parent.append(n)
  return n
}
/** Blurred, roughened alpha pushed through a threshold: a drop spreading in paper fibre. */
function inkFilter(id, seed) {
  const f = svg('filter', { id, x: '-30%', y: '-40%', width: '160%', height: '180%', 'color-interpolation-filters': 'sRGB' }, defs)
  svg('feTurbulence', { type: 'fractalNoise', baseFrequency: '.018 .024', numOctaves: 4, seed, result: 'n' }, f)
  const d = svg('feDisplacementMap', { in: 'SourceGraphic', in2: 'n', scale: 0, xChannelSelector: 'R', yChannelSelector: 'G', result: 'd' }, f)
  const b = svg('feGaussianBlur', { in: 'd', stdDeviation: 0, result: 'b' }, f)
  const t = svg('feComponentTransfer', { in: 'b' }, f)
  const a = svg('feFuncA', { type: 'linear', slope: 1, intercept: 0 }, t)
  return (k) => {
    // k: 0 = wet blot, 1 = dry, sharp ink
    d.setAttribute('scale', (150 * (1 - k)).toFixed(1))
    b.setAttribute('stdDeviation', (26 * (1 - k) ** 1.4).toFixed(2))
    a.setAttribute('slope', mix(2.6, 1, k ** 3).toFixed(3))
    a.setAttribute('intercept', mix(-0.42, 0, k ** 2).toFixed(3))
  }
}
inkFilter('wet', 4)(0.72)

let seed = 1
/** Real text, split by word only (Arabic letters stay joined). Returns play(). */
function ink(el, text) {
  el.classList.add('ink')
  const words = text.split(' ').map((w, i) => {
    if (i) el.append(' ')
    const span = document.createElement('span')
    span.className = 'word'
    span.innerHTML = `<span class="dry"></span><span class="wet" aria-hidden="true"><span></span></span>`
    span.querySelector('.dry').textContent = w
    span.querySelector('.wet > span').textContent = w
    el.append(span)
    const id = `ink${seed}`
    const set = inkFilter(id, seed++)
    const dry = span.querySelector('.dry')
    dry.style.display = 'inline-block'
    dry.style.opacity = still ? 1 : 0
    span.addEventListener('pointermove', (e) => {
      const wet = span.querySelector('.wet')
      wet.style.setProperty('--mx', `${e.offsetX}px`)
      wet.style.setProperty('--my', `${e.offsetY}px`)
    })
    span.addEventListener('pointerleave', () => span.querySelector('.wet').style.setProperty('--mx', '-9em'))
    return { dry, set, id }
  })
  let played = false
  return () => {
    if (played || still) return
    played = true
    words.forEach(({ dry, set, id }, i) => {
      const t0 = performance.now() + i * 260
      dry.style.filter = `url(#${id})`
      set(0)
      const step = (now) => {
        const p = clamp((now - t0) / 1700)
        dry.style.opacity = clamp(p * 5)
        set(1 - (1 - p) ** 3)
        if (p < 1) requestAnimationFrame(step)
        else dry.style.filter = ''
      }
      requestAnimationFrame(step)
    })
  }
}

// ------------------------------------------------------------- the street
const OPEN = { x: 0.3661, y: 0.205, w: 0.2641, h: 0.5635 } // printed by prepare.py
const HOUSE_W = 3400
const HOUSE_H = (HOUSE_W * 9) / 16
const winW = OPEN.w * HOUSE_W
const winH = OPEN.h * HOUSE_H
const WIN = { x: 1620, y: 1010 } // window centre in room coordinates
const houseLeft = WIN.x - (OPEN.x + OPEN.w / 2) * HOUSE_W
const houseTop = WIN.y - (OPEN.y + OPEN.h / 2) * HOUSE_H
stand(out, { src: `${S}house.webp`, x: houseLeft + HOUSE_W / 2, y: houseTop + HOUSE_H, w: HOUSE_W, h: HOUSE_H + (340 / 1344) * HOUSE_W, z: STREET_Z, res: 0.79 })

const sash = (side) => {
  const s = stand(out, { src: `${S}sash.webp`, x: WIN.x + (side * winW) / 4, y: WIN.y + winH / 2, w: winW / 2, h: winH, z: STREET_Z + 6 })
  s.el.style.backfaceVisibility = 'visible'
  s.el.style.transformOrigin = side < 0 ? '0 50%' : '100% 50%'
  return (open) => {
    s.el.style.transform = `translate3d(${s.x - s.w / 2}px, ${s.y - s.h}px, ${s.z}px) rotateY(${side * 112 * open}deg)`
  }
}
const sashes = [sash(-1), sash(1)]

function wallText(parent, id, x, y, z, tag = 'div') {
  const el = document.createElement(tag)
  el.id = id
  el.dir = 'rtl'
  el.style.cssText = `position:absolute;left:0;top:0;transform-origin:0 0;transform:translate3d(${x}px,${y}px,${z}px) translateX(-100%)`
  parent.append(el)
  return el
}
const nameX = WIN.x + (tall ? 500 : 1545)
const inkName1 = ink(wallText(out, 'name', nameX, WIN.y - (tall ? 1640 : 500), STREET_Z + 4, 'h1'), 'أدهم')
const second = wallText(out, 'name2', nameX, WIN.y - (tall ? 1245 : 120), STREET_Z + 4)
second.style.fontSize = tall ? '290px' : '246px'
const inkName2 = ink(second, 'قيشاوي')
const role = wallText(out, 'role', nameX, WIN.y + (tall ? -880 : 215), STREET_Z + 4, 'p')
role.textContent = 'مطوّر ويب، ببني مواقع بتتعاش'

const hello = wallText(room, 'hello', tall ? 2190 : 2640, tall ? 215 : 215, 3)
const inkHello = ink(hello, 'اتفضل')
const hello2 = wallText(room, 'hello2', tall ? 2182 : 2630, tall ? 380 : 418, 3, 'p')
hello2.textContent = 'ده مكان شغلي'

// --------------------------------------------------------------- the camera
/** Camera stops: progress, position. z is the camera's distance from the room's wall. */
const PATH = tall ? [
  { t: 0, x: WIN.x, y: WIN.y - 470, z: STREET_Z + 4300 },
  { t: 0.1, x: WIN.x, y: WIN.y - 440, z: STREET_Z + 4100 },
  { t: 0.42, x: 1700, y: 1000, z: STREET_Z + 330 },
  { t: 0.58, x: 1880, y: 960, z: 2700 },
  { t: 0.7, x: 1900, y: 940, z: 2560 },
  { t: 0.8, x: 1900, y: 940, z: 2540 },
  { t: 1, x: 1385, y: 985, z: 1980 },
] : [
  { t: 0, x: WIN.x + 430, y: 1010, z: STREET_Z + 2300 },
  { t: 0.1, x: WIN.x + 420, y: 1010, z: STREET_Z + 2190 },
  { t: 0.42, x: WIN.x, y: 1000, z: STREET_Z + 330 },
  { t: 0.58, x: 1560, y: 960, z: 2620 },
  { t: 0.7, x: 1680, y: 905, z: 2440 },
  { t: 0.8, x: 1680, y: 905, z: 2420 },
  { t: 1, x: 1480, y: 985, z: 1480 },
]
/** Monotone cubic through the stops, so the camera never overshoots or halts mid-way. */
function track(key) {
  const xs = PATH.map((p) => p.t)
  const ys = PATH.map((p) => p[key])
  const n = xs.length
  const d = []
  for (let i = 0; i < n - 1; i++) d.push((ys[i + 1] - ys[i]) / (xs[i + 1] - xs[i]))
  const m = [0]
  for (let i = 1; i < n - 1; i++) m.push(d[i - 1] * d[i] <= 0 ? 0 : (2 * d[i - 1] * d[i]) / (d[i - 1] + d[i]))
  m.push(0)
  return (t) => {
    let i = 0
    while (i < n - 2 && t > xs[i + 1]) i++
    const h = xs[i + 1] - xs[i]
    const u = clamp((t - xs[i]) / h)
    const u2 = u * u
    const u3 = u2 * u
    return (2 * u3 - 3 * u2 + 1) * ys[i] + (u3 - 2 * u2 + u) * h * m[i] + (-2 * u3 + 3 * u2) * ys[i + 1] + (u3 - u2) * h * m[i + 1]
  }
}
const camX = track('x')
const camY = track('y')
const camZ = track('z')

const stages = [document.getElementById('room'), document.getElementById('out')]
const dawn = document.getElementById('dawn')
const glow = document.getElementById('glow')
const hint = document.getElementById('hint')
const canvas = document.getElementById('snow')
const ctx = canvas.getContext('2d')

let vw = 0
let vh = 0
let unit = 1
function size() {
  vw = innerWidth
  vh = innerHeight
  // One world unit on screen: fill by height on wide screens, keep the scene legible on tall ones.
  unit = Math.max(vh / 900, vw / 1600)
  for (const s of stages) s.style.perspective = `${LENS * unit}px`
  const dpr = Math.min(devicePixelRatio || 1, 1.5)
  canvas.width = vw * dpr
  canvas.height = vh * dpr
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
}
addEventListener('resize', size)
size()

const flakes = Array.from({ length: 260 }, () => ({
  x: (Math.random() - 0.5) * 3600,
  y: Math.random() * 2200 - 200,
  z: STREET_Z + 40 + Math.random() * 1500,
  r: 3 + Math.random() * 7,
  v: 70 + Math.random() * 110,
  p: Math.random() * 6.3,
}))

const pointer = { x: 0, y: 0, sx: 0, sy: 0 }
if (matchMedia('(pointer: fine)').matches && !still) {
  addEventListener('pointermove', (e) => {
    pointer.x = (e.clientX / vw) * 2 - 1
    pointer.y = (e.clientY / vh) * 2 - 1
  })
}

let progress = 0
let last = performance.now()
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000)
  last = now
  const max = document.documentElement.scrollHeight - vh
  const goal = clamp(scrollY / max)
  progress += (goal - progress) * (still ? 1 : 1 - Math.exp(-dt * 6))
  const t = progress
  pointer.sx += (pointer.x - pointer.sx) * (1 - Math.exp(-dt * 3.5))
  pointer.sy += (pointer.y - pointer.sy) * (1 - Math.exp(-dt * 3.5))

  const near = 1 - span(t, 0.3, 0.42) + span(t, 0.5, 0.6)
  const x = camX(t) + pointer.sx * 95 * near
  const y = camY(t) + pointer.sy * 42 * near
  const z = camZ(t)
  const turn = `scale3d(${unit},${unit},${unit}) translate3d(0,0,${LENS - z}px) translate3d(${-x}px,${-y}px,0)`
  ground.style.transform = turn
  room.style.transform = turn
  out.style.transform = turn

  // The street leaves once the camera is through the window.
  const through = z < STREET_Z + 60
  stages[1].style.visibility = through ? 'hidden' : 'visible'
  const open = smooth(span(t, 0.1, 0.33))
  sashes.forEach((set) => set(open))

  // Dawn outside, morning once inside.
  const morning = smooth(span(t, 0.36, 0.7))
  dawn.style.opacity = (0.72 * (1 - morning)).toFixed(3)
  glow.style.opacity = mix(0.25, 0.95, morning).toFixed(3)
  glow.style.transform = `translate(${(pointer.sx * 0.5 + 0.5) * vw - 0.35 * vh}px, ${(pointer.sy * 0.5 + 0.5) * vh - 0.35 * vh}px)`

  // Shadows fall away from the light, further for things that stand further from the wall.
  const lx = mix(-0.35, pointer.sx, 0.75)
  for (const s of shadows) {
    s.el.style.transform = `translate3d(${s.x - s.w / 2 - lx * s.dz * 0.42 + s.dz * 0.1}px, ${s.y - s.h - s.dz * 0.05 - pointer.sy * s.dz * 0.06}px, 2px)`
    s.el.style.opacity = mix(0.75, 0.42, clamp(s.dz / 800)).toFixed(2)
  }

  if (t > 0.6) inkHello()
  hello2.style.opacity = smooth(span(t, 0.66, 0.74))
  hint.style.opacity = t < 0.03 ? 1 : 0

  // Snow lives in the same space, so it streams past as the camera moves in.
  ctx.clearRect(0, 0, vw, vh)
  if (!through) {
    ctx.fillStyle = '#fff'
    for (const f of flakes) {
      if (!still) {
        f.y += f.v * dt
        f.x += Math.sin(now / 1400 + f.p) * 14 * dt
        if (f.y > 2000) f.y = -200
      }
      const d = z - f.z
      if (d < 60) continue
      const k = (LENS / d) * unit
      const sx = vw / 2 + (f.x + WIN.x + 300 - x) * k
      const sy = vh / 2 + (f.y - y) * k
      const r = Math.min(f.r * k * 0.5, 26)
      if (sx < -30 || sx > vw + 30 || sy < -30 || sy > vh + 30) continue
      ctx.globalAlpha = clamp((d - 60) / 260) * (r > 9 ? 0.5 : 0.88)
      ctx.beginPath()
      ctx.arc(sx, sy, r, 0, 6.2832)
      ctx.fill()
    }
    ctx.globalAlpha = 1
  }
  window.FRAMES = (window.FRAMES || 0) + 1
  requestAnimationFrame(frame)
}

document.fonts.ready.then(() => {
  requestAnimationFrame(frame)
  setTimeout(() => {
    inkName1()
    setTimeout(inkName2, 380)
  }, 350)
})
