import type { CSSProperties } from 'react'

import { bookVolumes, volumeStyle } from '@/lib/bookcase'
import type { PublicBook } from '@/lib/content/content-mappers'

/** His real books in one row on a long shelf. The bookcase on Home is where they open. */
export default function BookRow({ books }: { books: readonly PublicBook[] }) {
  return (
    <ul className="book-row">
      {bookVolumes(books).map((volume) => (
        <li key={volume.id}>
          <span
            className="volume"
            data-kind="book"
            data-favorite={volume.favorite ? '' : undefined}
            style={volumeStyle(volume) as CSSProperties}
          >
            <span className="volume-title">{volume.title}</span>
            <span className="sr-only">, {volume.author}</span>
          </span>
        </li>
      ))}
    </ul>
  )
}
