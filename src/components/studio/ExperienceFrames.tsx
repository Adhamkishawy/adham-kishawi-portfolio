import { Fragment, type CSSProperties } from 'react'

import BidiText from '@/components/portfolio/BidiText'
import { Link } from '@/i18n/navigation'
import type { HomeExperienceEntry } from '@/lib/content/content-mappers'

import InkWords from './InkWords'

interface ExperienceFramesProps {
  entries: HomeExperienceEntry[]
  heading: string
  fullStoryLabel: string
  /** Says that the paintings are his work in the newest role, not roles of their own. */
  worksLabel: string
  story: { ctaLabel: string }
}

/** A short bracket stays on one line: "(NestJS وPostgreSQL)" broken in two reads backwards in Arabic. */
const keepBrackets = (line: string) => line.replace(/\([^()]{1,28}\)/g, (bracket) => bracket.replace(/ /g, '\u00a0'))

/** "What it is: how he does it": the part before the first break leads the card. */
function WorkLine({ line }: { line: string }) {
  const text = keepBrackets(line)
  const at = text.search(/[:،,]/) + 1
  if (at === 0 || at > text.length - 12) return text
  return (
    <>
      <strong>{text.slice(0, at)}</strong>
      {text.slice(at)}
    </>
  )
}

/** Three paintings of his desk for the three things he does there (scripts/prepare-near.py). */
const PAINTINGS = ['control', 'video', 'method']

/**
 * The frames on the studio wall (specs/012-room-objects US3), hung like a
 * small exhibition: a sheet of paper says who and where, and what he does
 * there stands beside it on one long ledge, a painting with its card for each
 * line of the newest role in the dashboard's timeline. Earlier roles are sheets under the
 * first. Server-rendered.
 */
export default function ExperienceFrames({ entries, heading, fullStoryLabel, worksLabel, story }: ExperienceFramesProps) {
  const works = entries[0]?.works.slice(0, PAINTINGS.length) ?? []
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
      <div data-room-anchor="" className="exhibition" data-works={works.length || undefined}>
        <div className="exhibition-who">
          <ol>
            {entries.map((entry, index) => (
              <li key={entry.id} className="exhibition-role">
                <h3>
                  {/* A word with a hyphen (Full-stack) stays on one line. */}
                  {entry.title.split(' ').map((word, i) => (
                    <Fragment key={i}>
                      {i > 0 ? ' ' : null}
                      <span className="whitespace-nowrap">{word}</span>
                    </Fragment>
                  ))}
                  <span className="sr-only">, </span>
                  <span className="exhibition-where">
                    <bdi>{entry.organization}</bdi>
                  </span>
                </h3>
                <p className="exhibition-time">
                  <BidiText text={entry.timeframe} />
                </p>
                {index > 0 && entry.works[0] ? <p>{keepBrackets(entry.works[0])}</p> : null}
              </li>
            ))}
          </ol>
          <p className="exhibition-more">
            <Link href="/resume">{fullStoryLabel}</Link>
            <Link href="/about#studio-story">{story.ctaLabel}</Link>
          </p>
        </div>
        {works.length > 0 ? (
          <div className="exhibition-there">
            <h3 id="experience-works">{worksLabel}</h3>
            <ul className="exhibition-works" aria-labelledby="experience-works" style={{ '--works': works.length } as CSSProperties}>
              {works.map((line, index) => (
                <li key={line}>
                  <span aria-hidden="true" dir="ltr" className="framed">
                    {/* eslint-disable-next-line @next/next/no-img-element -- static art, sized by CSS */}
                    <img src={`/studio/near/work-${PAINTINGS[index]}.webp`} alt="" width={800} height={600} loading="lazy" decoding="async" />
                  </span>
                  <p className="exhibition-card">
                    <WorkLine line={line} />
                  </p>
                </li>
              ))}
            </ul>
          </div>
        ) : null}
      </div>
    </section>
  )
}
