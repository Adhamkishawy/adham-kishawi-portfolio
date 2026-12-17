import { ArrowRight, BookOpen } from 'lucide-react'

import { Link } from '@/i18n/navigation'

import SplitWords from './SplitWords'

interface StoryTeaserBandProps {
  /** Studio-day station this band opens (`data-station`), if any. */
  station?: string
  kicker: string
  heading: string
  body: string
  ctaLabel: string
}

/**
 * Editorial Home teaser connecting visitors to Adham's interactive
 * `InkwellScrollComic` story on `/about#studio-story` with three fanned
 * hand-inked comic panels directly on the open studio wall.
 */
export default function StoryTeaserBand({
  station,
  kicker,
  heading,
  body,
  ctaLabel,
}: StoryTeaserBandProps) {
  return (
    <section
      id="studio-story-teaser"
      aria-labelledby="story-teaser-heading"
      data-reveal
      data-station={station}
      className="mx-auto w-full max-w-[60rem]"
    >
      <div className="grid items-center gap-8 lg:grid-cols-[1.05fr_0.95fr] lg:gap-12">
        {/* Start side: editorial story hook + direct link to /about#studio-story */}
        <div className="flex flex-col items-start text-start wrap-anywhere">
          <span
            data-reveal-lead
            className="inline-flex items-center gap-1.5 rounded-full border border-ink-line/25 bg-surface/85 px-3 py-1 text-xs font-medium text-accent"
          >
            <BookOpen aria-hidden="true" className="size-3.5" />
            <span>{kicker}</span>
          </span>

          <h2
            id="story-teaser-heading"
            className="mt-3 font-[family-name:var(--font-display)] text-2xl font-semibold tracking-[-0.015em] text-ink sm:text-3xl"
          >
            <SplitWords text={heading} />
          </h2>

          <p
            data-reveal-lead
            className="mt-3 max-w-[46ch] text-pretty text-sm leading-relaxed text-muted sm:text-base"
          >
            {body}
          </p>

          <Link
            href="/about#studio-story"
            data-reveal-lead
            className="mt-5 inline-flex min-h-11 items-center gap-2 rounded-full border-[1.5px] border-ink-line/35 bg-surface px-5 text-sm font-medium text-ink shadow-[2px_3px_0_color-mix(in_srgb,var(--ink-line)_16%,transparent)] transition-all duration-150 hover:-translate-y-0.5 hover:border-accent hover:text-accent"
          >
            <span>{ctaLabel}</span>
            <ArrowRight aria-hidden="true" className="size-4 rtl:rotate-180" />
          </Link>
        </div>

        {/* End side (`dir="ltr"`): 3 fanned inkwell comic panels */}
        <div
          dir="ltr"
          aria-hidden="true"
          data-reveal-item
          className="group relative mx-auto flex h-56 w-full max-w-[24rem] items-center justify-center sm:h-64"
        >
          {/* Back left: workspace desk */}
          <div className="absolute start-3 top-4 w-[52%] -rotate-6 overflow-hidden rounded-xl border-[2px] border-ink-line bg-surface shadow-[4px_6px_0_rgba(24,32,48,0.16)] transition-transform duration-300 group-hover:-translate-x-2 group-hover:-rotate-9 motion-reduce:transition-none">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/studio/comic/panel-desk.jpg"
              alt=""
              width={640}
              height={426}
              loading="lazy"
              decoding="async"
              className="aspect-[3/2] w-full object-cover"
            />
          </div>

          {/* Back right: late-night code glow */}
          <div className="absolute end-3 top-5 w-[52%] rotate-6 overflow-hidden rounded-xl border-[2px] border-ink-line bg-surface shadow-[4px_6px_0_rgba(24,32,48,0.16)] transition-transform duration-300 group-hover:translate-x-2 group-hover:rotate-9 motion-reduce:transition-none">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/studio/comic/panel-night.jpg"
              alt=""
              width={640}
              height={426}
              loading="lazy"
              decoding="async"
              className="aspect-[3/2] w-full object-cover"
            />
          </div>

          {/* Center hero comic frame */}
          <div className="relative z-10 w-[56%] overflow-hidden rounded-2xl border-[2.5px] border-ink-line bg-surface shadow-[0_14px_30px_-10px_rgba(15,20,31,0.34)] transition-transform duration-300 group-hover:-translate-y-1.5 group-hover:scale-[1.03] motion-reduce:transition-none">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/studio/comic/panel-portrait.jpg"
              alt=""
              width={512}
              height={640}
              loading="lazy"
              decoding="async"
              className="aspect-[4/5] w-full object-cover"
            />
          </div>
        </div>
      </div>
    </section>
  )
}
