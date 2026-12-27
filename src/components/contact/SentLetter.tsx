import { useEffect, useLayoutEffect, useRef } from 'react'

import { askCompanion } from '@/lib/companion-acts'

/** The visitor's own opening words on the sheet: enough to know it as theirs. */
const LINES = 96

/**
 * What happens to a message once it is sent (specs/012-room-objects US4): the
 * sheet with the visitor's own words folds, slides into an envelope and drops
 * into the painted mailbox by the studio door. Decorative (`aria-hidden`): the
 * status text beside it carries the news at once. CSS only; reduced motion
 * shows the letter already in the box (globals.css `.sent`). The form it
 * replaces is taller, so the scene is brought to the middle of the window.
 */
export default function SentLetter({ message, dir }: { message: string; dir: 'ltr' | 'rtl' }) {
  const scene = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    scene.current?.scrollIntoView?.({ block: 'center', behavior: 'instant' })
  }, [])
  // The small Adham says thank you once the letter is in the box.
  useEffect(() => {
    const timer = setTimeout(() => askCompanion('thanks'), 2600)
    return () => clearTimeout(timer)
  }, [])

  const words = message.trim().replace(/\s+/g, ' ')
  return (
    <div ref={scene} aria-hidden="true" dir="ltr" className="sent">
      {/* eslint-disable-next-line @next/next/no-img-element -- painted cut-out, sized by CSS */}
      <img src="/studio/scene/mailbox.webp" alt="" width={456} height={528} className="sent-box" />
      <div className="sent-flight">
        <div className="sent-envelope">
          <span className="sent-back" />
          <div className="sent-sheet" dir={dir}>
            <p>{words.length > LINES ? `${words.slice(0, LINES).trimEnd()}…` : words}</p>
          </div>
          <span className="sent-front" />
          <span className="sent-flap" />
          <span className="sent-seal" />
        </div>
      </div>
      {/* The lid and the body again, in front of the falling envelope. */}
      {/* eslint-disable-next-line @next/next/no-img-element -- same picture, clipped */}
      <img src="/studio/scene/mailbox.webp" alt="" width={456} height={528} className="sent-box sent-lid" />
    </div>
  )
}
