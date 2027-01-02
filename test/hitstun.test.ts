import { describe, expect, it } from 'vitest'
import { camerasWithRoom, cameraFor } from '../src/components/preview/camera'
import { aheadAt, launchesOf, roomWhilePlaying, sentAt, stunLeft } from '../src/components/preview/hitstun'
import { reachOf } from '../src/components/preview/outline'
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
  let [x, y, falling] = [0, 10, -0.08]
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
    expect(stunLeft(stun, HIT)).toEqual({ stun: 'hitstun', left: 1 })
    expect(stunLeft(stun, START + 19)?.left).toBe(0.5)
    expect(stunLeft(stun, stun.to - 1)?.left).toBeCloseTo(1 / 40)
  })
  it('is nothing when they are doing something else', () => expect(stunLeft(clip().states![1][1], 60)).toBeNull())
})

describe('where they go from here', () => {
  it('ends on the first frame they can act', () => {
    const [ahead] = aheadAt(clip(), HIT + 1)
    expect(ahead.path).toHaveLength(40)
    expect(ahead.tens).toHaveLength(3)
    expect(aheadAt(clip(), 54)).toEqual([])
  })
  it('is there for a hit that is too light to tumble, if it put them in the air', () => {
    const [ahead] = aheadAt(clip({ length: 26 }), HIT + 1)
    expect(ahead.path).toHaveLength(26)
    expect(ahead.range).not.toBeNull()
    const grounded = clip({ length: 26 })
    grounded.frames.forEach((f) => Object.assign(f.sprites[0], { y: 0 }))
    expect(aheadAt(grounded, HIT + 1)).toEqual([])
  })
  it('shows them lying where they hit the floor, or in the air when they did something first', () => {
    const scene = clip()
    const [stun] = scene.states![1]
    expect(aheadAt(scene, START)[0].isDown).toBe(false)
    // Two frames after it.
    scene.states![1][0] = { ...stun, down: { at: stun.to + 2, o: 7, t: 'scale(1 1)' } }
    const [{ then, isDown, path, tens }] = aheadAt(scene, START)
    const there = scene.frames[stun.to + 2].sprites[0]
    expect(isDown).toBe(true)
    expect(then).toEqual({ o: 7, t: `translate(${there.x} ${there.y}) scale(1 1)`, x: there.x, y: there.y })
    expect(path).toHaveLength(42)
    expect(tens).toHaveLength(3)
  })
  it('stops where it really stopped', () => expect(aheadAt(clip({ counted: 25 }), START)[0].path).toHaveLength(25))
})

