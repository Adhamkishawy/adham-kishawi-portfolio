import InkFilters, { InkFiltersLater } from './InkFilters'
import InkPointer from './InkPointer'
import InkWords from './InkWords'

interface PageTitleProps {
  title: string
  className?: string
}

/** The one `<h1>` of an inner page, written in ink, with the ink of every heading below it. */
export default function PageTitle({ title, className = 'page-intro-title' }: PageTitleProps) {
  return (
    <>
      <InkFilters />
      <h1 className={className}>
        <InkWords opening text={title} />
      </h1>
      <InkFiltersLater />
      <InkPointer />
    </>
  )
}
