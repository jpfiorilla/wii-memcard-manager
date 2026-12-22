/**
 * What happens after a savestate starts. A .gci only holds the first moment plus button presses, so
 * the movement comes from the replay it was made from. The match is checked, not assumed: both
 * players have to be in exactly the savestate's positions on its starting frame.
 */
import { SlippiGame } from '@slippi/slippi-js/node'
import type { FighterPose, Savestate } from './readSavestate'

export type Projectile = { x: number; y: number }
export type MotionFrame = { hmn: FighterPose[]; cpu: FighterPose[]; items?: Projectile[] }
export type Motion = { frames: MotionFrame[] }

/** Internal character id (what replay frames use) -> CKIND. */
const CKIND_BY_INTERNAL = [8, 2, 0, 1, 4, 5, 6, 19, 11, 12, 14, 14, 13, 16, 17, 15, 10, 7, 9, 18, 21, 22, 20, 24, 3, 25, 23]
const MATCH_DISTANCE = 0.01

type Post = {
  internalCharacterId: number | null
  positionX: number | null
  positionY: number | null
  facingDirection: number | null
  actionStateId: number | null
  actionStateCounter: number | null
  percent: number | null
  shieldSize: number | null
}

const round = (n: number) => Math.round(n * 100) / 100

function pose(p: Post, follower: boolean): FighterPose | null {
  const ckind = CKIND_BY_INTERNAL[p.internalCharacterId ?? -1]
  if (ckind === undefined || p.positionX === null || p.positionY === null || p.actionStateId === null) return null
  return {
    ckind,
    x: round(p.positionX),
    y: round(p.positionY),
    facing: (p.facingDirection ?? 1) < 0 ? -1 : 1,
    action: p.actionStateId,
    animFrame: round(p.actionStateCounter ?? 0),
    percent: round(p.percent ?? 0),
    shield: round(p.shieldSize ?? 60),
    ...(follower ? { follower: true } : {}),
  }
}

const isAt = (p: Post | undefined, want: FighterPose) =>
  p != null &&
  Math.abs((p.positionX ?? Infinity) - want.x) < MATCH_DISTANCE &&
  Math.abs((p.positionY ?? Infinity) - want.y) < MATCH_DISTANCE

export type ReplayFrames = ReturnType<SlippiGame['getFrames']>
export const readReplayFrames = (replay: string): ReplayFrames => new SlippiGame(replay).getFrames()

/** The movement in a replay from the savestate's first frame on, or null if it isn't from there. */
export function motionFromFrames(frames: ReplayFrames, save: Savestate): Motion | null {
  if (save.length < 2) return null
  const first = frames[save.frame]
  if (!first) return null
  const ports = Object.keys(first.players).map(Number)
  const postOf = (frame: number, port: number) => frames[frame]?.players?.[port]?.post as Post | undefined
  const me = ports.find((p) => isAt(postOf(save.frame, p), save.hmn[0]))
  const them = ports.find((p) => p !== me && isAt(postOf(save.frame, p), save.cpu[0]))
  if (me === undefined || them === undefined) return null

  const poses = (frame: number, port: number) =>
    [
      [postOf(frame, port), false] as const,
      [frames[frame]?.followers?.[port]?.post as Post | undefined, true] as const,
    ].flatMap(([p, follower]) => (p ? (pose(p, follower) ?? []) : []))

  const out: MotionFrame[] = []
  for (let i = save.frame; i < save.frame + save.length; i++) {
    const hmn = poses(i, me)
    const cpu = poses(i, them)
    if (!hmn.length || !cpu.length) break
    const items = (frames[i].items ?? []).flatMap((it) =>
      it.positionX == null || it.positionY == null ? [] : [{ x: round(it.positionX), y: round(it.positionY) }],
    )
    out.push(items.length ? { hmn, cpu, items } : { hmn, cpu })
  }
  return out.length > 1 ? { frames: out } : null
}
