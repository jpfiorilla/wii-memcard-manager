import { beforeAll, describe, expect, it } from 'vitest'
import type { Scene } from '../electron/main/preview/scene'
import { topOf } from '../electron/main/preview/ruler'
import { cameraWith, canDraw, drawingsFor, inBodies, markFrom, partFor, type Drawing, type Mark } from '../src/components/preview/marks'
import { exchange } from './clip'

let scene: Scene
beforeAll(async () => {
  scene = { ...(await exchange()), ruler: { name: 'Marth', outline: 'M0 0', t: '', height: 20 } }
})
const draw = (text: string) => drawingsFor(scene, markFrom(text)!)
const at = (who: boolean, frame: number) => scene.frames[frame - 1].sprites.find((s) => s.you === who)!

describe('what words can point at', () => {
  it('is only what the app knows how to draw', () => {
    expect(markFrom('Gap up 61')).toEqual({ does: 'gap', way: 'up', at: 60 })
    expect(markFrom('path both 90-109')).toEqual({ does: 'path', who: 'both', from: 89, to: 109 })
    expect(markFrom('spot left ledge')).toEqual({ does: 'spot', place: 'left ledge' })
    for (const no of ['https://example.com', 'height 61', 'spot 3 4', 'gap 61']) expect(markFrom(no)).toBeNull()
  })

  it('has to be in the clip', () => {
    const can = (text: string) => canDraw(scene, markFrom(text) as Mark)
    expect(can('gap up 113')).toBe(true)
    expect(can('gap across 9000')).toBe(false)
    expect(can('height you 0')).toBe(false)
    expect(can('path you 50-40')).toBe(false)
    expect(can('path you 200-9000')).toBe(false)
    expect(can('spot top platform')).toBe(true)
    // Final Destination has none.
    expect(canDraw({ ...scene, stage: 32 }, markFrom('spot top platform')!)).toBe(false)
  })

  it('is drawn where they were', () => {
    expect(draw('height them 60').filter((d) => d.is === 'line')).toEqual([{ is: 'line', y: at(false, 60).y, who: 'them', label: 'Them' }])
    const [path] = draw('path you 40-60') as Extract<Drawing, { is: 'path' }>[]
    expect(path.points).toHaveLength(21)
    expect(path.points[0][0]).toBe(at(true, 40).x)
  })

  it('points at players over their heads, without the labels running into each other', () => {
    const both = draw('at both 60') as Extract<Drawing, { is: 'player' }>[]
    expect(both.map((d) => d.at)).toEqual([[at(true, 60).x, at(true, 60).y], [at(false, 60).x, at(false, 60).y]])
    for (let n = 1; n <= scene.frames.length; n++) {
      const [a, b] = draw(`at both ${n}`) as Extract<Drawing, { is: 'player' }>[]
      expect(Math.abs(a.at[0] - b.at[0]) >= 16 || Math.abs(a.top - b.top) >= 11.9).toBe(true)
    }
  })

  it('measures how far apart they were, either way', () => {
    for (let n = 1; n <= scene.frames.length; n++) {
      const you = at(true, n)
      const them = at(false, n)
      const up = draw(`gap up ${n}`).find((d) => d.is === 'ruler')!
      const across = draw(`gap across ${n}`).find((d) => d.is === 'ruler')!
      expect(up.to[1] - up.from[1]).toBeCloseTo(Math.abs(you.y - them.y))
      expect(across.to[0] - across.from[0]).toBeCloseTo(Math.abs(you.x - them.x))
    }
  })

  it('has an angle for every hit that sent someone', () => {
    const hits = scene.states!.flatMap((side) => side.filter((s) => s.kind === 'hitstun' && s.from > 0 && s.counts[0] === 0))
    expect(hits.length).toBeGreaterThan(0)
    // One of them lands straight out of hitlag, so it never went anywhere.
    const went = hits.filter((s) => s.counts.some((n) => n > 0))
    expect(went.length).toBe(hits.length - 1)
    for (const s of hits) expect(draw(`launch ${s.from + 1}`)[0]?.is).toBe(went.includes(s) ? 'protractor' : undefined)
  })
})

