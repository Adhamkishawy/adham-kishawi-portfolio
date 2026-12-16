import { getTranslations } from 'next-intl/server'
import { Quote } from 'lucide-react'

import { Link } from '@/i18n/navigation'
import type { Locale } from '@/i18n/routing'
import type { PublicTestimonial } from '@/lib/content/content-mappers'

import BidiText from './BidiText'

type TestimonialStripProps = {
  testimonials: PublicTestimonial[]
  locale: Locale
}

/**
 * T062 (US4, FR-021): open-wall Testimonials band — renders REAL client quotes
 * only when `>= 2` published testimonials exist, cleanly styled without outer
 * container clutter.
 */
export default async function TestimonialStrip({ testimonials, locale }: TestimonialStripProps) {
  if (testimonials.length < 2) return null

  const t = await getTranslations({ locale, namespace: 'home' })

  return (
    <section
      id="testimonials"
      aria-labelledby="testimonials-heading"
      data-reveal
      className="mx-auto w-full max-w-[60rem]"
    >
      <h2
        id="testimonials-heading"
        className="font-[family-name:var(--font-display)] text-2xl font-semibold tracking-[-0.015em] text-ink sm:text-3xl"
      >
        {t('testimonialsHeading')}
      </h2>
      <ul className="mt-6 grid list-none gap-5 p-0 sm:grid-cols-2">
        {testimonials.map((testimonial) => (
          <li key={testimonial.id}>
            <figure className="studio-card flex h-full flex-col gap-3.5 p-6 wrap-anywhere">
              <Quote aria-hidden="true" className="size-5 shrink-0 text-accent/70" />
              <blockquote className="text-[0.95rem] leading-relaxed text-ink/92">
                <p>{testimonial.quote}</p>
              </blockquote>
              <figcaption className="mt-auto border-t border-ink/10 pt-3 text-sm">
                <span className="font-semibold text-ink">{testimonial.authorName}</span>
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
                    className="inline-flex min-h-10 items-center font-medium underline-offset-4 hover:underline"
                  >
                    {testimonial.relatedProject.title}
                  </Link>
                </p>
              ) : null}
            </figure>
          </li>
        ))}
      </ul>
    </section>
  )
}
