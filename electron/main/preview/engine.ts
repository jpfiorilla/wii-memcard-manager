/**
 * How the game moves people, from its code (github.com/doldecomp/melee), with the numbers from ssbm_utils and replays.
 * What was checked and how is in docs/engine-audit.md, and test/engine.test.ts holds this to it.
 */
import data from './outOfShield.json'

type Numbers = [shortHop: number, fullHop: number, gravity: number, fallSpeed: number, airSpeed: number, airAccel: number, friction: number, walkSpeed: number, airFriction: number]
export const NUMBERS = data.jumps as unknown as Record<string, Numbers>

/** Fast fall speed by CKIND, from SmashWiki. The 12 characters in the replays checked had exactly these. */
const FAST_FALL = [3.5, 2.96, 3.4, 2.3, 2, 2.4, 3, 2, 2.3, 2.5, 2.3, 2.2, 2, 2.7, 2, 1.6, 2.3, 2.93, 1.85, 3, 3.5, 2.2, 2.3, 2.9, 2.5, 2.6]

/** How someone moves in the air. `accel` is what it takes to turn their drift around. */
export type Air = { speed: number; accel: number; friction: number; gravity: number; fall: number; fastFall: number }
export function airOf(ckind: number): Air | null {
  const n = NUMBERS[ckind]
  return n ? { speed: n[4], accel: n[5], friction: n[8], gravity: n[2], fall: n[3], fastFall: FAST_FALL[ckind] } : null
}

/** Jumps, falling, tumbling and aerials: nothing in them stops you from drifting. */
export const canDrift = (action: number) => (action >= 25 && action <= 34) || action === 38 || (action >= 65 && action <= 69)

/** Friction is this much stronger on anyone going faster than they walk. */
const OVER_WALK_SPEED = 2

/** How fast they slide a frame later, on the ground and not doing anything about it: ft_80084F3C. Shieldstun and landing too. */
export function slowed(ckind: number, speed: number): number {
  const [, , , , , , friction, walkSpeed] = NUMBERS[ckind]
  const loses = friction * (Math.abs(speed) > walkSpeed ? OVER_WALK_SPEED : 1)
  return Math.sign(speed) * Math.max(0, Math.abs(speed) - loses) || 0
}

/** Sideways speed on the first frame of a jump from standing, by CKIND. It isn't in ssbm_utils, so it's measured. */
const SIDEWAYS: Record<number, number> = { 0: 0.95, 1: 1, 2: 0.72, 8: 1, 9: 1, 12: 0.7, 15: 0.7, 16: 1, 19: 0.8, 20: 0.7, 23: 1 }
/** For whoever wasn't in enough replays. The slowest of them. */
const SIDEWAYS_OTHERS = 0.7

/** How fast a jump goes sideways on each frame with the stick held that way: ftCo_800CB110, then drift. */
export function sidewaysJump(ckind: number, frames = 30): number[] {
  const [, , , , airSpeed, airAccel, , , airFriction] = NUMBERS[ckind]
  const speeds = [SIDEWAYS[ckind] ?? SIDEWAYS_OTHERS]
  while (speeds.length < frames) {
    const v = speeds[speeds.length - 1]
    speeds.push(v > airSpeed ? Math.max(airSpeed, v - airFriction) : Math.min(airSpeed, v + airAccel))
  }
  return speeds
}
