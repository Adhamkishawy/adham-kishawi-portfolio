/**
 * Runs every migration in order on an empty in-memory SQLite, then takes the
 * last one back and applies it again: proof that a hand-written migration
 * parses and can be undone, without touching any database.
 *
 *   npx tsx scripts/check-migrations.ts
 */
import { DatabaseSync } from 'node:sqlite'

import { migrations } from '../src/migrations'

/** The migrations hold plain SQL text: put its pieces together again. */
const textOf = (query: { queryChunks: Array<{ value?: string[] }> }) =>
  query.queryChunks.map((chunk) => (Array.isArray(chunk?.value) ? chunk.value.join('') : `'${String(chunk).replaceAll("'", "''")}'`)).join('')

const database = new DatabaseSync(':memory:')
const db = {
  run: async (query: Parameters<typeof textOf>[0]) => database.exec(textOf(query)),
}
const args = { db, payload: {}, req: {} } as never

async function main() {
  for (const { name, up } of migrations) {
    await up(args)
    console.log(`up   ${name}`)
  }
  const last = migrations[migrations.length - 1]
  await last.down(args)
  await last.up(args)
  console.log(`down and up again: ${last.name}`)
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
