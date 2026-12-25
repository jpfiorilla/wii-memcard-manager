/**
 * What happens after a savestate starts. A .gci only holds the first moment plus button presses, so
 * the movement comes from the replay it was made from. The match is checked, not assumed: both
 * players have to be in exactly the savestate's positions on its starting frame.
 */
import { SlippiGame } from '@slippi/slippi-js/node'
import { CKIND_BY_INTERNAL, isSameState } from './frameStates'
import type { FighterPose, Savestate } from './readSavestate'

export type Projectile = { x: number; y: number }
export type MotionFrame = { hmn: FighterPose[]; cpu: FighterPose[]; items?: Projectile[] }
type Side = 'hmn' | 'cpu'
/** The rest of what someone was already doing when it starts, and is still doing when it ends. */
type Around = { lead: FighterPose[]; tail: FighterPose[] }
export type Motion = {
  frames: MotionFrame[]
  /** For frame data. Missing in movement kept before that existed, and null when the replay is too old to have it. */
  around?: Record<Side, Around> | null
  /** Missing in movement kept before it said what was L-canceled. */
  hasLCancels?: true
}

/** Longer than any move. */
const MOST_AROUND = 240
const HITSTUN: [first: number, last: number] = [75, 91]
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
  hitlagRemaining?: number | null
  /** Hitstun left, while in hitstun. */
  miscActionState?: number | null
  /** 0 is vulnerable. */
  hurtboxCollisionState?: number | null
  /** 1 worked, 2 didn't, 0 the rest of the time. */
  lCancelStatus?: number | null
}

const round = (n: number) => Math.round(n * 100) / 100

function pose(p: Post, follower: boolean): FighterPose | null {
  const ckind = CKIND_BY_INTERNAL[p.internalCharacterId ?? -1]
  if (ckind === undefined || p.positionX === null || p.positionY === null || p.actionStateId === null) return null
  const isHit = p.actionStateId >= HITSTUN[0] && p.actionStateId <= HITSTUN[1]
  return {
    ckind,
    x: round(p.positionX),
    y: round(p.positionY),
    facing: (p.facingDirection ?? 1) < 0 ? -1 : 1,
    action: p.actionStateId,
    animFrame: Math.round((p.actionStateCounter ?? 0) * 10_000) / 10_000,
    percent: round(p.percent ?? 0),
    shield: round(p.shieldSize ?? 60),
    ...(follower && { follower: true }),
    ...(p.hitlagRemaining && { lag: p.hitlagRemaining }),
    ...(isHit && p.miscActionState && { stun: p.miscActionState }),
    ...(p.hurtboxCollisionState && { invul: true }),
    ...(p.lCancelStatus && { lCancel: p.lCancelStatus === 1 }),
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
  if (out.length < 2) return null
  if (postOf(save.frame, me)?.hitlagRemaining == null) return { frames: out, around: null, hasLCancels: true }

  const alone = (frame: number, port: number) => {
    const p = postOf(frame, port)
    return p ? pose(p, false) : null
  }
  const aroundOf = (port: number): Around => {
    const lead: FighterPose[] = []
    const tail: FighterPose[] = []
    for (let at = save.frame, now = alone(at, port); now && lead.length < MOST_AROUND; at--) {
      const before = alone(at - 1, port)
      if (!before || !isSameState(before, now)) break
      lead.unshift(before)
      now = before
    }
    for (let at = save.frame + out.length - 1, now = alone(at, port); now && tail.length < MOST_AROUND; at++) {
      const after = alone(at + 1, port)
      if (!after || !isSameState(now, after)) break
      tail.push(after)
      now = after
    }
    return { lead, tail }
  }
  return { frames: out, around: { hmn: aroundOf(me), cpu: aroundOf(them) }, hasLCancels: true }
}
