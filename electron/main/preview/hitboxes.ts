/** Where a move's hitboxes and grab boxes are on each frame, measured in the game by libmelee (see HITBOXES-LICENSE). Projectiles aren't included. */
import data from './hitboxes.json'
import { swingsOf, type Swings } from '../../../src/components/preview/float'
import { airOf } from './engine'
import type { FighterPose } from './readSavestate'

const moves = data as unknown as Record<string, Record<string, [firstFrame: number, boxes: number[][]]>>

export type Hitbox = [x: number, y: number, radius: number]

/** In stage coordinates. `facing` is the way the move started. */
export function hitboxesOf(p: FighterPose, facing: number): Hitbox[] {
  const move = moves[p.ckind]?.[p.action]
  const flat = move?.[1][Math.floor(p.animFrame) - move[0]] ?? []
  const out: Hitbox[] = []
  for (let i = 0; i < flat.length; i += 3) out.push([p.x + flat[i] * facing, p.y + flat[i + 1], flat[i + 2]])
  return out
}

const [PEACH, PUFF] = [12, 15]
const FLOAT_AERIALS = [344, 345, 346, 347, 348]
const BAIR = 67
const known = new Map<number, Swings>()
/** What there is to stay out of: anything Peach does out of float, and Puff's bAir. Null for everyone else. */
export function swingsFor(ckind: number): Swings | null {
  if (ckind !== PEACH && ckind !== PUFF) return null
  const swings = known.get(ckind) ?? swingsOf((ckind === PEACH ? FLOAT_AERIALS : [BAIR]).map((action) => moves[ckind][action]), airOf(ckind)!, ckind === PEACH)
  known.set(ckind, swings)
  return swings
}
