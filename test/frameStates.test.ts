import { describe, expect, it } from 'vitest'
import { statesOf, withConnections } from '../electron/main/preview/frameStates'
import type { FighterPose } from '../electron/main/preview/readSavestate'
import { countOf, isHitting, ledgeInvulLeft, percentShake } from '../src/components/preview/frameCount'

const MARTH = 9
const [WAIT, UP_TILT, F_SMASH, LANDING_UP_AIR, FLY, LIGHT_HIT, TUMBLE, SHIELDSTUN, TECH_ROLL, F_THROW] = [14, 56, 60, 73, 88, 85, 38, 181, 201, 219]

const pose = (action: number, animFrame: number, extra: Partial<FighterPose> = {}): FighterPose => ({ ckind: MARTH, x: 0, y: 0, facing: 1, percent: 0, action, animFrame, ...extra })
/** `count` frames of one state, its counter going up `step` a frame. */
const run = (action: number, first: number, count: number, step = 1) => Array.from({ length: count }, (_, i) => pose(action, first + i * step))
/** A hit: hitlag, then `left` frames of the `total` hitstun. */
const hit = (action: number, lag: number, total: number, left: number) => [
  ...Array.from({ length: lag }, (_, i) => pose(action, 1, { lag: lag - i, stun: total })),
  ...Array.from({ length: left }, (_, i) => pose(action, 2 + i, { stun: total - 1 - i })),
]
const counts = (poses: FighterPose[]) => {
  const [s] = statesOf(poses)
  return poses.map((_, i) => countOf(s, i)).map((c) => c.text + (c.goal ?? ''))
}

