/**
 * What we say Melee does, against its code: github.com/doldecomp/melee. Each test names the function it's from. The numbers
 * in the code are on the disc, so those are measured in replays. docs/engine-audit.md has all of it.
 */
import { describe, expect, it } from 'vitest'
import { slowed, sidewaysJump } from '../electron/main/preview/engine'
import type { FrameState } from '../electron/main/preview/frameStates'
import type { ControllerInput } from '../electron/main/preview/inputs'
import { lCancelOff } from '../electron/main/preview/lCancels'
import data from '../electron/main/preview/outOfShield.json'
import { AIR, aheadAt } from '../src/components/preview/hitstun'
import type { Scene } from '../src/vite-env'

const [FOX, MARTH, SHEIK] = [2, 9, 19]

describe('sliding on the ground (ft_80084F3C)', () => {
  it('slows down twice as fast above walk speed', () => {
    // Marth walks at 1.6 and has 0.06 of friction.
    expect(slowed(MARTH, 2)).toBeCloseTo(1.88)
    expect(slowed(MARTH, 1.6)).toBeCloseTo(1.54)
    expect(slowed(MARTH, 1)).toBeCloseTo(0.94)
  })
  it('stops, and is the same both ways', () => {
    expect(slowed(MARTH, 0.05)).toBe(0)
    expect(slowed(FOX, -2)).toBeCloseTo(-1.84)
  })
})

describe('jumping sideways (ftCo_800CB110)', () => {
  it('starts at a speed of its own for each character, even over their top speed in the air', () => {
    expect(sidewaysJump(MARTH)[0]).toBe(1)
    expect(sidewaysJump(SHEIK)[0]).toBe(0.8)
  })
  it('goes to their top speed from there', () => {
    expect(sidewaysJump(MARTH, 60).at(-1)).toBeCloseTo(0.9)
    expect(sidewaysJump(FOX, 60).at(-1)).toBeCloseTo(0.83)
  })
})

describe('light presses (Fighter_procInput)', () => {
  it('have to be over 30%, not on it', () => {
    const state = (name: string, from: number, to: number): FrameState => ({ name, from, to, kind: 'move', counts: [] })
    const off = (trigger: number) => lCancelOff(state('fAir', 10, 40), state('fAir land', 40, 55), Array.from({ length: 60 }, (_, i): ControllerInput => [0, 0, 0, 0, 0, i === 38 ? trigger : 0]), () => false)
    expect(off(42)).toBeNull()
    expect(off(43)).toBe(0)
  })
})

describe('DI (ftCo_8008E5A4)', () => {
  const FROM = 10
  /** Sheik, sent from frame 10. A throw has no hitlag, so the count is only at 0 on its first frame. */
  const sent = (lag: number, inputs: Record<number, [number, number]>): Scene => {
    let [x, y, vx, vy, falling] = [0, 20, 1.5, 2.6, -0.12]
    const go = FROM + lag
    const frames = Array.from({ length: 70 }, (_, k) => {
      if (k > go) {
        const speed = Math.hypot(vx, vy)
        ;[vx, vy] = [(vx * (speed - 0.051)) / speed, (vy * (speed - 0.051)) / speed]
        falling = Math.max(falling - 0.12, -2.13)
        ;[x, y] = [x + vx, y + vy + falling]
      }
      const [sx, sy] = inputs[k] ?? [0, 0]
      return { sprites: [{ o: 0, t: `translate(${x} ${y}) scale(1 1)`, you: false, x, y }], percents: [0, 0], inputs: [null, [0, sx, sy, 0, 0, 0]] }
    })
    const counts = [...Array(lag || 1).fill(0), ...Array.from({ length: 40 }, (_, i) => i + 1)]
    return { stage: 31, hmn: MARTH, cpu: SHEIK, hmnCostume: 0, cpuCostume: 0, outlines: [''], frames, states: [[], [{ from: FROM, to: FROM + counts.length, name: 'Hitstun', kind: 'hitstun', counts, length: 41 }]] } as unknown as Scene
  }
  const heldIn = (scene: Scene) => aheadAt(scene, FROM + 8)[0].held!.stick

  it('is read on the last frame of hitlag', () => expect(heldIn(sent(5, { 13: [80, 0], 14: [0, 80], 15: [-80, 0] }))).toEqual([0, 80]))
  it('is read on the frame before they leave a throw', () => expect(heldIn(sent(0, { 8: [80, 0], 9: [0, 80], 10: [-80, 0], 11: [80, 0] }))).toEqual([0, 80]))
  it('ignores each way of the stick on its own up to 28%', () => {
    expect(heldIn(sent(5, { 14: [20, 70] }))).toEqual([0, 70])
    expect(heldIn(sent(5, { 14: [22, -22] }))).toEqual([0, 0])
    expect(heldIn(sent(5, { 14: [23, -23] }))).toEqual([23, -23])
  })
})

it('has one set of numbers for falling', () => {
  const jumps = data.jumps as unknown as Record<string, number[]>
  AIR.forEach(([gravity, fallSpeed], ckind) => expect([ckind, gravity, fallSpeed]).toEqual([ckind, jumps[ckind][2], jumps[ckind][3]]))
})
