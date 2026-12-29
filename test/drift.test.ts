import { describe, expect, it } from 'vitest'
import { airOf } from '../electron/main/preview/engine'
import { motionBetween, withFalls, type ReplayFrames } from '../electron/main/preview/motion'
import { REACTION, driftsAt, reachOf, type Drift } from '../src/components/preview/drift'
import { FADE_IN_MS, FADE_OUT_MS, fade, isFaded, type Faded } from '../src/components/preview/driftFade'
import { fromAir, fromGround, risesAt } from '../src/components/preview/rises'
import { jumpsOf } from '../electron/main/preview/jumps'
import type { FrameState, Scene, SceneSprite } from '../src/vite-env'

const [DOC, PUFF, FALCON, MARTH] = [22, 15, 0, 9]
const DREAM_LAND = 28
const FALL = 1.7
type Fall = NonNullable<SceneSprite['fall']>
const wide = (ckind: number, frames: number, fall: Fall = [0, -1, 0, 0]) => {
  const r = reachOf({ x: 0, y: 200 }, fall, airOf(ckind)!, frames)[frames]
  return r.right - r.left
}

describe('where they can drift (ftCommon_CalcSelfAccel_Drift)', () => {
  it('goes by how fast each of them turns around', () => {
    expect(wide(DOC, REACTION)).toBeCloseTo(10.56)
    // Puff is at her top speed in five frames.
    expect(wide(PUFF, REACTION)).toBeGreaterThan(wide(DOC, REACTION) * 3)
    expect(wide(FALCON, REACTION)).toBeGreaterThan(wide(DOC, REACTION))
  })
  it('takes longer to come back the faster they were going', () => {
    const back = (vx: number) => reachOf({ x: 0, y: 200 }, [vx, -FALL, 0, 0], airOf(DOC)!).findIndex((r, i) => i > 0 && r.right >= 0)
    expect(back(0)).toBe(1)
    expect(back(-0.4)).toBeGreaterThan(10)
    expect(back(-0.9)).toBeGreaterThan(back(-0.4) + 10)
  })
  it('never speeds anyone up who is already over their top speed', () => {
    const [, next] = reachOf({ x: 0, y: 200 }, [1.2, -1, 0, 0], airOf(DOC)!)
    expect(next.right).toBeCloseTo(1.2 - 0.016)
  })
  it('is anywhere between falling slowly and fast falling, until they fast fall', () => {
    const at = (vy: number) => reachOf({ x: 0, y: 200 }, [0, vy, 0, 0], airOf(DOC)!)[10]
    expect(at(-FALL)).toMatchObject({ high: expect.closeTo(200 - 17), low: expect.closeTo(200 - 23) })
    expect(at(-2.3).high).toBeCloseTo(at(-2.3).low)
    // Except during a double jump, which drops it at the end.
    expect(reachOf({ x: 0, y: 200, losesFastFall: true }, [0, -2.3, 0, 0], airOf(DOC)!)[10]).toMatchObject({ high: expect.closeTo(200 - 17), low: expect.closeTo(200 - 23) })
  })
  it('keeps what is left of being sent', () => {
    const r = reachOf({ x: 0, y: 200 }, [0, -FALL, 1, 0], airOf(DOC)!)
    expect(r[1].right).toBeCloseTo(0.949 + 0.044)
    // It has worn off by then.
    expect(r[30].left - r[29].left).toBeCloseTo(-0.9)
  })
})

/** Doc over Dream Land, in hitstun until `free`, and falling from there. */
function falling({ from = 180, free = 0, x = 0, fall = [0, -FALL, 0, 0] as Fall, you = false } = {}): Scene {
  const frames = Array.from({ length: 200 }, (_, i) => {
    const y = i < free ? from : from - (i - free) * FALL
    return { percents: [0, 0], sprites: [{ x: 60, y: 0, o: -1, t: '', you: !you }, { x: x + Math.min(i, free) * 2, y, o: -1, t: '', you, ...(i >= free && y > 0 && { fall }) }] }
  })
  const stun: FrameState[] = free ? [{ name: 'Hitstun', kind: 'hitstun', from: 0, to: free, length: free, counts: Array.from({ length: free }, (_, i) => i + 1) }] : []
  return { stage: DREAM_LAND, frames, air: [airOf(MARTH), airOf(DOC)], states: [[], stun] } as unknown as Scene
}

