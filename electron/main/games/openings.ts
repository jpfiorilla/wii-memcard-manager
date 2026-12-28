/** Where neutral ended in a game: every opening, and where you were the rest of the time. */
import { SlippiGame, type ConversionType, type FramesType } from '@slippi/slippi-js/node'
import { groundUnder } from '../../../src/components/preview/stages'
import { FIRST } from '../clips/find'

/** Counted from 0, the way the player counts. `who` opened the other up, who was at `x`, `y`. */
export type Opening = { frame: number; until: number; who: 'you' | 'them'; x: number; y: number; damage: number; isStock: boolean }
export type Openings = {
  openings: Opening[]
  /** How many frames of neutral you were on each part of the floor, by where it starts. */
  stood: [x: number, frames: number][]
}

/** Both of them doing nothing they were made to do, for this long. */
const NEUTRAL = 30
/** An opening counts if it was neutral this shortly before. */
const JUST_NOW = 25
/** This far past the ledge, or under it, nobody is in neutral. */
const OFF = { across: 2, down: -6 }
/** Closer to the floor than this is on it, or right over it. */
const NEAR_FLOOR = 12
export const PATCH = 2

/** Dead, being hit, on the floor, teching, grabbed, or on the ledge. */
const isStuck = (action: number) =>
  action <= 0x0d || (action >= 0x4b && action <= 0x5b) || (action >= 0xb7 && action <= 0xd3) || (action >= 0xdb && action <= 0xe8) || (action >= 0xf3 && action <= 0x107)

type Conversion = Pick<ConversionType, 'playerIndex' | 'startFrame' | 'endFrame' | 'startPercent' | 'currentPercent' | 'endPercent' | 'didKill'>

export function openingsIn(frames: FramesType, conversions: Conversion[], stage: number, you: number, them: number): Openings {
  const edge = groundUnder(stage, 0, 0)?.[1] ?? Infinity
  const last = Math.max(...Object.keys(frames).map(Number))
  const on = (frame: number, port: number) => frames[frame]?.players[port]?.post
  const isFree = (p: ReturnType<typeof on>) => p?.actionStateId != null && !isStuck(p.actionStateId) && Math.abs(p.positionX!) <= edge + OFF.across && p.positionY! >= OFF.down
  const neutral = new Set<number>()
  const stood = new Map<number, number>()
  for (let frame = 0, free = 0; frame <= last; frame++) {
    const [me, other] = [on(frame, you), on(frame, them)]
    free = isFree(me) && isFree(other) ? free + 1 : 0
    if (free < NEUTRAL) continue
    neutral.add(frame)
    if (me!.positionY! >= NEAR_FLOOR || Math.abs(me!.positionX!) > edge) continue
    const patch = Math.floor(me!.positionX! / PATCH) * PATCH
    stood.set(patch, (stood.get(patch) ?? 0) + 1)
  }
  const openings = conversions.flatMap((c): Opening[] => {
    const at = c.startFrame
    if (!Array.from({ length: JUST_NOW }, (_, i) => at - i).some((f) => neutral.has(f))) return []
    // The frame before, since being grabbed moves them.
    const hit = on(at - 1, c.playerIndex)
    if (hit?.positionX == null || hit.positionY == null) return []
    return [{
      frame: at - FIRST,
      until: (c.endFrame ?? last) - FIRST,
      who: c.playerIndex === you ? 'them' : 'you',
      x: hit.positionX,
      y: hit.positionY,
      damage: Math.round((c.endPercent ?? c.currentPercent) - c.startPercent),
      isStock: c.didKill,
    }]
  })
  return { openings, stood: [...stood].sort((a, b) => a[0] - b[0]) }
}

export function readOpenings(replay: string, stage: number, you: number, them: number): Openings {
  const game = new SlippiGame(replay)
  const stats = game.getStats()
  if (!stats) throw new Error('The replay could not be read')
  return openingsIn(game.getFrames(), stats.conversions, stage, you, them)
}