describe('statesOf', () => {
  it('counts to IASA, then how late you are', () => {
    expect(counts(run(UP_TILT, 1, 34)).slice(29)).toEqual(['30 / 32', '31 / 32', '+1', '+2', '+3'])
  })

  it('knows when a hitbox is out', () => {
    const [s] = statesOf(run(UP_TILT, 1, 14))
    expect(s.counts.filter((_, i) => isHitting(s, i))).toEqual([6, 7, 8, 9, 10, 11, 12])
  })

  it('knows which hits connected, and not what a projectile did', () => {
    const upTilt = (lag: number) => [...run(UP_TILT, 1, 7), ...Array.from({ length: lag }, (_, i) => pose(UP_TILT, 7, { lag: lag - i })), ...run(UP_TILT, 8, 10)]
    const them = [...run(WAIT, 0, 7), ...hit(FLY, 4, 36, 10)]
    const connected = (poses: FighterPose[]) => withConnections(statesOf(poses), statesOf(them), poses)[0].connected
    expect(connected(upTilt(4))).toEqual([[7, 16]])
    expect(connected(upTilt(0))).toBeUndefined()
  })

  it('says nothing about late when the next move comes out on the IASA frame', () => {
    const states = statesOf([...run(UP_TILT, 1, 31), ...run(UP_TILT, 1, 5)])
    expect(states.map((s) => [s.name, s.from, s.to])).toEqual([['upTilt', 0, 31], ['upTilt', 31, 36]])
  })

  it('holds the count in hitlag', () => {
    const poses = [...run(UP_TILT, 1, 6), ...[3, 2, 1].map((lag) => pose(UP_TILT, 6, { lag })), pose(UP_TILT, 7)]
    expect(statesOf(poses)[0].counts).toEqual([1, 2, 3, 4, 5, 6, 6, 6, 6, 7])
  })

  it('tells an L-canceled landing from one that was not', () => {
    expect(statesOf(run(LANDING_UP_AIR, 0, 7, 30 / 7.5))[0].length).toBe(8)
    expect(statesOf(run(LANDING_UP_AIR, 0, 15, 2))[0].length).toBe(15)
  })

  it('counts hitstun after hitlag, and starts over on another hit', () => {
    const states = statesOf([...hit(FLY, 4, 36, 10), ...hit(FLY, 5, 40, 3)])
    expect(states.map((s) => [s.name, s.length, s.counts.at(0), s.counts.at(-1)])).toEqual([['Hitstun', 36, 0, 10], ['Hitstun', 40, 0, 3]])
  })

  it('ends hitstun when they can act, even if the animation goes on', () => {
    const over = (action: number) => statesOf([...hit(action, 2, 5, 4), ...run(action, 6, 3)]).map((s) => s.name)
    expect(over(LIGHT_HIT)).toEqual(['Hitstun', 'Fall'])
    expect(over(FLY)).toEqual(['Hitstun', 'Tumble'])
    expect(statesOf([...run(FLY, 6, 3), ...run(TUMBLE, 0, 4)])).toMatchObject([{ name: 'Tumble', counts: [1, 2, 3, 4, 5, 6, 7] }])
  })

  it('gets shieldstun from how fast it goes', () => {
    const poses = [pose(SHIELDSTUN, 0, { lag: 2 }), pose(SHIELDSTUN, 0, { lag: 1 }), ...run(SHIELDSTUN, 0, 7, 20 / 7.36)]
    expect(statesOf(poses)).toMatchObject([{ name: 'Shieldstun', length: 7, counts: [0, 0, 1, 2, 3, 4, 5, 6, 7] }])
  })

  it('knows throws take longer on heavier characters', () => {
    expect(statesOf(run(F_THROW, 1 / 0.9, 10, 1 / 0.9))[0].length).toBe(28)
    expect(statesOf(run(F_THROW, 1 / 0.75, 10, 1 / 0.75))[0].length).toBe(23)
  })

  it('marks invul frames and a held smash', () => {
    const roll = run(TECH_ROLL, 0, 30).map((p, i) => (i < 20 ? { ...p, invul: true } : p))
    expect(statesOf([...run(WAIT, 0, 3), ...roll])[1]).toMatchObject({ name: 'Tech roll', counts: roll.map((_, i) => i + 1), length: 40, invul: [[3, 23]] })
    const held = [...run(F_SMASH, 1, 3), pose(F_SMASH, 3), pose(F_SMASH, 3), pose(F_SMASH, 4)]
    expect(statesOf(held)[0]).toMatchObject({ charging: [[3, 5]], counts: [1, 2, 3, 3, 3, 4] })
  })

  it('counts the ledge to the first frame off it, and keeps its invul after', () => {
    const [CATCH, HANG, FALL, LEDGE_ATTACK, LINK] = [252, 253, 29, 256, 6]
    const grab = (ckind: number, catching: number, hanging: number, after: number, action = FALL) =>
      [...run(WAIT, 0, 2), ...run(CATCH, 0, catching), ...run(HANG, 0, hanging), ...run(action, 0, after)].map((p, i) => ({ ...p, ckind, ...(i >= 2 && i < 2 + catching + 30 && { invul: true }) }))

    // Frame perfect: 8 frames on it, off on 9 with 29 left.
    const poses = grab(MARTH, 7, 1, 40)
    const [, ledge, fall] = statesOf(poses)
    expect(ledge).toMatchObject({ name: 'Ledge', iasa: 9, length: 37, ledge: [2, 39] })
    expect(countOf(ledge, 9)).toEqual({ text: '8 / ', goal: '9', isFree: false })
    expect([ledgeInvulLeft(ledge, 2), ledgeInvulLeft(fall, 10), ledgeInvulLeft(fall, 38), ledgeInvulLeft(fall, 39)]).toEqual([37, 29, 1, 0])

    const late = statesOf(grab(MARTH, 7, 5, 9))[1]
    expect(countOf(late, 13).text).toBe('+4')
    expect(statesOf(grab(LINK, 3, 1, 40))[1]).toMatchObject({ iasa: 5, length: 33 })
    // The clip ends before the invul does.
    expect(statesOf(grab(MARTH, 7, 1, 3))[2].ledge).toEqual([2, 39])
    // Getups have their own.
    expect(statesOf(grab(MARTH, 7, 3, 5, LEDGE_ATTACK))[2].ledge).toBeUndefined()
  })

  it('knows how far in it already was when the scenario starts', () => {
    const landing = run(LANDING_UP_AIR, 0, 15, 2)
    const [s] = statesOf(landing.slice(6, 10), landing.slice(0, 6), landing.slice(10))
    expect(s).toMatchObject({ from: 0, to: 4, counts: [7, 8, 9, 10], length: 15 })
  })
})

describe('percentShake', () => {
  const frames = [0, 0, ...Array(12).fill(13)].map((you): { percents: [number, number] } => ({ percents: [you, 0] }))
  it('shakes the one who was hit for 10 frames', () => {
    expect(percentShake(frames, 1, 0)).toEqual([0, 0])
    expect(percentShake(frames, 2, 0)).not.toEqual([0, 0])
    expect(percentShake(frames, 12, 0)).toEqual([0, 0])
    expect(percentShake(frames, 2, 1)).toEqual([0, 0])
  })
})
