import BidiText from '@/components/portfolio/BidiText'
import { Link } from '@/i18n/navigation'
import type { HomeExperienceEntry } from '@/lib/content/content-mappers'

import InkWords from './InkWords'

interface ExperienceFramesProps {
  entries: HomeExperienceEntry[]
  heading: string
  fullStoryLabel: string
  story: { heading: string; ctaLabel: string }
}

/** A short bracket stays on one line: "(NestJS وPostgreSQL)" broken in two reads backwards in Arabic. */
const keepBrackets = (line: string) => line.replace(/\([^()]{1,28}\)/g, (bracket) => bracket.replace(/ /g, '\u00a0'))

/**
 * The frames on the studio wall (specs/012-room-objects US3): where he has
 * worked, one frame per role from the dashboard's timeline, and beside them
 * two pictures of the illustrated story. Server-rendered; any number of
 * roles hangs in the grid.
 */
export default function ExperienceFrames({ entries, heading, fullStoryLabel, story }: ExperienceFramesProps) {
  return (
    <section
      id="experience"
      aria-labelledby="experience-heading"
      data-station="frames"
      data-room-object="frames"
      className="station-section room-object wrap-anywhere"
    >
      <h2 id="experience-heading" className="station-heading">
        <InkWords text={heading} />
      </h2>
      <div data-room-anchor="" className="gallery">
        <ol className="gallery-roles">
          {entries.map((entry) => (
            <li key={entry.id} className="framed">
              <div className="framed-mat">
                <h3>
                  {entry.title}
                  <span className="sr-only">, </span>
                  <span className="framed-where">
                    <bdi>{entry.organization}</bdi>
                  </span>
                </h3>
                <p className="framed-time">
                  <BidiText text={entry.timeframe} />
                </p>
                {entry.line ? <p>{keepBrackets(entry.line)}</p> : null}
                <Link href="/resume">{fullStoryLabel}</Link>
              </div>
            </li>
          ))}
        </ol>
        <Link href="/about#studio-story" className="gallery-story">
          {['desk', 'night'].map((panel) => (
            <span key={panel} aria-hidden="true" dir="ltr" className="framed">
              {/* eslint-disable-next-line @next/next/no-img-element -- static art, sized by CSS */}
              <img src={`/studio/comic/panel-${panel}.webp`} alt="" width={640} height={426} loading="lazy" decoding="async" />
            </span>
          ))}
          <span className="gallery-label">
            <strong>{story.heading}</strong>
            <span>{story.ctaLabel}</span>
          </span>
        </Link>
      </div>
    </section>
  )
}