describe('while it plays', () => {
  const during = (text: string, frame: number) => drawingsFor(scene, markFrom(text)!, frame - 1)
  const plays = (text: string) => partFor(scene, markFrom(text)!, 11)

  it('starts before the moment and ends on it', () => {
    expect(plays('gap up 100')).toEqual({ from: 59, to: 100 })
    expect(plays('gap up 5')).toEqual({ from: 0, to: 5 })
    expect(plays('path you 40-60')).toEqual({ from: 39, to: 60 })
    expect(plays('spot top platform')).toEqual({ from: 11, to: 12 })
  })

  it('moves with them up to the moment, then stays', () => {
    const up = (n: number) => during('gap up 100', n).find((d) => d.is === 'ruler')!
    for (const n of [70, 90, 100]) expect(up(n).to[1] - up(n).from[1]).toBeCloseTo(Math.abs(at(true, n).y - at(false, n).y))
    expect(during('gap up 100', 120)).toEqual(during('gap up 100', 100))
    // The ruler itself doesn't slide around.
    expect(new Set([70, 90, 100].map((n) => up(n).from[0])).size).toBe(1)
  })

  it('draws a path behind them, never ahead', () => {
    const path = (n: number) => (during('path you 40-60', n)[0] as Extract<Drawing, { is: 'path' }> | undefined)?.points ?? []
    expect([39, 40, 45, 60, 80].map((n) => path(n).length)).toEqual([0, 0, 6, 21, 21])
    expect(path(45).at(-1)![0]).toBe(at(true, 45).x)
  })

  it('brings out the protractor on the hit, and then the line', () => {
    const hit = scene.states!.flatMap((side) => side.filter((s) => s.kind === 'hitstun' && s.from > 0 && s.counts[0] === 0))[0]
    const text = `launch ${hit.from + 1}`
    const { from, to } = plays(text)
    expect(from).toBeLessThan(hit.from)
    expect(during(text, hit.from)).toEqual([])
    const done = Array.from({ length: to - hit.from }, (_, i) => (during(text, hit.from + 1 + i)[0] as Extract<Drawing, { is: 'protractor' }>).done)
    expect(done[0]).toBe(0)
    expect(done.at(-1)).toBe(1)
    expect(done).toEqual([...done].sort((a, b) => a - b))
  })
})

it('says distances in characters', () => {
  const say = (n: number) => inBodies(n * 20, 20, 'Marth')
  expect([1, 1.35, 1.95, 3.5, 0.5, 0.05].map(say)).toEqual(['1 Marth', '1⅓ Marths', '2 Marths', '3½ Marths', '½ of a Marth', 'Right there'])
})

it('finds the top of an outline, however it was written', () => {
  expect(topOf('M500 500 L500 300z')).toBe(300)
  expect(topOf('m500 500 0-200 10 50zm0-250v10')).toBe(250)
  expect(topOf('M500 500a5 5 0 0110-120l2 3')).toBe(380)
  expect(topOf('M500 500c1 2 3 4 5-6s1 1 1-30')).toBe(464)
})

it('only pulls the camera back when something drawn is outside it', () => {
  expect(cameraWith('-80 -90 165 106', [{ is: 'line', y: 40, who: 'you', label: 'You' }])).toBe('-80 -90 165 106')
  const [x, y, w, h] = cameraWith('-80 -90 160 100', [{ is: 'spot', at: [120, 0], label: 'Here' }]).split(' ').map(Number)
  expect(x + w).toBeGreaterThanOrEqual(130)
  expect(w / h).toBeCloseTo(1.6)
  expect(y).toBeLessThanOrEqual(-90)
})
