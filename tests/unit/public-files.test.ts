import { readdirSync, statSync } from 'node:fs'
import path from 'node:path'

import { describe, expect, it } from 'vitest'

// 2026-12-26: the rug's picture had been saved as an empty file, so the rug
// was simply missing from the room and nothing complained.
describe('public files', () => {
  it('has no empty picture, sound or icon', () => {
    const root = path.resolve(process.cwd(), 'public')
    const empty = readdirSync(root, { recursive: true, encoding: 'utf8' }).filter((name) => {
      const file = statSync(path.join(root, name))
      return file.isFile() && file.size === 0
    })
    expect(empty).toEqual([])
  })
})
