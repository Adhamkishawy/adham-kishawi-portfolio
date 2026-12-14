/**
 * One-off introspection (004 debugging): what raw-SQL surface does the live
 * payload.db adapter actually expose at runtime? Not part of any gate.
 */
import config from '@payload-config'
import { getPayload } from 'payload'
import { sql } from '@payloadcms/db-d1-sqlite'

async function main() {
  const payload = await getPayload({ config })
  const db = payload.db as unknown as Record<string, unknown>
  console.log('adapter constructor:', db.constructor?.name)
  console.log('keys:', Object.keys(db).join(', '))
  console.log('prototype methods:', Object.getOwnPropertyNames(Object.getPrototypeOf(db)).join(', '))
  console.log('typeof drizzle:', typeof db.drizzle)
  console.log('typeof execute:', typeof db.execute)
  console.log('typeof run:', typeof db.run)

  // Try the drizzle instance directly.
  const drizzle = db.drizzle as { run?: (q: unknown) => Promise<unknown> } | undefined
  if (drizzle && typeof drizzle.run === 'function') {
    const res = (await drizzle.run(sql`SELECT 1 AS ok`)) as unknown
    console.log('drizzle.run SELECT 1 ->', JSON.stringify(res).slice(0, 120))
  }
  await payload.destroy()
  process.exit(0)
}

main().catch((error) => {
  console.error('introspect failed:', error)
  process.exit(1)
})
