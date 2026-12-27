import { describe, expect, it } from 'vitest'
import type { ReplayFrames } from '../electron/main/preview/motion'
import { FOUNTAIN, movedIn, randallAt, YOSHIS } from '../electron/main/preview/movingStages'
import { STADIUM, floorsAt, platformsOf } from '../src/components/preview/stadium'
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
    expect(movedIn(31, 9, 4, frames)).toBeNull()
  })
  it('can be stood on once it is known where they are', () => {
    expect(platformsOn(FOUNTAIN)).toEqual([])
    expect(groundUnder(FOUNTAIN, 30, 19, { platforms: [[21, 49.5, 19]] })).toEqual([21, 49.5])
  })
})

describe('Pokemon Stadium', () => {
  /** Water comes up at 1000 and is done at 1121, then goes down at 2000. Some are written down twice. */
  const change = (event: number, transformation: number) => ({ stageEvents: [{ event, transformation }, { event, transformation }] })
  const frames = { 500: change(3, 9), 802: change(4, 9), 983: change(5, 9), 1104: change(6, 9), 1105: change(0, 9), 2000: change(4, 5), 2181: change(5, 5), 2302: change(6, 5) } as unknown as ReplayFrames
  const at = (frame: number) => movedIn(STADIUM, frame, 1, frames)![0].stadium!

  it('is flat until it changes, and in replays that never say', () => {
    expect(at(0)).toEqual([{ form: 'normal', tall: 1 }])
    expect(at(801)).toEqual([{ form: 'normal', tall: 1 }])
    expect(movedIn(STADIUM, 9, 1, { 9: {} } as unknown as ReplayFrames)).toEqual([{ stadium: [{ form: 'normal', tall: 1 }] }])
    expect(movedIn(STADIUM, 9, 1, null)).toBeNull()
  })
  it('squashes the old one, then brings the next one up from under the floor', () => {
    // Heights people really stood at.
    expect(platformsOf(at(802 + 60))[0][2]).toBeCloseTo(13.13, 1)
    expect(platformsOf(at(982))[0][2]).toBeCloseTo(1.25, 1)
    expect(platformsOf(at(983 + 27)).find(([l]) => l === 42.5)![2]).toBeCloseTo(3.73, 1)
    expect(platformsOf(at(983 + 60)).find(([l]) => l === 42.5)![2]).toBeCloseTo(18.38, 1)
    expect(at(1104)).toEqual([{ form: 'water', tall: 1, turn: -61 }])
    expect(at(2400)).toEqual([{ form: 'normal', tall: 1 }])
  })
  it('turns the windmill half a degree a frame from when it starts to come up', () => {
    expect(at(983 + 379)[0].turn).toBe(-190)
    // Someone stood on a sail there, in a replay.
    const [x, y, turn] = [-84.2 + 45, 58.9 - 51, (-190 * Math.PI) / 180]
    expect(Math.abs(-x * Math.sin(turn) + y * Math.cos(turn))).toBeCloseTo(1, 0)
  })
  it('has a floor that goes up and down', () => {
    expect(floorsAt(at(1200), 0)).toEqual([-4.5])
    expect(floorsAt(at(1200), -40)).toEqual([5])
    expect(floorsAt(at(1200), 80)).toEqual([0])
    expect(groundUnder(STADIUM, 0, 28, { stadium: [{ form: 'rock', tall: 1 }] })).toBeNull()
    expect(groundUnder(STADIUM, -60, 75, { stadium: [{ form: 'rock', tall: 1 }] })).toEqual([-87.75, 87.75])
  })
})
