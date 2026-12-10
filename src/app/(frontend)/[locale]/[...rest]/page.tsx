import { notFound } from 'next/navigation'

// Matches every path below /en and /ar that no other route handles, so the
// localized [locale]/not-found.tsx renders with an HTTP 404 (FR-008).
export default function NotFoundCatchAllPage() {
  notFound()
}