describe('on the stage', () => {
  it('says where they can land, only as wide as the platform', () => {
    const [{ landings }] = driftsAt(falling({ from: 115 }), 0)
    const top = landings.find((l) => l.y > 50)!
    expect([top.left, top.right]).toEqual([-19.018, 19.017].map((v) => expect.closeTo(v)))
    expect(landings.some((l) => l.y === 0)).toBe(true)
  })
  it('is over once their feet are in the floor', () => expect(driftsAt(falling({ from: 115 }), 68)).toEqual([]))
  it('leaves out platforms they are already under', () => {
    const scene = falling({ from: 115 })
    expect(driftsAt(scene, 42)[0].landings.every((l) => l.y < 50)).toBe(true)
  })
  it("isn't there for a hop, or with a jump left", () => {
    expect(driftsAt(falling({ from: 30, x: 0 }), 0)).toEqual([])
    const jump = falling()
    for (const f of jump.frames) for (const s of f.sprites) delete s.fall
    expect(driftsAt(jump, 10)).toEqual([])
  })
  it('is there in hitstun already, from where they come out of it', () => {
    const scene = falling({ free: 40 })
    const [drift] = driftsAt(scene, 10)
    expect(drift).toMatchObject({ who: 'them', isAhead: true, dodge: null })
    expect(drift.reach[0].left).toBe(80)
    expect(driftsAt(scene, 41)[0]).toMatchObject({ isAhead: false })
  })
  it('knows how far an airdodge gets them', () => expect(driftsAt(falling(), 0)[0].dodge!.r).toBeCloseTo(22.16, 1))
})

describe('where a jump can take them', () => {
  const [marth, ganon] = [jumpsOf(MARTH)!, jumpsOf(25)!]
  const MARTH_AIR = airOf(MARTH)!
  const at = { x: 0, y: 0 }
  it('goes up as far as they do', () => {
    // Marth's full hop, from SmashWiki.
    expect(fromGround(at, 0, marth.ground.squat, marth, MARTH_AIR).left.at(-1)![1]).toBeCloseTo(35.09, 1)
    expect(fromAir(at, [1], marth, MARTH_AIR)!.left[1][1]).toBeCloseTo(2.027)
  })
  it('leans the way they were running, and a double jump never does', () => {
    const run = fromGround(at, 1.8, marth.ground.squat, marth, MARTH_AIR)
    expect(run.right.at(-1)![0]).toBeGreaterThan(-run.left.at(-1)![0])
    const dj = fromAir(at, [1], marth, MARTH_AIR)!
    expect(dj.right.at(-1)![0]).toBeCloseTo(-dj.left.at(-1)![0])
  })
  it('knows which jump is next, and who never got measured', () => {
    const puff = jumpsOf(PUFF)!
    const height = (left: number) => fromAir(at, [left], puff, airOf(PUFF)!)!.left.at(-1)![1]
    expect(height(5)).toBeGreaterThan(height(1))
    expect(jumpsOf(11)!.air).toBeUndefined()
    expect(ganon.air!.sideways).toBeCloseTo(0.98)
  })
  it('is there when they can jump right then', () => {
    const state = (name: string, kind: FrameState['kind'], from: number, to: number, more = {}): FrameState => ({ name, kind, from, to, counts: Array.from({ length: to - from }, (_, i) => i + 1), ...more })
    const you = [state('Stand', 'open', 0, 10), state('Jumpsquat', 'move', 10, 14), state('Jump', 'open', 14, 20), state('nAir', 'move', 20, 40, { iasa: 15 }), state('Hitstun', 'hitstun', 40, 60)]
    const frames = Array.from({ length: 60 }, (_, i) => ({ percents: [0, 0], sprites: [{ x: 0, y: i < 14 ? 0 : 20, o: -1, t: '', you: true, ...(i >= 14 && { jumps: [1] }) }] }))
    const scene = { stage: DREAM_LAND, frames, states: [you, []], air: [airOf(MARTH), null], jumps: [marth, null] } as unknown as Scene
    expect([0, 12, 15, 25, 35, 45].map((f) => risesAt(scene, f).map((r) => r.since))).toEqual([[0], [0], [14], [], [34], []])
  })
})

describe('fading', () => {
  const FRAME = 1000 / 60
  const [ahead, now] = [driftsAt(falling({ free: 40 }), 10), driftsAt(falling({ free: 40 }), 60)]
  const after = (from: Faded<Drift>[], drifts: Drift[], ms: number) => {
    let shown = from
    for (let t = 0; t < ms - 0.01; t += FRAME) shown = fade(shown, drifts, FRAME)
    return shown
  }
  const all = after([], now, FADE_IN_MS)
  it('comes in and goes out', () => {
    expect(after([], now, FADE_IN_MS / 2)[0].opacity).toBeCloseTo(0.5)
    expect(all[0].opacity).toBeCloseTo(1)
    expect(after(all, [], FADE_OUT_MS / 3)[0].opacity).toBeCloseTo(1 - 1 / 3)
    expect(after(all, [], FADE_OUT_MS + FRAME)).toEqual([])
  })
  it('is the same one from hitstun on, and only the box is new', () => {
    const shown = after([], ahead, FADE_IN_MS)
    expect(isFaded(shown, ahead)).toBe(true)
    const [one, ...others] = fade(shown, now, FRAME)
    expect(others).toEqual([])
    expect(one.opacity).toBeGreaterThan(0.65)
    expect(one.box).toBeLessThan(0.1)
  })
  it('crosses over to the next fall', () => {
    const next = [{ ...now[0], since: 150 }]
    expect(fade(all, next, FRAME).map((f) => f.it.since)).toEqual([40, 150])
    expect(isFaded(after(all, next, FADE_IN_MS + FRAME), next)).toBe(true)
  })
})

