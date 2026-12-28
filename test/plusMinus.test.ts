import { describe, expect, it } from 'vitest'
import { eventsOf } from '../electron/main/chat/events'
import { statesOf } from '../electron/main/preview/frameStates'
import { plusMinusAt, plusOn, plusTag, signed } from '../src/components/preview/plusMinus'
import type { FrameState, Scene } from '../src/vite-env'
import { exchange } from './clip'

const state = (name: string, from: number, to: number, more: Partial<FrameState> = {}): FrameState => ({ name, from, to, kind: 'move', counts: Array.from({ length: to - from }, (_, i) => i + 1), ...more })
/** Stuck in it, with 4 frames of hitlag first. */
const stun = (kind: 'hitstun' | 'shieldstun', from: number, to: number, length: number) =>
  state(kind === 'hitstun' ? 'Hitstun' : 'Shieldstun', from, to, { kind, length, counts: Array.from({ length: to - from }, (_, i) => Math.max(0, i - 3)) })
const open = (name: string, from: number, to: number, more: Partial<FrameState> = {}) => state(name, from, to, { kind: 'open', ...more })
const at = (x: number, y = 0) => ({ x, y, o: -1, t: '' })
const clip = (you: FrameState[], them: FrameState[], x = 40) =>
  ({ stage: 31, frames: Array.from({ length: 100 }, () => ({ sprites: [{ ...at(0), you: true }, { ...at(x), you: false }], percents: [0, 0] })), states: [you, them] }) as unknown as Scene

/** dTilt on shield: 20 is the first frame you can act, and they can on 14. */
const shielded = clip(
  [state('dTilt', 0, 25, { length: 40, iasa: 21 }), open('Stand', 25, 100)],
  [open('Shield', 0, 6), stun('shieldstun', 6, 14, 4), open('Shield', 14, 100)],
)

describe('plus and minus', () => {
  it('is the frames between when each of them can act', () => {
    expect(plusOn(shielded, 6)).toEqual([-6, 6])
    expect(plusOn(shielded, 5)).toBeNull()
  })

  it('holds until one of them can act, then counts down what is left', () => {
    expect([5, 6, 13, 14, 15, 19, 20].map((f) => plusMinusAt(shielded, f)?.[0])).toEqual([undefined, -6, -6, -6, -5, -1, undefined])
  })

  it('counts landing lag, not just the aerial', () => {
    const scene = clip(
      [state('fAir', 0, 10, { length: 33, iasa: 30 }), state('fAir land', 10, 17, { length: 7 }), open('Stand', 17, 100)],
      [open('Stand', 0, 5), stun('hitstun', 5, 40, 32), open('Fall', 40, 100)],
    )
    expect(plusOn(scene, 5)).toEqual([23, -23])
  })

  it('counts a hit that got cut off by the next one as if it had gone on', () => {
    const scene = clip(
      [state('upTilt', 0, 10, { length: 30, iasa: 11 }), state('upTilt', 10, 30, { length: 30 }), open('Stand', 30, 100)],
      [open('Stand', 0, 5), stun('hitstun', 5, 15, 26), stun('hitstun', 15, 60, 42), open('Fall', 60, 100)],
    )
    expect(plusOn(scene, 5)).toEqual([24, -24])
    expect(plusMinusAt(scene, 15)).toEqual(plusOn(scene, 15))
  })

  it('says nothing after a kill', () => {
    const scene = clip([state('fSmash', 0, 40, { length: 40 }), open('Stand', 40, 100)], [open('Stand', 0, 5), stun('hitstun', 5, 30, 80), state('Dead', 30, 100, { kind: 'open' })])
    expect(plusMinusAt(scene, 10)).toBeNull()
  })

  it('knows a real exchange, and tells Claude the same', async () => {
    const scene = await exchange()
    const shield = scene.states![1].find((s) => s.kind === 'shieldstun')!
    const hits = scene.states![1].filter((s) => s.kind === 'hitstun' && s.counts[0] === 0)
    expect(hits.length).toBeGreaterThan(2)
    expect(plusOn(scene, shield.from)).not.toBeNull()
    const said = eventsOf(scene).filter((e) => e.who === 'You').flatMap((e) => /hits on (\d+).* (\S+) on hit/.exec(e.what)?.slice(1) ?? [])
    expect(said.length).toBeGreaterThan(2)
    for (let i = 0; i < said.length; i += 2) expect(said[i + 1]).toBe(signed(plusOn(scene, Number(said[i]) - 1)![0]))
  })
})

describe('over whoever can act first', () => {
  const camera = '-95 -80 190 115'
  it('is one number, in their color', () => {
    expect(plusTag(shielded, 6, camera, 1)).toMatchObject({ who: 'them', text: '+6' })
    expect(plusTag(shielded, 20, camera, 1)).toBeNull()
  })
  it('drains from when they can act until the other can', () => {
    expect([6, 14, 17, 19].map((f) => plusTag(shielded, f, camera, 1)!.left)).toEqual([1, 1, 0.5, 1 / 6])
  })
  it('is nothing when nobody is first', () => {
    const even = clip([state('Jab', 0, 13, { length: 13 }), open('Stand', 13, 100)], [open('Shield', 0, 6), stun('shieldstun', 6, 13, 3), open('Shield', 13, 100)])
    expect(plusOn(even, 6)).toEqual([0, 0])
    expect(plusTag(even, 6, camera, 1)).toBeNull()
  })
  it('goes under someone who has the other right on top of them', () => {
    const under = clip(shielded.states![0], shielded.states![1], 3)
    for (const f of under.frames) f.sprites[0].y = 15
    expect(plusTag(under, 6, camera, 1)!.y).toBeLessThan(0)
  })
})

describe('when they can act', () => {
  const LANDING = 42
  const pose = (ckind: number, action: number, animFrame: number) => ({ ckind, x: 0, y: 0, facing: 1, action, animFrame }) as never
  const landing = (ckind: number) => statesOf(Array.from({ length: 12 }, (_, i) => pose(ckind, LANDING, i + 1)))[0]
  it('takes 4 frames to land, and more for the heavy ones', () => expect([9, 1, 25, 5].map((c) => landing(c).iasa)).toEqual([5, 6, 6, 7]))
  it('takes 26 to get up from a missed tech', () => expect(statesOf(Array.from({ length: 30 }, (_, i) => pose(9, 183, i + 1)))[0]).toMatchObject({ name: 'Knockdown', iasa: 27 }))
})
