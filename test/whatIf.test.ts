import { beforeAll, describe, expect, it } from 'vitest'
import { newTrail, runChatTool, type Reach } from '../electron/main/chat/tools'
import type { Scene } from '../electron/main/preview/scene'
import { motionOf, poseOn, specialsOf } from '../electron/main/preview/specials'
import { describeTries, ghostOf, tryMove, tryMoves } from '../electron/main/preview/whatIf'
import { canDraw, markFrom } from '../src/components/preview/marks'
import { isMove, isSpecial, movesFor } from '../src/components/preview/tries'
import { exchange } from './clip'

let scene: Scene
beforeAll(async () => {
  // The outlines come from a download, so here everyone is a block about as big as they are.
  scene = await exchange()
  scene.outlines = ['M450 500L550 500L550 320L450 320Z']
  for (const f of scene.frames) for (const p of f.sprites) Object.assign(p, { o: 0, t: `translate(${p.x} ${p.y}) scale(1 1) scale(.1 -.1) translate(-500 -500)` })
})

/** Every move in the clip that hit, or that finished without hitting anything. */
const real = () =>
  scene.states!.flatMap((states, side) =>
    states.flatMap((s) => (isMove(s.name) && s.from > 0 && s.to < scene.frames.length ? [{ who: side ? ('them' as const) : ('you' as const), move: s.name, from: s.from, hit: s.connected?.[0]?.[0] }] : [])),
  )

