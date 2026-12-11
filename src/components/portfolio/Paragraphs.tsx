import { splitParagraphs } from '@/lib/content/shared'

type ParagraphsProps = {
  /** Stored dashboard prose: blank lines separate paragraphs (research.md §3). */
  text: string
  /** Extra classes for the wrapper div. */
  className?: string
}

/**
 * T033 (US1): dashboard prose renders as clean semantic `<p>` elements split
 * on blank lines — the only layout decision an author makes. Empty text
 * renders nothing (FR-021 clean omission), and `wrap-anywhere` keeps very
 * long words/URLs from clipping at 320 px.
 */
export default function Paragraphs({ text, className = '' }: ParagraphsProps) {
  const paragraphs = splitParagraphs(text)
  if (paragraphs.length === 0) return null

  return (
    <div className={`flex flex-col gap-4 wrap-anywhere ${className}`}>
      {paragraphs.map((paragraph, index) => (
        <p key={index} className="leading-relaxed">
          {paragraph}
        </p>
      ))}
    </div>
  )
}
