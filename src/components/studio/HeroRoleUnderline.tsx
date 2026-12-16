'use client'

import { useEffect, useRef, useState } from 'react'
import { annotate } from 'rough-notation'

import { motionEnvironment, resolveMotionGate, type MotionGate } from '@/lib/motion-gating'

interface HeroRoleUnderlineProps {
  text: string
  className?: string
}

/**
 * Progressive hand-drawn ink underline beneath Adham's role line in the Hero
 * using `rough-notation`. Waits for webfont settlement (`document.fonts.ready`)
 * and viewport resizes so Arabic & Latin glyphs never misalign on RTL mobile.
 */
export default function HeroRoleUnderline({ text, className }: HeroRoleUnderlineProps) {
  const ref = useRef<HTMLSpanElement>(null)
  const [gate, setGate] = useState<MotionGate>('static')

  useEffect(() => {
    const env = motionEnvironment()
    queueMicrotask(() => setGate(resolveMotionGate(env.read())))
    return env.subscribe(setGate)
  }, [])

  useEffect(() => {
    const el = ref.current
    if (!el || gate === 'static') return

    let disposed = false
    let annotation: ReturnType<typeof annotate> | null = null
    let timer = 0

    const draw = (instant: boolean) => {
      if (disposed || !el) return
      annotation?.remove()
      annotation = annotate(el, {
        type: 'underline',
        color: '#ec6c54',
        strokeWidth: 2.5,
        padding: 3,
        iterations: 2,
        animate: !instant && gate === 'full',
        animationDuration: 600,
      })
      annotation.show()
    }

    const ready = document.fonts?.ready ?? Promise.resolve()
    void ready.then(() => {
      if (disposed) return
      timer = window.setTimeout(() => draw(false), 120)
    })

    let lastWidth = window.innerWidth
    const ro = new ResizeObserver(() => {
      if (Math.abs(window.innerWidth - lastWidth) > 4) {
        lastWidth = window.innerWidth
        draw(true)
      }
    })
    ro.observe(el)

    return () => {
      disposed = true
      window.clearTimeout(timer)
      ro.disconnect()
      annotation?.remove()
    }
  }, [gate, text])

  return (
    <span ref={ref} className={className}>
      {text}
    </span>
  )
}
