/**
 * The shared password/code lock helpers (FR-017, T055/T056): both the TOTP verify
 * endpoint and the backup-code login read the raw lock state and register failures
 * through here, so they share one counter and one threshold.
 *
 * Counters move through direct `payload.db.updateOne` calls ($inc), never through a
 * whole-document write, so a parallel password login cannot roll the counter back
 * (spike T047, payload PR #17596).
 */
import type { PayloadRequest } from 'payload'

import { logAuthEvent } from './events'

/** Raw lock columns as the DB holds them (normal reads sanitize them away). */
export type LockState = {
  loginAttempts: number
  lockUntil: string | null
  /** True while the lock is set and has not expired yet. */
  isLocked: boolean
}

/**
 * The authoritative lock state, read straight from the DB — exactly like Payload's
 * own login flow does, because lockUntil is an auth-internal column that the read
 * pipeline strips.
 */
export async function getLockState(
  req: PayloadRequest,
  userId: string | number,
): Promise<LockState> {
  const current = (await req.payload.db.findOne({
    collection: 'users',
    where: { id: { equals: userId } },
    select: { loginAttempts: true, lockUntil: true },
  })) as { loginAttempts?: number | null; lockUntil?: string | null } | null
  const lockUntil = current?.lockUntil ?? null
  const attempts = typeof current?.loginAttempts === 'number' ? current.loginAttempts : 0
  const locked = lockUntil ? new Date(lockUntil).getTime() > Date.now() : false
  return { loginAttempts: attempts, lockUntil, isLocked: locked }
}

/**
 * Register one failed code attempt on the shared password/code lock (FR-017):
 * a direct $inc through the DB (race-safe, spike T047), an expired lock restarts
 * the count, the 5th failure sets lockUntil = now + 15 min and logs `locked`.
 */
export async function registerFailedCodeAttempt(
  req: PayloadRequest,
  userId: string | number,
): Promise<void> {
  const auth = req.payload.collections.users?.config.auth ?? {}
  const maxLoginAttempts = auth.maxLoginAttempts ?? 5
  const lockTime = auth.lockTime ?? 900000
  const current = await getLockState(req, userId)

  const data = current.lockUntil && !current.isLocked
    ? // The lock served its time: restart the count at this failure (mirrors Payload's
      // own incrementLoginAttempts for passwords).
      { loginAttempts: 1, lockUntil: null }
    : {
        loginAttempts: { $inc: 1 },
        // Only set the lock on the attempt that reaches the maximum.
        ...(current.loginAttempts + 1 >= maxLoginAttempts
          ? { lockUntil: new Date(Date.now() + lockTime).toISOString() }
          : {}),
      }
  const updated = await req.payload.db.updateOne({
    id: userId,
    collection: 'users',
    data,
    select: { loginAttempts: true, lockUntil: true },
  })
  const newLockUntil = updated?.lockUntil ? new Date(updated.lockUntil) : null
  if (newLockUntil && newLockUntil.getTime() > Date.now()) {
    await logAuthEvent(req, 'locked')
  }
}
