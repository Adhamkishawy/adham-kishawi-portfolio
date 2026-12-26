/**
 * The pointer over ink lettering is a fountain pen: its nib stands exactly
 * where the pointer is, leans with the hand, and leaves a few drops that sink
 * into the paper. Mouse only. With reduced motion the pen stays, without the
 * lean and the drops.
 */

/** The pen, tip at (0,0), drawn upright; the CSS turns it like a hand holds it. */
const PEN =
  '<svg viewBox="-14 -4 28 76" aria-hidden="true" focusable="false">' +
  '<path class="ink-pen-rim" d="M0 0C2.6 8 8 13.500 8 21.500L5.600 31H6.500V66a6.500 5 0 0 1-13 0V31H-5.600L-8 21.500C-8 13.500-2.600 8 0 0Z"/>' +
  '<path class="ink-pen-nib" d="M0 0C2.600 8 8 13.500 8 21.500L5.600 31H-5.600L-8 21.500C-8 13.500-2.600 8 0 0Z"/>' +
  '<path class="ink-pen-slit" d="M0 1.500V17.500"/><circle class="ink-pen-hole" cy="19" r="1.900"/>' +
  '<path class="ink-pen-ring" d="M-6.500 30.500h13V35h-13Z"/>' +
  '<path class="ink-pen-body" d="M-6.500 35h13V66a6.500 5 0 0 1-13 0Z"/>' +
  '<path class="ink-pen-shine" d="M-3.200 38.500V64"/></svg>'

const DROPS = 10
/** A drop falls after the hand has moved this far, px. */
const DROP_EVERY = 26

export function startInkCursor(): () => void {
  const fine = window.matchMedia('(hover: hover) and (pointer: fine)')
  if (!fine.matches) return () => {}
  const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  const root = document.documentElement

  const pen = document.createElement('div')
  pen.className = 'ink-pen'
  pen.setAttribute('aria-hidden', 'true')
  pen.innerHTML = PEN
  const hand = pen.firstElementChild as SVGElement
  const drops = Array.from({ length: calm ? 0 : DROPS }, () => {
    const drop = document.createElement('i')
    drop.className = 'ink-drop'
    drop.setAttribute('aria-hidden', 'true')
    return drop
  })
  for (const node of [...drops, pen]) document.body.appendChild(node)

  let on = false
  let x = 0
  let y = 0
  let lean = 0
  let speed = 0
  let sinceDrop = 0
  let next = 0
  let frame = 0

  const paint = () => {
    frame = 0
    lean += (speed - lean) * 0.18
    speed *= 0.82
    hand.style.transform = `rotate(${(-34 + lean).toFixed(2)}deg)`
    if (on && Math.abs(lean) + Math.abs(speed) > 0.05) frame = requestAnimationFrame(paint)
  }
  const show = (shown: boolean) => {
    if (shown === on) return
    on = shown
    if (shown) root.dataset.inkPen = ''
    else delete root.dataset.inkPen
  }
  const drip = (size: number) => {
    const drop = drops[next]
    if (!drop) return
    next = (next + 1) % drops.length
    drop.style.translate = `${x.toFixed(1)}px ${y.toFixed(1)}px`
    drop.getAnimations().forEach((animation) => animation.cancel())
    drop.animate(
      [
        { opacity: 0.75, transform: `translate(-50%, -50%) scale(${size * 0.55})` },
        { opacity: 0, transform: `translate(-50%, -50%) scale(${size})` },
      ],
      { duration: 900, easing: 'cubic-bezier(0.23, 1, 0.32, 1)' },
    )
  }

  const onMove = (event: PointerEvent) => {
    if (event.pointerType !== 'mouse') return show(false)
    const target = event.target as Element | null
    const word = target?.closest?.('.ink-word')
    // A heading that is a link keeps the hand.
    const over = Boolean(word && !word.closest('a, button'))
    if (over) {
      const dx = on ? event.clientX - x : 0
      const dy = on ? event.clientY - y : 0
      x = event.clientX
      y = event.clientY
      pen.style.transform = `translate3d(${x}px, ${y}px, 0)`
      if (!calm) {
        speed = Math.max(-26, Math.min(26, dx * 1.1))
        if (!frame) frame = requestAnimationFrame(paint)
        sinceDrop += Math.hypot(dx, dy)
        if (sinceDrop > DROP_EVERY) {
          sinceDrop = 0
          drip(0.7 + (next % 3) * 0.25)
        }
      }
    }
    show(over)
  }
  const onDown = () => {
    if (on) drip(2.6)
  }
  const onGone = () => show(false)
  // The page can move away under a pointer that stands still.
  const onScroll = () => {
    if (on && !document.elementFromPoint(x, y)?.closest('.ink-word')) show(false)
  }
  document.addEventListener('pointermove', onMove, { passive: true })
  document.addEventListener('pointerdown', onDown, { passive: true })
  root.addEventListener('pointerleave', onGone)
  window.addEventListener('blur', onGone)
  window.addEventListener('scroll', onScroll, { passive: true })

  return () => {
    cancelAnimationFrame(frame)
    show(false)
    document.removeEventListener('pointermove', onMove)
    document.removeEventListener('pointerdown', onDown)
    root.removeEventListener('pointerleave', onGone)
    window.removeEventListener('blur', onGone)
    window.removeEventListener('scroll', onScroll)
    pen.remove()
    for (const drop of drops) drop.remove()
  }
}
