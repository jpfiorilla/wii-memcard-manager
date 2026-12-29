import { describe, expect, it } from 'vitest'
import { airOf } from '../electron/main/preview/engine'
import { swingsFor } from '../electron/main/preview/hitboxes'
import { motionBetween, type ReplayFrames } from '../electron/main/preview/motion'
import { reachOf } from '../src/components/preview/drift'
import { stuckAt, threatsAt } from '../src/components/preview/weave'
import type { FrameState, Scene, SceneSprite } from '../src/vite-env'

const [PUFF, MARTH, DREAM_LAND] = [15, 9, 28]
type Weave = NonNullable<SceneSprite['weave']>
const counted = (name: string, from: number, to: number, more: Partial<FrameState> = {}): FrameState => ({ name, kind: 'move', from, to, counts: Array.from({ length: to - from }, (_, i) => i + 1), ...more })
const BAIR = { hits: [[9, 12]] as [number, number][], iasa: 31, length: 39 }

/** Falling for 20 frames, then bAir. */
function scene({ weave = [0, 0, 0, 0, 1] as Weave, y = 100, sprite = {}, marth = [] as FrameState[] } = {}): Scene {
  const frames = Array.from({ length: 70 }, () => ({ percents: [0, 0], sprites: [{ x: 60, y: 0, o: -1, t: '', you: true }, { x: 0, y, o: -1, t: '', you: false, weave, ...sprite }] }))
  const states = [marth, [counted('Fall', 0, 20, { kind: 'open' }), counted('bAir', 20, 59, BAIR), counted('Fall', 59, 70, { kind: 'open' })]]
  return { stage: DREAM_LAND, frames, states, air: [airOf(MARTH), airOf(PUFF)], swings: [null, swingsFor(PUFF)] } as unknown as Scene
}
const sides = (range: [number, number][]) => [Math.min(...range.map(([x]) => x)), Math.max(...range.map(([x]) => x))]

describe('Puff in the air', () => {
  it('threatens behind her while she can act', () => {
    const [threat] = threatsAt(scene(), 10)
    const [left, right] = sides(threat.range)
    expect(threat).toMatchObject({ who: 'them', since: 0 })
    expect(left).toBeLessThan(-30)
    expect(right).toBeLessThan(25)
    // The other way around, it's the other side.
    expect(sides(threatsAt(scene({ weave: [0, 0, 0, 0, -1] }), 10)[0].range)[1]).toBeCloseTo(-left)
  })
  it('stops when she starts an aerial, and comes back when she can act out of it', () => {
    expect(threatsAt(scene(), 20)).toEqual([])
    expect(threatsAt(scene(), 49)).toEqual([])
    expect(threatsAt(scene(), 50)[0].since).toBe(50)
  })
  it('leaves it to the drift cone when she has no jump', () => expect(threatsAt(scene({ sprite: { fall: [0, -1, 0, 0] } }), 10)).toEqual([]))
  it('is stuck from after the hitboxes until she can act, in less and less room', () => {
    const wide = (at: number) => stuckAt(scene(), at).map((s) => s.right - s.left)[0]
    expect([31, 32, 49, 50].map((at) => stuckAt(scene(), at).length)).toEqual([0, 1, 1, 0])
    expect(wide(32)).toBeGreaterThan(wide(40))
    expect(wide(49)).toBeLessThan(1)
    expect(stuckAt(scene(), 40)[0].since).toBe(32)
  })
  it("isn't anyone's turn when it hit", () => {
    expect(stuckAt(scene({ marth: [counted('Hitstun', 29, 60, { kind: 'hitstun' })] }), 40)).toEqual([])
  })
  it('stops at the floor', () => {
    expect(stuckAt(scene({ y: 5 }), 32)[0].low).toBe(0)
    expect(Math.min(...threatsAt(scene({ y: 5 }), 10)[0].range.map(([, y]) => y))).toBe(0)
  })
  it("can't fast fall on the way up", () => {
    const up = reachOf({ x: 0, y: 0 }, [0, 1, 0, 0], airOf(PUFF)!, 5)
    expect(up[5].low).toBe(up[5].high)
  })
  it('is only known for Puff, and not in hitstun', () => {
    const of = (more: object) => {
      const post = (extra: object) => ({ post: { internalCharacterId: 15, positionX: 1, positionY: 50, facingDirection: -1, actionStateId: 67, actionStateCounter: 0, percent: 0, shieldSize: 60, isAirborne: true, jumpsRemaining: 3, selfInducedSpeeds: { airX: 0.5, y: 1, attackX: 0, attackY: 0 }, ...extra } })
      const frames = Object.fromEntries([0, 1, 2].map((f) => [f, { players: { 0: post({ positionX: 9 }), 1: post(more) } }])) as unknown as ReplayFrames
      return motionBetween(frames, 0, 1, 0, 3)!.frames[1].cpu[0].weave
    }
    expect(of({})).toEqual([0.5, 1, 0, 0, -1])
    expect(of({ actionStateId: 80 })).toBeUndefined()
    expect(of({ internalCharacterId: 18 })).toBeUndefined()
  })
})