describe('trying moves', () => {
  it('says the moves that really hit do, within a frame', () => {
    const hits = real().filter((r) => r.hit !== undefined)
    expect(hits.length).toBeGreaterThan(1)
    for (const { who, move, from, hit } of hits) {
      const t = tryMove(scene, who, move, from)
      expect(['hits', 'close'], `${who} ${move} on ${from + 1}`).toContain(t.verdict)
      expect(Math.abs(t.on - hit!)).toBeLessThanOrEqual(1)
    }
  })

  it('only tries what they could have pressed', () => {
    const { move, from } = real().find((r) => r.who === 'you')!
    const { rows } = tryMoves(scene, 'you', from - 1, from + 3, [move])
    // Free up to the frame they pressed it, and in it after that.
    expect(rows[0].cells.slice(2)).toEqual([null, null, null])
    expect(canDraw(scene, { does: 'try', who: 'you', move, at: from })).toBe(true)
    expect(canDraw(scene, { does: 'try', who: 'you', move, at: from + 3 })).toBe(false)
  })

  describe('from a walk', () => {
    /** You walk right at 1.5 a frame until frame 10, with them behind you. */
    const walking = (name: string, faces: 1 | -1 = 1) => {
      const s = structuredClone(scene)
      const long = s.frames.length
      const open = (n: string, from: number, to: number) => ({ name: n, kind: 'open' as const, from, to, counts: Array.from({ length: to - from }, (_, i) => i + 1) })
      s.states = [[open('Stand', 0, 5), open(name, 5, long)], [open('Stand', 0, long)]] as typeof s.states
      s.frames.forEach((f, i) => {
        for (const p of f.sprites) {
          const x = p.you ? -20 + 1.5 * Math.min(i, 10) : -20
          Object.assign(p, { x, y: 0, invul: undefined, shield: undefined, t: `translate(${x} 0) scale(${p.you ? faces : 1} 1) scale(.1 -.1) translate(-500 -500)` })
        }
      })
      return s
    }

    it('can start any grounded move', () => {
      const { rows } = tryMoves(walking('Walk'), 'you', 10, 10)
      expect(rows.map((r) => r.move)).toEqual(expect.arrayContaining(['jab', 'fTilt', 'upTilt', 'dTilt', 'fSmash', 'upSmash', 'dSmash', 'neutralB', 'sideB', 'upB']))
      expect(rows.map((r) => r.move)).not.toContain('fAir')
      expect(tryMoves(walking('Run'), 'you', 10, 10).rows).toEqual([])
    })

    it('slides to a stop', async () => {
      const s = walking('Walk')
      const ghost = await ghostOf(s, { load: async () => new Map() }, 'you', 'fTilt', 10)
      const at = ghost.frames.map((f) => Number(/translate\((\S+)/.exec(f.t)![1]))
      // 1.5 a frame, less 0.06 every frame, from where he was the frame before.
      expect(at[0]).toBeCloseTo(-20 + 1.5 * 9 + 1.44, 5)
      expect(at[3] - at[2]).toBeCloseTo(1.26, 5)
    })

    it('turns around for an fSmash, and for nothing else', () => {
      const tries = tryMoves(walking('Walk'), 'you', 10, 10, ['fSmash', 'fTilt'])
      expect(tries.rows[0].cells[0]).toMatchObject({ verdict: 'hits', isTurned: true })
      expect(tries.rows[1].cells[0]).toMatchObject({ verdict: 'misses' })
      expect(tries.rows[1].cells[0]).not.toHaveProperty('isTurned')
      expect(describeTries(tries)).toContain('turned around with the C-stick')
    })

    it('goes the new way out of a turn', async () => {
      // Still drawn facing right on the first frames of it.
      const s = walking('Turn')
      const ghost = await ghostOf(s, { load: async () => new Map() }, 'you', 'fTilt', 10)
      expect(ghost.frames[0].t).toMatch(/scale\(-/)
    })
  })

  it('knows how a shieldbreaker moves Marth in the air', () => {
    // From a replay: falling stops dead, and he keeps 80% of his speed.
    const falling = { inAir: true, vx: -0.8, vy: -0.18, isAgain: false }
    const [x, y] = motionOf(9, 'neutralB', falling, 8)!
    expect(x).toBeCloseTo(-4.4, 1)
    expect(y).toBeCloseTo(-3.06, 1)
    expect(motionOf(9, 'neutralB', { ...falling, vy: 0.9 }, 3)![1]).toBeCloseTo(2.19, 1)
    const breaker = specialsOf(9).find((s) => s.name === 'neutralB' && s.where === 'air')!
    expect([1, 11, 12].map((n) => poseOn(breaker, n))).toEqual([{ action: 345, animFrame: 1 }, { action: 345, animFrame: 11 }, { action: 347, animFrame: 1 }])
  })

  it('only tries the specials it knows the way of', () => {
    expect(movesFor(9)).toEqual(expect.arrayContaining(['neutralB', 'sideB', 'upB']))
    expect(movesFor(9)).not.toContain('downB')
    expect(movesFor(12).some(isSpecial)).toBe(false)
  })

  it('puts it in words, with frames from 1', () => {
    const cell = (verdict: 'hits' | 'misses', on: number, isBarely?: true) => ({ verdict, on, ...(isBarely && { isBarely }) })
    expect(describeTries({ who: 'you', from: 9, rows: [{ move: 'bAir', cells: [null, cell('misses', 14), cell('hits', 16, true), cell('hits', 17), cell('hits', 18)] }] })).toBe(
      "bAir: pressed on 10 couldn't, still in something; pressed on 11 misses; pressed on 12 barely hits, on 17; pressed on 13-14 hits, on 18-19",
    )
  })

  it('has what to draw, from the press to where it lands', async () => {
    const { move, from } = real().find((r) => r.who === 'you' && r.hit !== undefined)!
    const g = await ghostOf(scene, { load: async (_c, names) => new Map([...names].map((n) => [n, Array.from({ length: 90 }, (_, i) => `M${i}`)])) }, 'you', move, from)
    expect(g.frames).toHaveLength(g.on - from + 1)
    expect(g.outlines[g.frames.at(-1)!.o]).toBeDefined()
    expect(g.frames.at(-1)!.hitboxes.length).toBeGreaterThan(0)
  })

  it('is something words can point at', () => {
    expect(markFrom('try fAir 212')).toEqual({ does: 'try', who: 'you', move: 'fAir', at: 211 })
    expect(markFrom('try them upsmash 9')).toEqual({ does: 'try', who: 'them', move: 'upSmash', at: 8 })
    expect(markFrom('try grab 9')).toBeNull()
  })

  it('is a tool that keeps its chart, and says when there was nothing to press', async () => {
    const trail = newTrail()
    const at = { scene, level: 'clip' as const, reach: {} as Reach, trail }
    const { from } = real().find((r) => r.who === 'you')!
    await runChatTool('try_moves', { from: from + 1, to: from + 1 }, at)
    expect(trail.tried).toMatchObject({ who: 'you', from })
    await expect(runChatTool('try_moves', { from: from + 3, to: from + 4 }, at)).rejects.toThrow(/still in something/)
  })
})
