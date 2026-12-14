import { getTranslations } from 'next-intl/server'

import StudioPropFrame from '@/components/studio/StudioPropFrame'
import { Link } from '@/i18n/navigation'
import type { Locale } from '@/i18n/routing'
import type { PublicTestimonial } from '@/lib/content/content-mappers'

import BidiText from './BidiText'

type TestimonialStripProps = {
  testimonials: PublicTestimonial[]
  locale: Locale
}

/**
 * T062 (US4, FR-021): the Home testimonials strip ("postcards" in the Studio
 * concept). A pure Server Component rendering REAL client quotes only — the
 * cached reader already enforces the `>= 2` published gate, and this component
 * re-checks it as a belt-and-suspenders guard: fewer than 2 quotes render
 * `null`, so Home never ships a one-quote section (which would read as
 * cherry-picking) or an empty band. Optional fields (company, result
 * highlight, related project) omit themselves cleanly when blank.
 *
 * T023 (US2): framed with the pinned-postcards prop — because the whole
 * component returns `null` under the gate, the prop (and its perch) can never
 * render as an orphan shell.
 */
export default async function TestimonialStrip({ testimonials, locale }: TestimonialStripProps) {
  if (testimonials.length < 2) return null

  const t = await getTranslations({ locale, namespace: 'home' })

  return (
    <StudioPropFrame
      as="section"
      slot="prop-testimonials-cards"
      id="testimonials"
      aria-labelledby="testimonials-heading"
      data-reveal
      className="mx-auto w-full max-w-[60rem]"
    >
      <h2
        id="testimonials-heading"
        className="font-[family-name:var(--font-display)] text-2xl font-medium"
      >
        {t('testimonialsHeading')}
      </h2>
      <ul className="mt-6 grid list-none gap-5 p-0 sm:grid-cols-2">
        {testimonials.map((testimonial) => (
          <li key={testimonial.id}>
            <figure className="flex h-full flex-col gap-3 rounded-lg border border-muted/30 bg-surface p-5 wrap-anywhere">
              <blockquote className="leading-relaxed">
                <p>{testimonial.quote}</p>
              </blockquote>
              <figcaption className="mt-auto text-sm">
                <span className="font-medium text-ink">{testimonial.authorName}</span>
                <span className="text-muted"> — {testimonial.authorRole}</span>
                {testimonial.companyOrContext ? (
                  <span className="text-muted"> · {testimonial.companyOrContext}</span>
                ) : null}
              </figcaption>
              {testimonial.resultHighlight ? (
                <p className="text-sm font-medium text-accent">
                  <BidiText text={testimonial.resultHighlight} />
                </p>
              ) : null}
              {testimonial.relatedProject ? (
                <p className="text-sm">
                  <span className="text-muted">{t('testimonialProjectLabel')} </span>
                  <Link
                    href={`/work/${testimonial.relatedProject.slug}`}
                    className="inline-flex min-h-11 items-center font-medium underline-offset-4 hover:underline"
                  >
                    {testimonial.relatedProject.title}
                  </Link>
                </p>
              ) : null}
            </figure>
          </li>
        ))}
      </ul>
    </StudioPropFrame>
  )
}
