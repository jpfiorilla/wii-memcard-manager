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

export const PEACH = 12
const FLOAT_AERIALS = [344, 345, 346, 347, 348]
let ofPeach: Swings | undefined
export const floatSwings = (ckind: number): Swings | null => (ckind === PEACH ? (ofPeach ??= swingsOf(FLOAT_AERIALS.map((action) => moves[PEACH][action]), airOf(PEACH)!)) : null)
