import { describe, expect, it } from 'vitest'

import {
  computeSkeletonPose,
  createInitialRigState,
  stepRigState,
  type MascotRigInput,
} from '@/lib/mascot/rig'

const baseInput: MascotRigInput = {
  targetPose: 'idle',
  mood: 'day',
  season: 'winter',
  facing: 1,
  targetGazeX: 0,
  targetGazeY: 0,
  isMoving: false,
}

describe('Mascot cut-out skeletal rig (data-model.md §1 & Spike S1)', () => {
  it('initializes with safe defaults for Daylight winter mood', () => {
    const state = createInitialRigState('day', 'winter')
    expect(state.pose).toBe('idle')
    expect(state.mood).toBe('day')
    expect(state.season).toBe('winter')
    expect(state.facing).toBe(1)
    expect(state.clockMs).toBe(0)
    expect(state.sunglassesMode).toBe('worn')
    expect(state.holdingMug).toBe(false)
    expect(state.yawnProgress).toBe(0)
  })

  it('clamps dt <= 50ms so tab suspension never causes a frame jump', () => {
    const start = createInitialRigState('day', 'winter')
    const stepped = stepRigState(start, baseInput, 8_000)
    expect(stepped.clockMs).toBe(50)
  })

  it('updates sunglassesMode and holdingMug on Day vs Night transitions', () => {
    const dayState = createInitialRigState('day', 'winter')
    const nightState = stepRigState(
      dayState,
      { ...baseInput, mood: 'night', targetPose: 'yawn' },
      16,
    )
    expect(nightState.mood).toBe('night')
    expect(nightState.sunglassesMode).toBe('clipped')
    expect(nightState.holdingMug).toBe(true)
    expect(nightState.pose).toBe('yawn')
    expect(nightState.yawnProgress).toBeGreaterThan(0)

    const returnedDay = stepRigState(
      nightState,
      { ...baseInput, mood: 'day', targetPose: 'idle' },
      16,
    )
    expect(returnedDay.sunglassesMode).toBe('worn')
    expect(returnedDay.holdingMug).toBe(false)
    expect(returnedDay.yawnProgress).toBe(0)
  })

  it('advances yawnProgress to completion and settles back to idle', () => {
    let state = createInitialRigState('night', 'winter')
    for (let i = 0; i < 120; i++) {
      state = stepRigState(state, { ...baseInput, mood: 'night', targetPose: 'yawn' }, 16)
    }
    expect(state.yawnProgress).toBe(0)
    expect(state.pose).toBe('idle')
  })

  it('clamps targetGazeX/Y into [-1, 1] and advances walkPhase when moving', () => {
    let state = createInitialRigState('day', 'winter')
    state = stepRigState(
      state,
      { ...baseInput, targetGazeX: 9, targetGazeY: -4, isMoving: true, targetPose: 'walk', facing: -1 },
      32,
    )
    expect(state.gazeX).toBeGreaterThan(0)
    expect(state.gazeX).toBeLessThanOrEqual(1)
    expect(state.gazeY).toBeLessThan(0)
    expect(state.gazeY).toBeGreaterThanOrEqual(-1)
    expect(state.facing).toBe(-1)
    expect(state.walkPhase).toBeGreaterThan(0)
  })

  it('runs a 4.2s deterministic blink cycle and produces breathing/FK limb angles', () => {
    const idleOpen = stepRigState(createInitialRigState('day', 'winter'), baseInput, 16)
    expect(idleOpen.blinkFactor).toBe(0)

    const nearBlink = stepRigState({ ...idleOpen, clockMs: 4090 }, baseInput, 16)
    expect(nearBlink.blinkFactor).toBeGreaterThan(0)

    const skeleton = computeSkeletonPose(
      stepRigState(idleOpen, { ...baseInput, isMoving: true, targetPose: 'walk' }, 32),
    )
    expect(Math.abs(skeleton.legAngleL) + Math.abs(skeleton.legAngleR)).toBeGreaterThan(0)
    expect(skeleton.headBobY).toBeTypeOf('number')
  })

  it('evaluates 1,000 consecutive FK steps well within the 4ms frame budget (Spike S1)', () => {
    let state = createInitialRigState('day', 'winter')
    const start = performance.now()
    for (let i = 0; i < 1000; i++) {
      state = stepRigState(
        state,
        {
          ...baseInput,
          isMoving: i % 2 === 0,
          targetPose: i % 2 === 0 ? 'walk' : 'idle',
          targetGazeX: Math.sin(i * 0.05),
          targetGazeY: Math.cos(i * 0.05),
        },
        16.6,
      )
      computeSkeletonPose(state)
    }
    const elapsedMs = performance.now() - start
    // 1000 frames must complete quickly so single frame math stays negligible (< 0.05 ms / frame)
    expect(elapsedMs).toBeLessThan(40)
  })
})
