import { describe, expect, it } from 'vitest'
import { airOf } from '../electron/main/preview/engine'
import { floatSwings } from '../electron/main/preview/hitboxes'
import { REACTION, driftsAt } from '../src/components/preview/drift'
import { alongFloat, around, floatsAt, rangeOf } from '../src/components/preview/float'
import type { Scene } from '../src/vite-env'

const [PEACH, MARTH, DREAM_LAND] = [12, 9, 28]
const air = airOf(PEACH)!
const swings = floatSwings(PEACH)!
const range = (vx = 0, facing = 1) => {
  const shape = rangeOf(swings, alongFloat({ x: 0, y: 0 }, [vx, 0, 0], air), facing)
  const [xs, ys] = [shape.map(([x]) => x), shape.map(([, y]) => y)]
  return { left: Math.min(...xs), right: Math.max(...xs), low: Math.min(...ys), high: Math.max(...ys) }
}

describe("Peach's float", () => {
  it('stays at its height, and what is left of a hit still moves her', () => {
    expect(alongFloat({ x: 0, y: 30 }, [1, 0, 0], air).every((r) => r.high === 30 && r.low === 30)).toBe(true)
    const [, next] = alongFloat({ x: 0, y: 30 }, [0, 0, 0.5], air)
    expect(next.high).toBeCloseTo(30.449)
  })
  it('hits further in front than behind, a bit over her head and below when she lets go', () => {
    const r = range()
    expect(r.right).toBeCloseTo(20, 0)
    expect(r.left).toBeCloseTo(-18.2, 0)
    expect(r.high).toBeCloseTo(17.2, 0)
    expect(r.low).toBeCloseTo(-14.1, 0)
  })
  it('turns around with her, and goes where she drifts', () => {
    expect(range(0, -1).left).toBeCloseTo(-range().right)
    expect(range(1.1).right).toBeGreaterThan(range().right + 7)
    expect(range(1.1).left).toBeGreaterThan(range().left + 7)
  })
  it('is only for her', () => expect(floatSwings(MARTH)).toBeNull())
  it('goes straight across dents', () => {
    expect(around([[0, 0], [4, 0], [4, 4], [2, 1], [0, 4], [2, 2]])).toHaveLength(4)
  })
  const scene = (sprite: object, name = 'Float') =>
    ({ stage: DREAM_LAND, frames: Array.from({ length: 60 }, (_, i) => ({ percents: [0, 0], sprites: [{ x: 0, y: 100, o: -1, t: '', you: false, ...(i >= 20 && sprite) }] })), air: [airOf(MARTH), air], swings: [null, swings], states: [[], [{ name, kind: 'open', from: 0, to: 60, counts: [] }]] }) as unknown as Scene
  it('is there while she floats, and the range until she does something', () => {
    expect(floatsAt(scene({ float: [0, 0, 0, 1] }), 10)).toEqual([])
    expect(floatsAt(scene({ float: [0, 0, 0, 1] }), 40)[0]).toMatchObject({ who: 'them', since: 20, hasBox: true })
    expect(floatsAt(scene({ float: [0, 0, 0, 1] }, 'nAir'), 40)[0].hasBox).toBe(false)
  })
  it('puts the line on the cone while she still has it', () => {
    const cone = (more: object) => driftsAt(scene({ fall: [0, -1, 0, 0], ...more }, 'Fall'), 40)[0]
    expect(cone({}).line).toBeUndefined()
    const line = cone({ hasFloat: true }).line!
    expect(line[REACTION].high).toBe(100)
    expect(line[REACTION].right).toBeCloseTo(cone({}).reach[REACTION].right)
  })
})
