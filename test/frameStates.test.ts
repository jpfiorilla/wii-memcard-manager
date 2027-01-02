import { describe, expect, it } from 'vitest'
import { statesOf, withConnections } from '../electron/main/preview/frameStates'
import type { FighterPose } from '../electron/main/preview/readSavestate'
import { countOf, frameOf, isHitting, ledgeInvulLeft, ledgeInvulText, lineAt, percentShake } from '../src/components/preview/frameCount'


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

  it('finds the frame at a place on the line of a move', () => {
    const cut = statesOf([...run(WAIT, 0, 3), ...run(UP_TILT, 1, 10)])[1]
    expect([0, 6 / 39, 1].map((done) => frameOf(cut, done))).toEqual([3, 8, 12])
    // In hitlag the first frame of it.
    const [lagged] = statesOf([...run(UP_TILT, 1, 6), ...[3, 2, 1].map((lag) => pose(UP_TILT, 6, { lag })), ...run(UP_TILT, 7, 4)])
    expect(frameOf(lagged, 7 / (lagged.length ?? 1))).toBe(9)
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
    const [CATCH, HANG, FALL, LINK] = [252, 253, 29, 6]
    const grab = (ckind: number, catching: number, hanging: number, after: number, action = FALL) =>
      [...run(WAIT, 0, 2), ...run(CATCH, 0, catching), ...run(HANG, 0, hanging), ...run(action, 0, after)].map((p, i) => ({ ...p, ckind, ...(i >= 2 && i < 2 + catching + 30 && { invul: true }) }))

    // Frame perfect: 8 frames on it, off on 9 with 29 left.
    const poses = grab(MARTH, 7, 1, 40)
    const [, ledge, fall] = statesOf(poses)
    expect(ledge).toMatchObject({ name: 'Ledge', iasa: 9, length: 37, ledge: [2, 39] })
    expect(countOf(ledge, 9)).toEqual({ text: '8 / ', goal: '9', isFree: false })
    expect([ledgeInvulLeft(ledge, 2), ledgeInvulLeft(fall, 10), ledgeInvulLeft(fall, 38), ledgeInvulLeft(fall, 39)]).toEqual([37, 29, 1, 0])

    // The line covers all 37, wherever on it they press.
    for (const from of [3, 12]) expect([0, 0.5, 1].map(lineAt(statesOf(poses), from)!)).toEqual([2, 20, 38])

    const late = statesOf(grab(MARTH, 7, 5, 9))[1]
    expect(countOf(late, 13).text).toBe('+4')
    expect(statesOf(grab(LINK, 3, 1, 40))[1]).toMatchObject({ iasa: 5, length: 33 })
    // The clip ends before the invul does.
    expect(statesOf(grab(MARTH, 7, 1, 3))[2].ledge).toEqual([2, 39])
    // 7 of the 37 are the grab itself.
    expect([2, 8, 9, 38].map((f) => ledgeInvulText(f < 10 ? ledge : fall, f))).toEqual(['7 grab + 30', '1 grab + 30', '30 invul', '1 invul'])
    expect(lineAt(statesOf(poses), 9)).toBeTruthy()
  })

  it('tells the invul a getup adds from what the ledge had left', () => {
    const [CATCH, HANG, GETUP, LINGER] = [252, 253, 255, 32]
    /** Off the ledge after `on` frames, with a getup that has 30 frames of its own. */
    const getup = (on: number) => {
      const invulTo = 2 + Math.max(37, on + 30)
      return statesOf([...run(WAIT, 0, 2), ...run(CATCH, 0, 7), ...run(HANG, 0, on - 7), ...run(GETUP, 1, LINGER), ...run(WAIT, 0, 5)].map((p, i) => ({ ...p, ...(i >= 2 && i < invulTo && (i < 39 || i >= 2 + on) && { invul: true }) })))[2]
    }
    const early = getup(8)
    expect(early).toMatchObject({ name: 'Ledge getup', from: 10, ledge: [2, 39], invulTo: 40 })
    expect([10, 38, 39, 40].map((f) => ledgeInvulText(early, f))).toEqual(['29 + 1', '1 + 1', '1', null])
    expect(ledgeInvulText(getup(17), 19)).toBe('20 + 10')
    expect(ledgeInvulText(getup(37), 39)).toBe('30')
  })

  it('tells a waveland from landing out of a special', () => {
    const [AIRDODGE, JUMPSQUAT, JUMP, HELPLESS, LANDING, UP_B] = [236, 24, 25, 35, 43, 368]
    const land = (...before: number[]) => statesOf([...before.flatMap((action) => run(action, 1, 5)), ...run(LANDING, 0, 4, 3)]).at(-1)?.name
    expect(land(AIRDODGE)).toBe('Waveland')
    // The airdodge and the landing on the same frame.
    expect(land(JUMPSQUAT)).toBe('Waveland')
    expect(land(JUMP)).toBe('Waveland')
    expect(land(AIRDODGE, HELPLESS)).toBe('Airdodge land')
    expect(land(UP_B)).toBe('upB land')
    expect(land(UP_B, HELPLESS)).toBe('upB land')
    expect(land()).toBe('Landing lag')
  })

  it('knows how long the moves without a hitbox are', () => {
    const [PEACH, PUFF, DOC, MEWTWO] = [12, 15, 22, 10]
    const length = (ckind: number, action: number, first = 1) => statesOf(run(action, first, 9).map((p) => ({ ...p, ckind })))[0].length
    const [AIRDODGE, SHIELD_DROP, PUMMEL, SPOTDODGE, TECH] = [236, 180, 217, 235, 199]
    expect([MARTH, DOC, MEWTWO].map((c) => length(c, AIRDODGE))).toEqual([49, 48, 39])
    expect([MARTH, PEACH].map((c) => length(c, SHIELD_DROP, 0))).toEqual([16, 14])
    expect([MARTH, PUFF].map((c) => length(c, PUMMEL, 0))).toEqual([24, 30])
    expect(length(DOC, SPOTDODGE)).toBe(22)
    expect([MARTH, PEACH].map((c) => length(c, TECH, 0))).toEqual([26, 26])
  })

  it('gets to the end of a throw that hits before it lets go', () => {
    const FOX = 2
    const thrown = [...run(F_THROW, 1, 11), ...[3, 2, 1].map((lag) => pose(F_THROW, 11, { lag })), ...run(F_THROW, 12, 22)].map((p) => ({ ...p, ckind: FOX }))
    const [s] = statesOf(thrown)
    expect([s.counts.at(-1), s.length]).toEqual([33, 33])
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
