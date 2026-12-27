/**
 * The parts of a stage that move. Randall is in the same place on the same frame of every game (positions from libmelee), and
 * Slippi writes down how high Fountain of Dreams' platforms are each time they move.
 */
import type { ReplayFrames } from './motion'

export const FOUNTAIN = 2
export const YOSHIS = 8
export const hasMovingParts = (stage: number) => stage === FOUNTAIN || stage === YOSHIS

/** What moved, on one frame: the heights of the left and right platforms, or where Randall's left end and top are. */
export type Moved = { fountain?: [left: number, right: number]; randall?: [left: number, height: number] }

const FIRST_FRAME = -123
const LAP = 1200
const SPEED = 0.35484
/** Where he turns, from the frame of the lap it starts on. */
const CORNERS: [from: number, places: [left: number, height: number][]][] = [
  [416, [[89.75, -33.18], [90.08, -33.04], [90.40, -32.90], [90.73, -32.77], [90.92, -32.49], [91.06, -32.17], [91.20, -31.84], [91.34, -31.51]]],
  [469, [[91.34, -15.19], [91.20, -14.87], [91.06, -14.54], [90.92, -14.22], [90.71, -13.97], [90.37, -13.87], [90.03, -13.77], [89.69, -13.67]]],
  [1016, [[-101.92, -13.68], [-102.25, -13.82], [-102.57, -13.96], [-102.90, -14.10], [-103.15, -14.32], [-103.31, -14.64], [-103.46, -14.95]]],
  [1069, [[-103.55, -31.59], [-103.40, -31.91], [-103.24, -32.22], [-103.08, -32.54], [-102.77, -32.72], [-102.47, -32.90], [-102.16, -33.07]]],
]

const round = (n: number) => Math.round(n * 100) / 100

/** `frame` counts like Slippi, from -123. */
export function randallAt(frame: number): [left: number, height: number] {
  const at = ((frame % LAP) + LAP) % LAP
  const corner = CORNERS.find(([from, places]) => at >= from && at < from + places.length)
  if (corner) return corner[1][at - corner[0]]
  if (at < 416 || at > 1075) return [round(-101.85 + SPEED * (at > 1075 ? at - 1076 : at + 124)), -33.25]
  if (at < 469) return [91.35, round(-31.16 + SPEED * (at - 424))]
  if (at < 1017) return [round(89.336 - SPEED * (at - 477)), -13.65]
  return [-103.6, round(-15.278 - SPEED * (at - 1023))]
}

/** How high they start, in the numbers Slippi writes down. */
const FOUNTAIN_START = { left: 20, right: 28 }
const heightOf = (written: number) => round(written * 0.75 + 1.125)

const heightsIn = (frames: ReplayFrames, at: number) => (frames[at]?.stageEvents ?? []).flatMap((e) => ('platform' in e && e.height != null ? [{ side: e.platform === 1 ? ('left' as const) : ('right' as const), height: e.height }] : []))

/** What moved in a stretch of a game. Null when its replay can't say, since old ones don't have the heights. */
export function movedIn(stage: number, start: number, length: number, frames: ReplayFrames | null): Moved[] | null {
  if (stage === YOSHIS) return Array.from({ length }, (_, i) => ({ randall: randallAt(start + i) }))
  if (stage !== FOUNTAIN || !frames || !Object.keys(frames).some((at) => heightsIn(frames, Number(at)).length)) return null
  const now = { ...FOUNTAIN_START }
  const out: Moved[] = []
  for (let at = FIRST_FRAME; at < start + length; at++) {
    for (const { side, height } of heightsIn(frames, at)) now[side] = height
    if (at >= start) out.push({ fountain: [heightOf(now.left), heightOf(now.right)] })
  }
  return out
}
