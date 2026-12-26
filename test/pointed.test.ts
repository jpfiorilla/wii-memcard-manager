import { beforeAll, describe, expect, it } from 'vitest'
import { unpointed, withMoveNames } from '../electron/main/chat/pointed'
import type { Scene } from '../electron/main/preview/scene'
import { drawingsFor, markFrom, partFor } from '../src/components/preview/marks'
import { exchange } from './clip'

let scene: Scene
beforeAll(async () => {
  scene = await exchange()
})

it('calls moves what the app calls them', () => {
  expect(withMoveNames('Down tilt, then up-air, up B or a side b. Back throws and forward aerials.')).toBe('dTilt, then upAir, upB or a sideB. bThrows and fAirs.')
  expect(withMoveNames('Stay down, tilt left and throw.')).toBe('Stay down, tilt left and throw.')
})

describe('what an answer never points at', () => {
  const words = (answer: string) => unpointed(answer, scene)
  it('finds moves in the clip and places, once each', () => {
    expect(words('Stay at the edge, where the upTilt had worked. That upTilt was free.')).toEqual(['upTilt', 'edge'])
    expect(words('Go there.')).toEqual(['there'])
  })
  it("doesn't mind what's linked once, isn't in the clip, or isn't a place", () => {
    expect(words("Stay at [the edge](spot left ledge), where [the upTilt had worked](move you 43). The upTilt was free, and there's time. There was no dSmash.")).toEqual([])
  })
})

describe('showing a move', () => {
  const states = () => scene.states![0]
  const hit = () => states().find((s) => s.kind === 'move' && s.connected && s.from > 0)!
  const on = (frame: number) => drawingsFor(scene, markFrom(`move you ${hit().from + 2}`)!, frame).map((d) => d.is)
  it('names it, and marks where it connected from then on', () => {
    const s = hit()
    const hitOn = s.connected![0][0]
    expect(on(s.from - 1)).toEqual([])
    expect(on(s.from)).toEqual(['player'])
    expect(on(hitOn - 1)).toEqual(['player'])
    expect(on(hitOn)).toEqual(['player', 'burst'])
    const part = partFor(scene, markFrom(`move you ${s.from + 2}`)!, 0)
    expect(part.from).toBeLessThan(s.from)
    expect(part.to).toBeGreaterThan(hitOn)
  })
})
