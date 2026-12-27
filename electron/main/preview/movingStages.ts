/**
 * The parts of a stage that move. Randall is in the same place on the same frame of every game (positions from libmelee), and
 * Slippi writes down how high Fountain of Dreams' platforms are each time they move, and when Pokemon Stadium changes.
 */
import { STADIUM, type Form, type Standing } from '../../../src/components/preview/stadium'
import type { ReplayFrames } from './motion'

export const FOUNTAIN = 2
export const YOSHIS = 8
export const hasMovingParts = (stage: number) => stage === FOUNTAIN || stage === YOSHIS || stage === STADIUM

/** What moved, on one frame: the heights of the left and right platforms, where Randall's left end and top are, or which transformations are up. */
export type Moved = { fountain?: [left: number, right: number]; randall?: [left: number, height: number]; stadium?: Standing[] }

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

/** The numbers Slippi has for them. */
const FORM_NUMBERS: Record<number, Form> = { 3: 'fire', 4: 'grass', 5: 'normal', 6: 'rock', 9: 'water' }
/** When it goes down, and when the next one comes up. In between it's only on the screen. */
const [RECEDING, RISING] = [4, 5]
/** Each takes this long. Going down, it's squashed to this much of its height. */
const TAKES = 120
const FLAT = 0.05
/** Then the next one comes up from this far under the floor while the last one waits, and halfway they've swapped places. */
const HALFWAY = 60
const UNDERGROUND = 10

/** The windmill, in degrees a frame from when water starts to come up. */
const MILL_SPEED = -0.5

const precise = (n: number) => Math.round(n * 10_000) / 10_000

/** Everything that's up on Pokemon Stadium, frame by frame from the start of the game. Exported for its tests. */
export function stadiumAt(frames: ReplayFrames, until: number): Standing[][] {
  let now: Form = 'normal'
  let next: Form = 'normal'
  let phase = 0
  let since = 0
  let rose = 0
  let before = 0
  const out: Standing[][] = []
  for (let at = FIRST_FRAME; at < until; at++) {
    for (const e of frames[at]?.stageEvents ?? []) {
      // Some are written down twice.
      if (!('transformation' in e) || e.event == null || e.event === phase) continue
      phase = e.event
      since = at
      if (phase === RECEDING || phase === RISING) next = FORM_NUMBERS[e.transformation ?? 5] ?? 'normal'
      if (phase === RISING) [before, rose] = [rose, at]
      else if (phase !== RECEDING) now = next
    }
    const n = at - since
    const as = (form: Form, squashed: number, down: number, from: number): Standing => ({
      form,
      tall: precise(1 - (1 - FLAT) * squashed),
      ...(down > 0 && { down: precise(down) }),
      ...(form === 'water' && { turn: (MILL_SPEED * (at - from + 1)) % 360 }),
    })
    if (phase === RECEDING) out.push([as(now, Math.min(1, n / TAKES), 0, rose)])
    else if (phase !== RISING) out.push([as(now, 0, 0, rose)])
    else {
      const sunk = (n - HALFWAY) * (UNDERGROUND / HALFWAY)
      out.push([as(now, 1, sunk, before), as(next, 1 - Math.min(1, n / TAKES), -sunk, rose)])
    }
  }
  return out
}

/** What moved in a stretch of a game. Null when its replay can't say, since old ones don't have the heights. */
export function movedIn(stage: number, start: number, length: number, frames: ReplayFrames | null): Moved[] | null {
  if (stage === YOSHIS) return Array.from({ length }, (_, i) => ({ randall: randallAt(start + i) }))
  // Before 3.18 it never says, and then it looks like it did at the start.
  if (stage === STADIUM) return frames && stadiumAt(frames, start + length).slice(start - FIRST_FRAME).map((stadium) => ({ stadium }))
  if (stage !== FOUNTAIN || !frames || !Object.keys(frames).some((at) => heightsIn(frames, Number(at)).length)) return null
  const now = { ...FOUNTAIN_START }
  const out: Moved[] = []
  for (let at = FIRST_FRAME; at < start + length; at++) {
    for (const { side, height } of heightsIn(frames, at)) now[side] = height
    if (at >= start) out.push({ fountain: [heightOf(now.left), heightOf(now.right)] })
  }
  return out
}
