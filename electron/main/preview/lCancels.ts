/**
 * How far off a missed L-cancel was. L, R or Z works from 6 frames before an aerial lands to the frame it does. Pressed in
 * hitlag, it counts from hitlag's last frame. Pressed before, hitlag doesn't wait for it. Checked against what replays say in
 * docs/stories/missed-l-cancels.md, and against the game's code in docs/engine-audit.md.
 */
import type { FrameState } from './frameStates'
import type { ControllerInput } from './inputs'

/** L, R and Z, as TM:CE keeps them. */
const BUTTONS = 1 | 2 | 4
/** A light press has to be more than 30% of the way down, out of 140. */
const LIGHT = 43
const FIRST_GOOD = -6

const missedBy = (n: number) => (n > 0 ? n : n < FIRST_GOOD ? n - FIRST_GOOD : 0)

const isPress = (now: ControllerInput | null | undefined, before: ControllerInput | null | undefined) =>
  Boolean(now && before && (now[0] & BUTTONS & ~before[0] || (now[5] >= LIGHT && before[5] < LIGHT)))

/**
 * How late the closest press to an aerial landing in time was, or early when it's below 0. Null when there wasn't one from the
 * start of the aerial to the end of the lag, and undefined when that can't be told. `inputs[i]` is what's held on frame i.
 */
export function lCancelOff(aerial: FrameState | undefined, landing: FrameState, inputs: (ControllerInput | null)[], isInHitlag: (at: number) => boolean): number | null | undefined {
  if (!aerial || aerial.to !== landing.from || landing.name !== `${aerial.name} land`) return undefined
  // Nothing before the first frame says whether it was already held.
  const first = Math.max(2, aerial.from)
  let closest: number | null = null
  for (let at = first; at < landing.to; at++) {
    if (!isPress(inputs[at], inputs[at - 1])) continue
    let counts = at
    while (counts < landing.from && isInHitlag(counts) && isInHitlag(counts + 1)) counts++
    const off = missedBy(counts - landing.from)
    if (closest === null || Math.abs(off) < Math.abs(closest)) closest = off
  }
  const isAllThere = aerial.from >= 2 && landing.to < inputs.length
  return closest ?? (isAllThere ? null : undefined)
}

/** Adds how far off each missed one was. */
export function withLMisses(states: FrameState[], inputs: (ControllerInput | null)[], isInHitlag: (at: number) => boolean): FrameState[] {
  return states.map((s, i) => {
    if (s.lCanceled !== false) return s
    const by = lCancelOff(states[i - 1], s, inputs, isInHitlag)
    // Pressed in time and still missed, so something here is wrong. Better to say nothing.
    return by === undefined || by === 0 ? s : { ...s, lMissedBy: by }
  })
}
