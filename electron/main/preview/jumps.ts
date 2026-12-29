/**
 * How everyone jumps, for where a jump could take them. Up to the top of it. What was checked is in docs/engine-audit.md.
 */
import { drifted } from '../../../src/components/preview/drift'
import type { Jumps } from '../../../src/components/preview/rises'
import { NUMBERS, airOf } from './engine'
import { moveData } from './frameStates'
import data from './outOfShield.json'

type Sideways = [keeps: number, sideways: number, most: number]
/**
 * Going into a jump they keep some of the speed they had, add the stick, and there's a most: ftCo_800CB110. By CKIND, fitted to
 * 11,000 jumps in replays. The game's own numbers aren't in ssbm_utils.
 */
const SIDEWAYS: Record<number, Sideways> = {
  0: [0.75, 0.95, 2.1], 1: [0.8, 1, 1.6], 2: [0.83, 0.72, 1.7], 3: [0.8, 1, 1.5], 5: [0.8, 1, 1], 6: [0.9, 1, 1.2], 7: [0.8, 0.8, 0.75], 8: [0.8, 1, 1.5], 9: [0.8, 1, 1.2],
  10: [0.7, 0.9, 1.4], 12: [0.7, 0.7, 1.4], 13: [0.8, 0.8, 1.8], 14: [0.8, 0.6, 1.4], 15: [1, 0.7, 1.5], 16: [0.8, 1, 1.3], 17: [0.71, 0.94, 1.5], 19: [0.8, 0.8, 1.4],
  20: [1, 0.7, 1.7], 22: [0.8, 1, 1.5], 23: [0.8, 1, 1.2], 24: [0.8, 0.8, 1.8], 25: [0.75, 0.9, 2.2],
}
/** Kirby, Ness, Zelda and Young Link weren't in any. */
const SIDEWAYS_OTHERS: Sideways = [0.8, 0.8, 1.4]

const upTo = (first: number, gravity: number) => Array.from({ length: Math.ceil(first / gravity) }, (_, i) => first - gravity * i)

type AirJumps = NonNullable<Jumps['air']>
/** ssbm_utils has 0.9 for Ganon. He goes 1 in replays. */
const AIR: Record<string, number[]> = { ...data.airJumps, 25: [1, data.airJumps[25][1]] }
/** Puff and Kirby, whose jumps get weaker: ftCo_800D74A4. Puff is measured, Kirby is from ssbm_utils. */
const MANY: Record<number, { sideways: number; accel: number; forces: number[] }> = {
  4: { sideways: 0.532, accel: 0.06, forces: [2, 2, 1.73, 1.56, 1.33] },
  15: { sideways: 0.565, accel: 0.0706, forces: [1.65, 1.59, 1.47, 1.36, 1.25] },
}
/** They go up the way their animation does, frame by frame in a replay. Ness does too, but he wasn't in any. */
const ANIMATED: Record<number, AirJumps> = {
  10: { sideways: 0.95, rises: [[0, 0.113, 0.337, 0.531, 0.697, 0.833, 0.941, 1.019, 1.068, 1.089, 1.08, 1.042, 0.974, 1.027, 1.207, 1.368, 1.51, 1.634, 1.739, 1.825, 1.893, 1.942, 1.972, 1.984, 1.977, 1.952, 1.907, 1.845, 1.95, 2.187, 2.35, 2.437, 2.449, 2.386, 2.249, 2.036, 1.748, 1.386, 0.949, 0.616, 0.439, 0.261, 0.084]] }, // Mewtwo
  12: { sideways: 0.97, rises: [[0, -0.67, -0.831, -0.814, -0.619, -0.246, 0.101, 0.288, 0.456, 0.603, 0.73, 0.837, 0.924, 0.99, 1.036, 1.062, 1.067, 1.053, 1.018, 0.962, 0.949, 0.988, 1.022, 1.05, 1.073, 1.09, 1.101, 1.107, 1.108, 1.103, 1.092, 1.076, 1.055, 1.028, 0.995, 0.957, 0.914, 0.865, 0.819, 0.779, 0.736, 0.69, 0.641, 0.591, 0.537, 0.481, 0.422, 0.361, 0.297, 0.231, 0.115]] }, // Peach
  17: { sideways: 1.2, rises: [[0, -0.778, -0.669, -0.555, -0.439, -0.318, -0.194, -0.067, 0.262, 0.64, 0.979, 1.278, 1.538, 1.758, 1.939, 2.08, 2.182, 2.245, 2.268, 2.233, 2.165, 2.098, 2.03, 1.963, 1.896, 1.828, 1.761, 1.694, 1.627, 1.56, 1.493, 1.426, 1.359, 1.292, 1.225, 1.159, 1.092, 1.025, 0.959, 0.892, 0.826, 0.76, 0.693, 0.627, 0.561, 0.494, 0.428, 0.362, 0.296, 0.23, 0.164, 0.099, 0.033]] }, // Yoshi
}

function airJumpsOf(ckind: number): AirJumps | undefined {
  const [, fullHop, gravity] = NUMBERS[ckind]
  const many = MANY[ckind]
  if (many) return { sideways: many.sideways, accel: many.accel, rises: many.forces.map((force) => upTo(force - gravity, gravity)) }
  // Gravity and drift are already in the first frame of it, unlike a jump from the ground.
  const one = AIR[ckind]
  return one ? { sideways: drifted(one[0], 1, airOf(ckind)!), rises: [upTo(fullHop * one[1] - gravity, gravity)] } : ANIMATED[ckind]
}

export function jumpsOf(ckind: number): Jumps | null {
  const numbers = NUMBERS[ckind]
  if (!numbers) return null
  const [, fullHop, gravity, , , , friction, walkSpeed] = numbers
  const [keeps, sideways, most] = SIDEWAYS[ckind] ?? SIDEWAYS_OTHERS
  const air = airJumpsOf(ckind)
  return { ground: { squat: moveData(ckind).jumpsquat, friction, walkSpeed, keeps, sideways, most, rise: upTo(fullHop, gravity) }, ...(air && { air }) }
}