describe('knowing they have no jump', () => {
  const post = (more: object) => ({ post: { internalCharacterId: 18, positionX: 1, positionY: 50, facingDirection: 1, actionStateId: 38, actionStateCounter: 0, percent: 0, shieldSize: 60, hitlagRemaining: 0, isAirborne: true, jumpsRemaining: 0, selfInducedSpeeds: { airX: 0.5, y: -1, attackX: 0, attackY: 0.25 }, ...more } })
  const replay = (more: object) => Object.fromEntries([0, 1, 2].map((f) => [f, { players: { 0: post({ positionX: 9 }), 1: post(more) } }])) as unknown as ReplayFrames
  const fallIn = (more: object) => motionBetween(replay(more), 0, 1, 0, 3)!.frames[1].cpu[0].fall
  it('keeps how fast they fall, and nothing for anyone who has more than drift', () => {
    expect(fallIn({})).toEqual([0.5, -1, 0, 0.25])
    expect(fallIn({ jumpsRemaining: 1 })).toBeUndefined()
    expect(fallIn({ actionStateId: 88 })).toBeUndefined()
    expect(fallIn({ selfInducedSpeeds: { airX: 0, y: 1, attackX: 0, attackY: 0 } })).toBeUndefined()
  })
  const PEACH = 9
  const peachAfter = (...before: object[]) => {
    const frames = Object.fromEntries([...before, {}, {}].map((more, f) => [f, { players: { 0: post({ positionX: 9 }), 1: post({ internalCharacterId: PEACH, ...more }) } }])) as unknown as ReplayFrames
    return motionBetween(frames, 0, 1, before.length, 2)!.frames[0].cpu[0]
  }
  it('says when Peach still has float, which only the ground gives back', () => {
    const [ground, float, hit] = [{ isAirborne: false, actionStateId: 14 }, { actionStateId: 341 }, { actionStateId: 88 }]
    expect(peachAfter(ground, hit)).toMatchObject({ fall: [0.5, -1, 0, 0.25], hasFloat: true })
    expect(peachAfter(ground, float, hit)).toMatchObject({ fall: [0.5, -1, 0, 0.25] })
    expect(peachAfter(ground, float, hit).hasFloat).toBeUndefined()
    expect(peachAfter(float, ground, hit).hasFloat).toBe(true)
    // Coming back after losing a stock.
    expect(peachAfter(float, { actionStateId: 4 }).hasFloat).toBe(true)
  })
  it('says when she is floating, also during an aerial until she lets go', () => {
    const now = (actionStateId: number, y: number, more = {}) => motionBetween(replay({ internalCharacterId: PEACH, actionStateId, jumpsRemaining: 1, selfInducedSpeeds: { airX: -0.5, y, attackX: 0, attackY: 0 }, ...more }), 0, 1, 0, 3)!.frames[1].cpu[0]
    expect(now(341, 0).float).toEqual([-0.5, 0, 0, 1])
    expect(now(346, 0, { facingDirection: -1 }).float).toEqual([-0.5, 0, 0, -1])
    expect(now(346, -0.08).float).toBeUndefined()
    expect(now(346, -0.08, { jumpsRemaining: 0 }).fall).toEqual([-0.5, -0.08, 0, 0])
    // Letting go without one goes by its animation.
    expect(now(342, -0.3, { jumpsRemaining: 0 }).fall).toBeUndefined()
    // Those numbers are other moves for anyone else.
    expect(now(346, 0, { internalCharacterId: 18 })).not.toHaveProperty('float')
  })
  it('adds float to movement that was kept before', () => {
    const frames = replay({ internalCharacterId: PEACH, actionStateId: 341 })
    const before = motionBetween(replay({}), 0, 1, 0, 3)!
    const now = withFalls(before, 0, frames).frames[1].cpu[0]
    expect(now.fall).toBeUndefined()
    expect(now.float).toEqual([0.5, 0, 0.25, 1])
  })
  it('puts it in movement that was kept before', () => {
    const frames = replay({})
    const before = motionBetween(frames, 0, 1, 0, 3)!
    for (const f of before.frames) for (const p of [...f.hmn, ...f.cpu]) delete p.fall
    delete before.hasFalls
    expect(withFalls(before, 0, frames)).toEqual(motionBetween(frames, 0, 1, 0, 3))
  })
})
