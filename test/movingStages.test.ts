import { describe, expect, it } from 'vitest'
import type { ReplayFrames } from '../electron/main/preview/motion'
import { FOUNTAIN, movedIn, randallAt, YOSHIS } from '../electron/main/preview/movingStages'
import { groundUnder, platformsOn } from '../src/components/preview/stages'

describe('Randall', () => {
  it('goes around in 1200 frames without jumping', () => {
    for (let at = 0; at < 1200; at++) {
      const [x, y] = randallAt(at)
      const [nextX, nextY] = randallAt(at + 1)
      expect(Math.hypot(nextX - x, nextY - y), `frame ${at}`).toBeLessThan(0.7)
    }
    expect(randallAt(-100)).toEqual(randallAt(1100))
  })
  it('is there in every replay', () => {
    expect(movedIn(YOSHIS, 700, 2, null)).toEqual([{ randall: randallAt(700) }, { randall: randallAt(701) }])
  })
})

describe('Fountain of Dreams', () => {
  const frames = { '-1': {}, 10: { stageEvents: [{ frame: 10, platform: 0, height: 24 }] }, 11: { stageEvents: [{ frame: 11, platform: 1, height: 0 }] } } as unknown as ReplayFrames
  it('starts where it always does, and keeps the last height it was told', () => {
    const heights = movedIn(FOUNTAIN, 9, 4, frames)!.map((m) => m.fountain)
    expect(heights).toEqual([[16.13, 22.13], [16.13, 19.13], [1.13, 19.13], [1.13, 19.13]])
  })
  it("says nothing for replays that don't have it", () => {
    expect(movedIn(FOUNTAIN, 9, 4, { 10: {} } as unknown as ReplayFrames)).toBeNull()
    expect(movedIn(3, 9, 4, frames)).toBeNull()
  })
  it('can be stood on once it is known where they are', () => {
    expect(platformsOn(FOUNTAIN)).toEqual([])
    expect(groundUnder(FOUNTAIN, 30, 19, { platforms: [[21, 49.5, 19]] })).toEqual([21, 49.5])
  })
})
