import { describe, expect, it } from 'vitest'
import { openingsIn } from '../electron/main/games/openings'
import { dotsOf, floorOf, ghostAt, mapView, openerOf, partOfOpening } from '../src/components/preview/openings'
import type { Opening, Scene } from '../src/vite-env'

const YOU = 1
const THEM = 2
const STAND = 0x0e
const HURT = 0x4b
const FD = 32

type Post = { actionStateId: number; positionX: number; positionY: number }
const stand = (positionX: number, positionY = 0): Post => ({ actionStateId: STAND, positionX, positionY })
const frames = (n: number, at: (frame: number) => [Post, Post]) =>
  Object.fromEntries(Array.from({ length: n }, (_, f) => [f, { players: { [YOU]: { post: at(f)[0] }, [THEM]: { post: at(f)[1] } } }])) as never
const hit = (startFrame: number, playerIndex: number, more = {}) => ({ startFrame, endFrame: startFrame + 60, playerIndex, startPercent: 10, currentPercent: 32.4, endPercent: 32.4, didKill: false, ...more })

describe('openings', () => {
  const game = frames(400, (f) => (f >= 100 && f < 160 ? [{ ...stand(-20), actionStateId: HURT }, stand(5)] : [stand(-20), stand(f < 200 ? 5 : 40)]))
  it('is where whoever got hit was, counted the way the player counts', () => {
    expect(openingsIn(game, [hit(100, YOU), hit(250, THEM, { didKill: true })], FD, YOU, THEM).openings).toEqual([
      { frame: 139, until: 199, who: 'them', x: -20, y: 0, damage: 22, isStock: false },
      { frame: 289, until: 349, who: 'you', x: 40, y: 0, damage: 22, isStock: true },
    ])
  })
  it('leaves out hits when it was not neutral anymore', () => {
    expect(openingsIn(game, [hit(150, YOU)], FD, YOU, THEM).openings).toEqual([])
    const offstage = frames(200, () => [stand(-120, -20), stand(5)])
    expect(openingsIn(offstage, [hit(100, YOU)], FD, YOU, THEM)).toEqual({ openings: [], stood: [] })
  })
  it('only counts the time you were there in neutral', () => {
    const [[x, count]] = openingsIn(game, [], FD, YOU, THEM).stood
    // 100 frames, then 60 of being hit, then 240, and the first 29 of each stretch are getting back to it.
    expect([x, count]).toEqual([-20, 100 - 29 + (240 - 29)])
  })
})

const opening = (x: number, more: Partial<Opening> = {}): Opening => ({ frame: 100, until: 200, who: 'them', x, y: 0, damage: 20, isStock: false, ...more })

describe('the map', () => {
  it('puts openings in the same place in one dot, but never yours with theirs', () => {
    const dots = dotsOf([opening(0, { frame: 300 }), opening(4, { isStock: true }), opening(2, { who: 'you' }), opening(60)])
    expect(dots.map((d) => [d.who, d.openings.length, d.isStock]).sort()).toEqual([['them', 1, false], ['them', 2, true], ['you', 1, false]])
    expect(dots.find((d) => d.openings.length === 2)!.openings.map((o) => o.frame)).toEqual([100, 300])
  })
  it('never draws one inside the stage or over another', () => {
    const dots = dotsOf([0, 12, 24, 13].map((x, i) => opening(x, { damage: 10 + i * 30, who: i % 2 ? 'you' : 'them' })))
    for (const d of dots) expect(d.y - d.r).toBeGreaterThan(0)
    dots.forEach((a, i) => dots.slice(i + 1).forEach((b) => expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThan(a.r + b.r - 0.1)))
  })
  it('makes the floor brightest where you were the most', () => {
    const floor = new Map(floorOf([[0, 10], [2, 80], [40, 5]], 2))
    expect(floor.get(2)).toBe(1)
    expect(floor.get(40)!).toBeLessThan(0.3)
  })
  it('has all of the stage in it, whatever shape the window is', () => {
    for (const aspect of [1, 1.4, 2.2]) {
      const [left, , width] = mapView(FD, aspect).split(' ').map(Number)
      expect(-left).toBeGreaterThan(95)
      expect(width).toBeCloseTo(-left * 2)
    }
  })
})

describe('the ghost', () => {
  it('waits on the hit, then goes on, then is over', () => {
    const at = (passed: number) => ghostAt(opening(0), 1000, passed)
    expect(at(0)).toEqual({ at: 34, burst: null, isOver: false })
    expect(at(66)).toEqual({ at: 100, burst: 0, isOver: false })
    expect(at(91).at).toBe(100)
    expect(at(93).at).toBe(101)
    expect(at(150)).toMatchObject({ at: 142, isOver: false })
    expect(at(169).isOver).toBe(true)
  })
  it('stays inside the game', () => {
    expect(ghostAt(opening(0, { frame: 10 }), 1000, 0).at).toBe(0)
    expect(ghostAt(opening(0), 120, 150).at).toBe(119)
    expect(partOfOpening(opening(0), 150)).toEqual({ from: 34, to: 150 })
  })
  it('knows what it was opened with, also when it was a laser', () => {
    const state = (name: string, from: number, to: number) => ({ name, from, to, kind: 'move', counts: [] })
    const scene = { states: [[], [state('Laser', 60, 90), state('Dash attack', 95, 110)]] } as unknown as Scene
    expect(openerOf(scene, opening(0))).toBe('Dash attack')
    expect(openerOf(scene, opening(0, { frame: 93 }))).toBe('Laser')
    expect(openerOf(scene, opening(0, { who: 'you' }))).toBeNull()
  })
})
