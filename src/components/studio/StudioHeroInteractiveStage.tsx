'use client'

import { useEffect, useRef, type ReactNode } from 'react'

import { motionEnvironment, resolveMotionGate } from '@/lib/motion-gating'

interface StudioHeroInteractiveStageProps {
  children: ReactNode
  className?: string
}

/**
 * Fine-pointer cursor gaze parallax inspired by Brusha: gently shifts the
 * inner studio artwork by up to ±5px horizontally and ±3.5px vertically on
 * hover-capable desktop pointers while strictly obeying MotionGate (reduced
 * motion, save-data, hidden tab, and the header ambient-effects pause switch).
 */
export default function StudioHeroInteractiveStage({ children, className }: StudioHeroInteractiveStageProps) {
  const outerRef = useRef<HTMLDivElement>(null)
  const innerRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const outer = outerRef.current
    const inner = innerRef.current
    if (!outer || !inner) return

    const hero = outer.closest('section')
    if (!hero || typeof window === 'undefined' || typeof window.matchMedia !== 'function') return
    if (!window.matchMedia('(hover: hover) and (pointer: fine)').matches) return

    const env = motionEnvironment()
    let gate = resolveMotionGate(env.read())
    let targetX = 0
    let targetY = 0
    let currentX = 0
    let currentY = 0
    let raf = 0

    let rect = hero.getBoundingClientRect()
    let rectStale = false

    const markStale = () => {
      rectStale = true
    }

    const step = () => {
      raf = 0
      if (gate === 'static') {
        currentX = 0
        currentY = 0
        inner.style.transform = ''
        return
      }
      currentX += (targetX - currentX) * 0.12
      currentY += (targetY - currentY) * 0.12
      if (Math.abs(targetX - currentX) < 0.04 && Math.abs(targetY - currentY) < 0.04) {
        currentX = targetX
        currentY = targetY
        inner.style.transform =
          currentX === 0 && currentY === 0
            ? ''
            : `translate3d(${currentX.toFixed(2)}px, ${currentY.toFixed(2)}px, 0)`
        return
      }
      inner.style.transform = `translate3d(${currentX.toFixed(2)}px, ${currentY.toFixed(2)}px, 0)`
      raf = requestAnimationFrame(step)
    }

    const schedule = () => {
      if (raf === 0 && gate === 'full') raf = requestAnimationFrame(step)
    }

    const onPointerMove = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse' || gate === 'static') return
      if (rectStale) {
        rect = hero.getBoundingClientRect()
        rectStale = false
      }
      if (rect.width <= 0 || rect.height <= 0) return
      const nx = Math.min(1, Math.max(-1, ((e.clientX - rect.left) / rect.width) * 2 - 1))
      const ny = Math.min(1, Math.max(-1, ((e.clientY - rect.top) / rect.height) * 2 - 1))
      targetX = nx * 5
      targetY = ny * 3.5
      schedule()
    }

    const onPointerLeave = () => {
      targetX = 0
      targetY = 0
      schedule()
    }

    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(markStale) : null
    ro?.observe(hero)
    window.addEventListener('scroll', markStale, { passive: true })
    window.addEventListener('resize', markStale)
    hero.addEventListener('pointermove', onPointerMove)
    hero.addEventListener('pointerleave', onPointerLeave)

    const unsubscribe = env.subscribe((next) => {
      gate = next
      if (gate === 'static') {
        targetX = 0
        targetY = 0
        currentX = 0
        currentY = 0
        if (raf !== 0) {
          cancelAnimationFrame(raf)
          raf = 0
        }
        inner.style.transform = ''
      }
    })

    return () => {
      unsubscribe()
      if (raf !== 0) cancelAnimationFrame(raf)
      ro?.disconnect()
      window.removeEventListener('scroll', markStale)
      window.removeEventListener('resize', markStale)
      hero.removeEventListener('pointermove', onPointerMove)
      hero.removeEventListener('pointerleave', onPointerLeave)
      inner.style.transform = ''
    }
  }, [])

  return (
    <div ref={outerRef} className={className}>
      <div ref={innerRef} className="w-full will-change-transform">
        {children}
      </div>
    </div>
  )
}
