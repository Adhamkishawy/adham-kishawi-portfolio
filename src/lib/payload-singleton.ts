import config from '@payload-config'
import { getPayload, type Payload } from 'payload'

/**
 * One Payload per process, shared across every dev-server module graph.
 *
 * Why: server actions can evaluate their own copy of `@payload-config` in
 * dev, so a bare `getPayload({ config })` inside an action boots a SECOND
 * platform proxy against the same .wrangler/state — workerd serialises the
 * two boots and the action stalls for minutes (observed 2026-12-12: the
 * contact action hung between the settings read and its first D1 write).
 * `globalThis` is shared by every graph in the process, so the first boot
 * wins and everyone else reuses it.
 */
const g = globalThis as typeof globalThis & { __portfolioPayload?: Payload }

export async function getSharedPayload(): Promise<Payload> {
  g.__portfolioPayload ??= await getPayload({ config })
  return g.__portfolioPayload
}
