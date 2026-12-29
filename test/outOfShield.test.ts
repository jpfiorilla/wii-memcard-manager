import { describe, expect, it } from 'vitest'
import { plansOf, punishesOf } from '../electron/main/preview/outOfShield'
import { plusTag, shieldsOf } from '../src/components/preview/plusMinus'
import { missedIn, punishAt, type Punish } from '../src/components/preview/punishes'
import { groundUnder } from '../src/components/preview/stages'
import type { FrameState, Scene } from '../src/vite-env'

const MARTH = 9
const FOX = 2
const GUARD_UNTIL = 14
const FREE = 40
/** A box about the size of a person, standing on 500, 500 like every outline. */
const BODY = 'M480 500L480 380L520 380L520 500Z'

const state = (name: string, from: number, to: number, more: Partial<FrameState> = {}): FrameState => ({ name, from, to, kind: 'move', counts: Array.from({ length: to - from }, (_, i) => i + 1), ...more })
const open = (name: string, from: number, to: number) => state(name, from, to, { kind: 'open' })

/** They hit your shield on 6, you can act on 14 and they can on 40. `x` is how far in front of you they are. */
function shielded(x: number, { you = MARTH, me = 0, after = open('Shield', GUARD_UNTIL, 100), theirs = [open('Stand', FREE, 100)] } = {}): Scene {
  const at = (side: boolean, px: number) => ({ you: side, x: px, y: 0, o: 0, t: `translate(${px} 0) scale(1 1) scale(.1 -.1) translate(-500 -500)` })
  return {
    stage: 32, hmn: you, cpu: FOX, hmnCostume: 0, cpuCostume: 0, outlines: [BODY],
    frames: Array.from({ length: 100 }, () => ({ sprites: [at(false, me + x), at(true, me)], percents: [0, 0] })),
    states: [
      [open('Shield', 0, 6), state('Shieldstun', 6, GUARD_UNTIL, { kind: 'shieldstun', length: 4, counts: [0, 0, 0, 0, 1, 2, 3, 4] }), after],
      [state('fSmash', 0, theirs[0].from, { length: 45, iasa: FREE + 1 }), ...theirs],
    ],
  } as unknown as Scene
}
const lastOf = (scene: Scene, move: string) => punishesOf(scene)[0]?.moves.find((m) => m.move === move)?.last

describe('what comes out of shield when', () => {
  const firstHit = (ckind: number, move: string) => {
    const plan = plansOf(ckind, 1, 1).find((p) => p.move === move)
    return plan ? plan.steps.findIndex((s) => s.hitboxes.length) : null
  }
  it('counts from the first frame they can act', () => {
    // A grab is on its 6th frame. upB is on its 5th, after one of jumpsquat. Shine needs all 3.
    expect(firstHit(MARTH, 'grab')).toBe(5)
    expect(firstHit(MARTH, 'upB')).toBe(5)
    expect(firstHit(MARTH, 'nAir')).toBe(4 + 5)
    expect(firstHit(FOX, 'upSmash')).toBe(1 + 6)
    expect(firstHit(FOX, 'shine')).toBe(3)
  })
  it('only has what they have', () => {
    expect(firstHit(MARTH, 'shine')).toBeNull()
    expect(firstHit(FOX, 'upB')).toBeNull()
  })
})

describe('what there was to punish with', () => {
  it('is over when it would come out too late', () => {
    // It grabs 6 frames in, and has to on the frame before they can act.
    expect(lastOf(shielded(12), 'grab')).toBe(FREE - 1 - 6)
    expect(lastOf(shielded(12), 'upB')).toBe(FREE - 1 - 5)
  })
  it('is nothing when nothing reaches', () => expect(punishesOf(shielded(60))[0].moves).toEqual([]))
  it("can't grab behind them", () => expect(lastOf(shielded(-14), 'grab')).toBeUndefined())
  it('is nothing for someone pushed off the edge', () => expect(punishesOf(shielded(-12, { me: 90 }))[0].moves).toEqual([]))
  it('was taken if they got them for it', () => {
    const scene = shielded(12, { after: state('Grab', GUARD_UNTIL, 100), theirs: [open('Grabbed', 20, 100)] })
    expect(punishesOf(scene)[0].isTaken).toBe(true)
    expect(missedIn(punishesOf(scene))).toEqual([])
    expect(missedIn(punishesOf(shielded(12)))).toHaveLength(1)
  })
  it("isn't there for a shield they were minus on", () => {
    const scene = shielded(12)
    scene.states![1][0].iasa = 9
    scene.states![1][0].to = 9
    scene.states![1][0].counts.length = 9
    scene.states![1][1] = open('Stand', 9, 100)
    expect(shieldsOf(scene)).toEqual([])
  })
})

describe('how it shows', () => {
  const punish: Punish = { from: 6, who: 'you', free: 14, until: 40, moves: [{ move: 'grab', last: 33 }, { move: 'fAir', last: 20 }] }
  const scene = { ...shielded(12), punishes: [punish] } as Scene
  const tag = (at: number, isPaused = false) => plusTag(scene, at, '-100 -100 200 150', 1, isPaused)
  it('fades on the first frame it is too late', () => {
    expect([14, 33, 34, 39].map((at) => tag(at)!.opacity)).toEqual([1, expect.closeTo(0.4375), 0.35, 0.35])
  })
  it('names it only when paused, and not once it is too late', () => {
    expect([tag(20)?.move, tag(20, true)?.move, tag(34, true)?.move]).toEqual([undefined, 'grab', undefined])
  })
  it('is solid while it is whole, drops on the first tick, and fades from there', () => {
    const shown = [13, 14, 15, 27, 39].map((at) => plusTag({ ...scene, punishes: undefined }, at, '-100 -100 200 150', 1)!.opacity)
    expect(shown.slice(0, 3)).toEqual([1, 1, expect.closeTo(0.7)])
    expect(shown[3]).toBeLessThan(0.7)
    expect(shown[4]).toBeCloseTo(0.35)
  })
  it("doesn't call one or two frames a miss", () => {
    expect(missedIn([{ ...punish, moves: [{ move: 'grab', last: 15 }] }])).toEqual([])
    expect(missedIn([{ ...punish, moves: [{ move: 'grab', last: 16 }] }])).toHaveLength(1)
    expect(punishAt(punish, 21)?.move).toBe('grab')
  })
})

describe('the ground they stand on', () => {
  it('ends where the stage or the platform does', () => {
    expect(groundUnder(3, 0, 0)).toEqual([-87.75, 87.75])
    expect(groundUnder(3, 40, 25)).toEqual([25, 55])
    expect(groundUnder(3, 0, 40)).toBeNull()
    // Those move.
    expect(groundUnder(2, 30, 22)).toBeNull()
  })
})
