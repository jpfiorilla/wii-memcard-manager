import { describe, expect, it } from 'vitest'
import { aheadAt, hitstunLeft, launchesOf, reachOf, smokeAt } from '../src/components/preview/hitstun'
import type { FrameState, Scene } from '../src/vite-env'

const PEACH = 12
const LAG = 5
const HIT = 10
const START = HIT + LAG

/** Peach, hit on frame 10 with 5 frames of hitlag and sent at an angle, moving the way the game would. */
function clip({ angle = 60, stick = [0, 0], length = 40, off = 0, counted = length }: { angle?: number; stick?: [number, number]; length?: number; off?: number; counted?: number } = {}): Scene {
  const to = START + counted - 1
  const at = (x: number, y: number) => ({ o: 0, t: `translate(${x} ${y}) scale(1 1)`, you: false, x, y })
  const frames = Array.from({ length: HIT + LAG }, () => ({ sprites: [at(0, 10)], percents: [0, 0], inputs: [null, [0, ...stick, 0, 0, 0]] }))
  let [x, y, falling] = [0, 10, 0]
  let [vx, vy] = [Math.cos((angle * Math.PI) / 180) * 3, Math.sin((angle * Math.PI) / 180) * 3]
  for (let i = 0; i < 80; i++) {
    frames.push({ ...frames[0], sprites: [at(x + (i > 30 ? off : 0), y)] })
    falling = Math.max(falling - 0.08, -1.5)
    x += vx
    y += vy + falling
    const speed = Math.hypot(vx, vy)
    vx *= Math.max(0, speed - 0.051) / speed
    vy *= Math.max(0, speed - 0.051) / speed
  }
  const stun: FrameState = { from: HIT, to, name: 'Hitstun', kind: 'hitstun', counts: [...Array(LAG).fill(0), ...Array.from({ length: counted - 1 }, (_, i) => i + 1)], length }
  const after: FrameState = { from: to, to: frames.length, name: counted < length ? 'Tech' : 'Tumble', kind: 'open', counts: [] }
  return { stage: 31, hmn: 9, cpu: PEACH, hmnCostume: 0, cpuCostume: 0, outlines: [''], frames, states: [[], [stun, after]] } as unknown as Scene
}

describe('how much is left', () => {
  const [stun] = clip().states![1]
  it('is all of it in hitlag, and runs out', () => {
    expect(hitstunLeft(stun, HIT)).toBe(1)
    expect(hitstunLeft(stun, START + 19)).toBe(0.5)
    expect(hitstunLeft(stun, stun.to - 1)).toBeCloseTo(1 / 40)
  })
  it('is nothing when they are doing something else', () => expect(hitstunLeft(clip().states![1][1], 60)).toBe(0))
})

it('only hits that send someone leave smoke, and it goes away', () => {
  const sent = clip()
  expect(smokeAt(sent, START)).toEqual([])
  expect(smokeAt(sent, START + 20).length).toBe(10)
  expect(smokeAt(sent, 94)).toEqual([])
  expect(launchesOf(clip({ length: 20 }))).toEqual([])
})

describe('where they go from here', () => {
  it('ends on the first frame they can act', () => {
    const [ahead] = aheadAt(clip(), HIT + 1)
    expect(ahead.label).toBe('Can act 55')
    expect(ahead.path).toHaveLength(40)
    expect(ahead.tens).toHaveLength(3)
    expect(aheadAt(clip(), 54)).toEqual([])
  })
  it("stops where it really stopped, and says what they did", () => expect(aheadAt(clip({ counted: 25 }), START)[0].label).toBe('Tech 40'))
})

describe('the DI range', () => {
  const direction = (way: [number, number][]) => (Math.atan2(way[1][1] - way[0][1] + 0.08, way[1][0] - way[0][0]) * 180) / Math.PI
  it('goes 18 degrees each way', () => {
    const { range } = aheadAt(clip(), START)[0]
    expect(direction(range![0])).toBeCloseTo(42, 0)
    expect(direction(range!.at(-1)!)).toBeCloseTo(78, 0)
  })
  it('knows how much they already DI\'d', () => {
    // Straight across, all the way: they're already at one end of it.
    const stick: [number, number] = [Math.round(80 * Math.cos((132 * Math.PI) / 180)), Math.round(80 * Math.sin((132 * Math.PI) / 180))]
    const { range } = aheadAt(clip({ angle: 60, stick }), START)[0]
    expect(direction(range![0])).toBeCloseTo(24, 0)
    expect(direction(range!.at(-1)!)).toBeCloseTo(60, 0)
  })
  it("isn't shown when something got in the way", () => expect(aheadAt(clip({ off: 20 }), START)[0].range).toBeNull())
})

it('finds how low and high an outline reaches, turned or not', () => {
  const box = 'm450 400h100v100h-100'
  expect(reachOf(box, 'translate(5 20) scale(1 1) scale(.1 -.1) translate(-500 -500)')).toEqual([20, 30])
  const [bottom, top] = reachOf(box, 'translate(5 20) rotate(90 0 8) scale(1 1) scale(.1 -.1) translate(-500 -500)')!
  expect([bottom, top].map(Math.round)).toEqual([23, 33])
  // Curves, arcs with their flags run together, and closing, which goes back to where it started.
  expect(reachOf('M450 400c0 0 0 0 100 0a5 5 0 01.5 100s0 0-100 0zv50', 'translate(5 20) scale(1 1)')).toEqual([20, 30])
  expect(reachOf('', 'translate(5 20) scale(1 1)')).toBeNull()
})
