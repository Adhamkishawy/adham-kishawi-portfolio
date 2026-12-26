import type { ReactNode } from 'react'

import PageTitle from '@/components/studio/PageTitle'

interface AboutWallProps {
  title: string
  photo?: { src: string; alt: string }
  /** The museum label beside the picture. */
  label?: ReactNode
  children?: ReactNode
}

/**
 * The opening of About (specs/012-room-objects T022): Adham stands in his own
 * studio, looking at his photo on the wall, with the shadow of that pose. The
 * story is written on the wall beside him.
 *
 * The room is physical and never mirrored: he always looks to the right, at
 * the picture. Only the copy changes sides in Arabic. `data-figure` keeps the
 * small companion away while the big one is in view.
 */
export default function AboutWall({ title, photo, label, children }: AboutWallProps) {
  return (
    <div className="about-wall" data-part="" data-look="frames">
      <div aria-hidden="true" className="about-room">
        <span className="about-room-wall" />
        <span className="about-room-floor" />
      </div>
      <div className="about-copy">
        <PageTitle title={title} className="about-title" />
        {children}
      </div>
      <div dir="ltr" className="about-scene">
        <span aria-hidden="true" className="about-cast about-cast-wall">
          {/* eslint-disable-next-line @next/next/no-img-element -- decorative shadow */}
          <img src="/studio/scene/figure-frames-shadow.webp" alt="" />
        </span>
        <span aria-hidden="true" className="about-cast about-cast-floor">
          {/* eslint-disable-next-line @next/next/no-img-element -- decorative shadow */}
          <img src="/studio/scene/figure-frames-shadow.webp" alt="" />
        </span>
        {/* FR-025: the real photo, never mirrored in RTL. */}
        {photo ? (
          <div dir="ltr" className="framed about-portrait">
            {/* eslint-disable-next-line @next/next/no-img-element -- CMS media URL, sized by CSS */}
            <img src={photo.src} alt={photo.alt} fetchPriority="high" />
          </div>
        ) : null}
        {label ? <div className="about-label">{label}</div> : null}
        <span aria-hidden="true" data-figure="" className="about-figure">
          {/* eslint-disable-next-line @next/next/no-img-element -- painted figure, sized by CSS */}
          <img src="/studio/poses/frames.webp" alt="" width={452} height={1174} draggable={false} />
        </span>
      </div>
    </div>
  )
}
