type BidiTextProps = {
  /** Latin technical text: metrics like `4.1s → 1.3s`, versions, stack names. */
  text: string
  className?: string
}

/**
 * T033 (US1, FR-023): mixed-direction text inside Arabic RTL prose. `<bdi>`
 * isolates the run and `dir="ltr"` keeps its internal reading order, so
 * punctuation and arrows never scramble. Harmless (and correct) in English.
 */
export default function BidiText({ text, className = '' }: BidiTextProps) {
  return (
    <bdi dir="ltr" className={`wrap-anywhere ${className}`}>
      {text}
    </bdi>
  )
}