describe('the DI range', () => {
  const direction = (way: [number, number][]) => (Math.atan2(way[1][1] - way[0][1] + 0.16, way[1][0] - way[0][0]) * 180) / Math.PI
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
  it('says what they held on the last frame of hitlag, and which way it sends without it', () => {
    const scene = clip({ stick: [0, 0] })
    scene.frames = scene.frames.map((f, i) => ({ ...f, inputs: [null, [0, i === START - 1 ? 0 : 80, i === START - 1 ? 70 : 0, 0, 0, 0]] }) as typeof f)
    expect(aheadAt(scene, START + 3)[0].held!.stick).toEqual([0, 70])
    // Hardly touching it counts for nothing.
    const { held } = aheadAt(clip({ stick: [10, 5] }), START)[0]
    expect(held!.stick).toEqual([0, 0])
    expect(held!.plain).toBeCloseTo(60, 0)
  })
  it('is there when they jump or get hit again as soon as they can act', () => {
    const scene = clip()
    const next = scene.frames[START + 39].sprites[0]
    Object.assign(next, { x: next.x + 4, y: next.y + 6 })
    expect(aheadAt(scene, START)[0].range).not.toBeNull()
  })
  it('is there for a long launch at top falling speed, as the game had it', () => {
    // Marth's upTilt on Sheik: how fast it sent her on the first frame she moved, without gravity.
    const SHEIK = 19
    const scene = { ...clip({ length: 50 }), cpu: SHEIK }
    let [x, y, vx, vy, falling] = [-39.278, 30.506, 0.981, 3.638, -0.12]
    for (let k = START; k < START + 50; k++) {
      scene.frames[k] = { ...scene.frames[k], sprites: [{ ...scene.frames[k].sprites[0], x, y }] }
      const speed = Math.hypot(vx, vy)
      ;[vx, vy] = [(vx * (speed - 0.051)) / speed, (vy * (speed - 0.051)) / speed]
      falling = Math.max(falling - 0.12, -2.13)
      ;[x, y] = [x + vx, y + vy + falling]
    }
    // Where she was in the replay 48 frames later.
    expect(scene.frames[START + 48].sprites[0].x).toBeCloseTo(-7.808, 1)
    expect(scene.frames[START + 48].sprites[0].y).toBeCloseTo(60.836, 1)
    expect(aheadAt(scene, START)[0].range).not.toBeNull()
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

describe('shieldstun', () => {
  /** Hit on 10 with 5 frames of hitlag, then 6 of shieldstun, sliding back this far each frame. */
  const shielded = (slide: number, length: number | undefined = 6) => {
    const scene = clip()
    const stun: FrameState = { from: HIT, to: START + 6, name: 'Shieldstun', kind: 'shieldstun', counts: [0, 0, 0, 0, 0, 1, 2, 3, 4, 5, 6], ...(length && { length }) }
    scene.frames.forEach((f, i) => Object.assign(f.sprites[0], { x: slide * Math.max(0, Math.min(6, i - START)), y: 0 }))
    scene.states = [[], [stun, { ...stun, from: stun.to, to: 90, name: 'Shield', kind: 'open' }]]
    return scene
  }
  it('drains too, and there is still some left on its last frame', () => {
    const [stun] = shielded(1).states![1]
    expect(stunLeft(stun, HIT)).toEqual({ stun: 'shieldstun', left: 1 })
    expect(stunLeft(stun, START + 5)?.left).toBeCloseTo(1 / 7)
  })
  it("goes by when it was over if it doesn't say how long it is", () => {
    const [stun] = shielded(1, 0).states![1]
    expect(stun.length).toBeUndefined()
    expect(stunLeft(stun, START + 5)?.left).toBeCloseTo(1 / 7)
  })
  it('shows how far back it pushes them, and no DI range', () => {
    const [ahead] = aheadAt(shielded(2), HIT)
    expect(ahead.path).toHaveLength(7)
    expect(ahead.path.at(-1)![0]).toBe(12)
    expect(ahead.range).toBeNull()
  })
  it('says nothing when they barely move', () => expect(aheadAt(shielded(0.2), HIT)).toEqual([]))
})

describe('the camera while DI is showing', () => {
  const whole = clip({ length: 40 })
  const scene = { ...whole, frames: whole.frames.slice(0, 70) }
  const usual = cameraFor(scene.frames, 4 / 3)
  const boxes = (list: string[]) => list.map((c) => c.split(' ').map(Number))
  const cameras = boxes(camerasWithRoom(usual, roomWhilePlaying(scene), 4 / 3))
  it('has all of it in the picture from the first frame of the hit', () => {
    const points = sentAt(scene, HIT)[0].range!.flat()
    for (const [x, y, width, height] of cameras.slice(HIT, scene.states![1][0].to)) {
      for (const [px, py] of points) {
        expect(px).toBeGreaterThan(x)
        expect(px).toBeLessThan(x + width)
        expect(-py).toBeGreaterThan(y)
        expect(-py).toBeLessThan(y + height)
      }
    }
  })
  it('never jumps, and keeps its shape', () => {
    cameras.forEach(([, , width, height], i) => {
      expect(width / height).toBeCloseTo(4 / 3, 1)
      if (i) expect(Math.abs(width - cameras[i - 1][2])).toBeLessThan(8)
    })
  })
  it('stays as it was when nobody is sent', () => {
    const quiet = { ...scene, states: [[], []] } as unknown as Scene
    expect(camerasWithRoom(usual, roomWhilePlaying(quiet), 4 / 3)).toEqual(usual)
  })
})
