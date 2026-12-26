import type { CSSProperties } from 'react'

import { bookVolumes, volumeLook } from '@/lib/bookcase'
import type { PublicBook } from '@/lib/content/content-mappers'

/** His real books in one row on a long shelf. The bookcase on Home is where they open. */
export default function BookRow({ books }: { books: readonly PublicBook[] }) {
  return (
    <ul className="book-row">
      {bookVolumes(books).map((volume) => {
        const look = volumeLook(volume)
        return (
          <li key={volume.id}>
            <span
              className="volume"
              data-kind="book"
              data-favorite={volume.favorite ? '' : undefined}
              style={
                {
                  '--vol-h': `${look.height.toFixed(2)}rem`,
                  '--vol-w': `${look.width.toFixed(2)}rem`,
                  '--vol-title': `${look.titleSize}rem`,
                  '--cloth': look.cloth,
                  '--spine-ink': look.ink,
                } as CSSProperties
              }
            >
              <span className="volume-title">{volume.title}</span>
              <span className="sr-only">, {volume.author}</span>
            </span>
          </li>
        )
      })}
    </ul>
  )
}
