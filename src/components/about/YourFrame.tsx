'use client'

import { useEffect, useRef, useState, type ReactNode } from 'react'

interface YourFrameProps {
  /** Shown to a mouse or a pen only. */
  hint: string
  clear: string
  children: ReactNode
}

/**
 * The last frame on the wall is empty: it waits for the visitor's own site, and
 * they can draw in it with a mouse or a pen. The drawing stays in their
 * browser and is gone when they leave. Fingers scroll the page instead.
 */
export default function YourFrame({ hint, clear, children }: YourFrameProps) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const [drawn, setDrawn] = useState(false)

  useEffect(() => {
    const sheet = canvas.current
    const ink = sheet?.getContext('2d')
    if (!sheet || !ink) return
    let pen: { x: number; y: number; wide: number; at: number } | undefined

    const point = (event: PointerEvent) => {
      const box = sheet.getBoundingClientRect()
      return { x: event.clientX - box.left, y: event.clientY - box.top, at: event.timeStamp }
    }
    const down = (event: PointerEvent) => {
      if (event.pointerType === 'touch' || event.button !== 0) return
      const scale = Math.min(2, window.devicePixelRatio || 1)
      const { clientWidth, clientHeight } = sheet
      if (sheet.width !== Math.round(clientWidth * scale) || sheet.height !== Math.round(clientHeight * scale)) {
        sheet.width = Math.round(clientWidth * scale)
        sheet.height = Math.round(clientHeight * scale)
      }
      ink.setTransform(scale, 0, 0, scale, 0, 0)
      ink.lineCap = 'round'
      ink.strokeStyle = ink.fillStyle = '#24409a'
      sheet.setPointerCapture(event.pointerId)
      pen = { ...point(event), wide: 4 }
      ink.beginPath()
      ink.arc(pen.x, pen.y, 2.2, 0, Math.PI * 2)
      ink.fill()
      setDrawn(true)
    }
    const move = (event: PointerEvent) => {
      if (!pen) return
      for (const part of event.getCoalescedEvents?.() ?? [event]) {
        const next = point(part)
        const length = Math.hypot(next.x - pen.x, next.y - pen.y)
        if (length < 0.6) continue
        // A quick line is thin, a slow one is wet.
        const speed = length / Math.max(1, next.at - pen.at)
        const wide: number = pen.wide + (Math.max(1.6, 5.4 - speed * 2.6) - pen.wide) * 0.3
        ink.beginPath()
        ink.moveTo(pen.x, pen.y)
        ink.lineTo(next.x, next.y)
        ink.lineWidth = wide
        ink.stroke()
        pen = { ...next, wide }
      }
    }
    const up = () => {
      pen = undefined
    }
    sheet.addEventListener('pointerdown', down)
    sheet.addEventListener('pointermove', move)
    sheet.addEventListener('pointerup', up)
    sheet.addEventListener('pointercancel', up)
    return () => {
      sheet.removeEventListener('pointerdown', down)
      sheet.removeEventListener('pointermove', move)
      sheet.removeEventListener('pointerup', up)
      sheet.removeEventListener('pointercancel', up)
    }
  }, [])

  const wipe = () => {
    const sheet = canvas.current
    sheet?.getContext('2d')?.clearRect(0, 0, sheet.width, sheet.height)
    setDrawn(false)
  }

  return (
    <div className="framed your-frame" data-last="" data-drawn={drawn ? '' : undefined}>
      <canvas ref={canvas} aria-hidden="true" className="your-sheet" />
      <div className="your-words">{children}</div>
      <p className="your-hint">
        <span aria-hidden="true">{hint}</span>
        {drawn ? (
          <button type="button" onClick={wipe}>
            {clear}
          </button>
        ) : null}
      </p>
    </div>
  )
}
