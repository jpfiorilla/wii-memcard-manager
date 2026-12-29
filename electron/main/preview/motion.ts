/**
 * What happens after a savestate starts. A .gci only holds the first moment plus button presses, so
 * the movement comes from the replay it was made from. The match is checked, not assumed: both
 * players have to be in exactly the savestate's positions on its starting frame.
 */
import { SlippiGame } from '@slippi/slippi-js/node'
import { CKIND_BY_INTERNAL, isSameState } from './frameStates'
import { canDrift } from './engine'
import type { ControllerInput } from './inputs'
import { hasMovingParts, movedIn, type Moved } from './movingStages'
import type { FighterPose, Savestate } from './readSavestate'

export type Projectile = { x: number; y: number; /** Part of the stage, like the Shy Guys on Yoshi's: nobody threw it. */ isStage?: true }
export type MotionFrame = { hmn: FighterPose[]; cpu: FighterPose[]; items?: Projectile[]; moved?: Moved }
type Side = 'hmn' | 'cpu'
/** The rest of what someone was already doing when it starts, and is still doing when it ends. */
type Around = { lead: FighterPose[]; tail: FighterPose[] }
export type Motion = {
  frames: MotionFrame[]
  /** For frame data. Missing in movement kept before that existed, and null when the replay is too old to have it. */
  around?: Record<Side, Around> | null
  /** Missing in movement kept before it said what was L-canceled. */
  hasLCancels?: true
  /** Missing in movement kept before it said how fast someone without a jump is falling. */
  hasFalls?: typeof FALLS
}

/** Puts what the stage was doing in movement, which starts on that frame of the game. The same movement when it can't be told. */
export function withStage(motion: Motion, stage: number, start: number, frames: ReplayFrames | null): Motion {
  const moved = movedIn(stage, start, motion.frames.length, frames)
  return moved ? { ...motion, frames: motion.frames.map((f, i) => ({ ...f, moved: moved[i] })) } : motion
}

/** Movement kept before stages moved doesn't have it. */
export const lacksStage = (motion: Motion, stage: number) => hasMovingParts(stage) && !motion.frames[0].moved

/** Goes up when who's falling, who can jump or what an item is gets worked out differently, so what was kept gets read again. */
export const FALLS = 6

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
  isAirborne?: boolean | null
  jumpsRemaining?: number | null
  selfInducedSpeeds?: { airX: number | null; y: number | null; attackX: number | null; attackY: number | null } | null
}

const round = (n: number) => Math.round(n * 100) / 100

const [PEACH, PUFF] = [9, 15]
const FLOAT = 341
/** nAir to dAir in float. The two before them are letting go of it without one: 5 frames that go by their animation, not by gravity. */
const [FLOAT_AERIAL, LAST_FLOAT_AERIAL] = [344, 348]
/** Being out, and coming back. */
const LAST_DEAD = 13

/** Peach still has her float: only the ground gives it back, and floating at all uses it up (has_float in ftPeach). */
function hasFloat(frames: ReplayFrames, port: number, frame: number): boolean {
  for (let at = frame; ; at--) {
    const p = frames[at]?.players?.[port]?.post as Post | undefined
    if (p && p.internalCharacterId !== PEACH) return false
    if (p?.actionStateId === FLOAT) return false
    if (!p || !p.isAirborne || (p.actionStateId ?? 0) <= LAST_DEAD) return true
  }
}

const thousandths = (...ns: (number | null | undefined)[]) => ns.map((n) => Math.round((n ?? 0) * 1000) / 1000)
type InAir = Pick<FighterPose, 'fall' | 'hasFloat' | 'float' | 'weave'>

/** How fast they're going while all they can do is drift, down or in float: on their own, and from being hit. */
function inAirOf(p: Post, floats: () => boolean): InAir {
  const v = p.selfInducedSpeeds
  const action = p.actionStateId
  if (!p.isAirborne || action === null || v?.airX == null || v.y == null) return {}
  const isPeach = p.internalCharacterId === PEACH
  const isFloatAerial = isPeach && action >= FLOAT_AERIAL && action <= LAST_FLOAT_AERIAL
  const facing = (p.facingDirection ?? 1) < 0 ? -1 : 1
  // An aerial out of float is still in float until she lets go.
  if (isPeach && (action === FLOAT || (isFloatAerial && v.y === 0)))
    return { float: thousandths(v.airX, v.attackX, v.attackY, facing) as FighterPose['float'] }
  const isHit = action >= HITSTUN[0] && action <= HITSTUN[1]
  const weave = p.internalCharacterId === PUFF && !isHit && { weave: thousandths(v.airX, v.y, v.attackX, v.attackY, facing) as FighterPose['weave'] }
  if (p.jumpsRemaining !== 0 || v.y > 0 || !(canDrift(action) || isFloatAerial)) return { ...weave }
  return { ...weave, fall: thousandths(v.airX, v.y, v.attackX, v.attackY) as FighterPose['fall'], ...(floats() && { hasFloat: true as const }) }
}

function jumpsOf(p: Post): FighterPose['jumps'] {
  if (!p.isAirborne || !p.jumpsRemaining) return undefined
  const sent = [p.selfInducedSpeeds?.attackX ?? 0, p.selfInducedSpeeds?.attackY ?? 0].map((n) => Math.round(n * 1000) / 1000)
  return sent.some(Boolean) ? [p.jumpsRemaining, sent[0], sent[1]] : [p.jumpsRemaining]
}

function pose(p: Post, follower: boolean, floats = () => false): FighterPose | null {
  const ckind = CKIND_BY_INTERNAL[p.internalCharacterId ?? -1]
  if (ckind === undefined || p.positionX === null || p.positionY === null || p.actionStateId === null) return null
  const inAir = follower ? {} : inAirOf(p, floats)
  const jumps = follower ? undefined : jumpsOf(p)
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
    ...inAir,
    ...(jumps && { jumps }),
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
  const motion = motionBetween(frames, me, them, save.frame, save.length)
  return motion && withStage(motion, save.stage, save.frame, frames)
}

/** Puts how they were falling, and whose the items were, in movement from before that was kept. `start` is its first frame in the game. */
export function withFalls(motion: Motion, start: number, frames: ReplayFrames): Motion {
  const postOf = (frame: number, port: number) => frames[frame]?.players?.[port]?.post as Post | undefined
  const ports = Object.keys(frames[start]?.players ?? {}).map(Number)
  const portOf = (side: Side) => ports.find((p) => isAt(postOf(start, p), motion.frames[0][side][0]))
  const [me, them] = [portOf('hmn'), portOf('cpu')]
  if (me === undefined || them === undefined || me === them) return motion
  const add = ([{ fall: _, jumps: __, hasFloat: ___, float: ____, weave: _____, ...first }, ...others]: FighterPose[], port: number, frame: number): FighterPose[] => {
    const post = postOf(frame, port)
    const inAir = post && inAirOf(post, () => hasFloat(frames, port, frame))
    const jumps = post && jumpsOf(post)
    return [{ ...first, ...inAir, ...(jumps && { jumps }) }, ...others]
  }
  return { ...motion, frames: motion.frames.map((f, i) => ({ ...f, ...(f.items && { items: itemsOn(frames, start + i) }), hmn: add(f.hmn, me, start + i), cpu: add(f.cpu, them, start + i) })), hasFalls: FALLS }
}

/** What the game counts anything that isn't a player's as (It_Kind_Old_Kuri). Of the legal stages only Yoshi's has any: 210, the Shy Guys. */
const NOT_PLAYERS = 208

const itemsOn = (frames: ReplayFrames, frame: number): Projectile[] =>
  (frames[frame]?.items ?? []).flatMap((it) =>
    it.positionX == null || it.positionY == null ? [] : [{ x: round(it.positionX), y: round(it.positionY), ...((it.typeId ?? 0) >= NOT_PLAYERS && { isStage: true as const }) }],
  )

/** The movement of the players in those ports, from a frame on. */
export function motionBetween(frames: ReplayFrames, me: number, them: number, start: number, length: number): Motion | null {
  const postOf = (frame: number, port: number) => frames[frame]?.players?.[port]?.post as Post | undefined
  const poses = (frame: number, port: number) =>
    [
      [postOf(frame, port), false] as const,
      [frames[frame]?.followers?.[port]?.post as Post | undefined, true] as const,
    ].flatMap(([p, follower]) => (p ? (pose(p, follower, () => hasFloat(frames, port, frame)) ?? []) : []))

  const out: MotionFrame[] = []
  for (let i = start; i < start + length; i++) {
    const hmn = poses(i, me)
    const cpu = poses(i, them)
    if (!hmn.length || !cpu.length) break
    const items = itemsOn(frames, i)
    out.push(items.length ? { hmn, cpu, items } : { hmn, cpu })
  }
  if (out.length < 2) return null
  if (postOf(start, me)?.hitlagRemaining == null) return { frames: out, around: null, hasLCancels: true, hasFalls: FALLS }

  const alone = (frame: number, port: number) => {
    const p = postOf(frame, port)
    return p ? pose(p, false) : null
  }
  const aroundOf = (port: number): Around => {
    const lead: FighterPose[] = []
    const tail: FighterPose[] = []
    for (let at = start, now = alone(at, port); now && lead.length < MOST_AROUND; at--) {
      const before = alone(at - 1, port)
      if (!before || !isSameState(before, now)) break
      lead.unshift(before)
      now = before
    }
    for (let at = start + out.length - 1, now = alone(at, port); now && tail.length < MOST_AROUND; at++) {
      const after = alone(at + 1, port)
      if (!after || !isSameState(now, after)) break
      tail.push(after)
      now = after
    }
    return { lead, tail }
  }
  return { frames: out, around: { hmn: aroundOf(me), cpu: aroundOf(them) }, hasLCancels: true, hasFalls: FALLS }
}

/** Part of it. The state each of them starts and ends in still knows how much of it there was outside the part. */
export function cutMotion({ frames, around, ...rest }: Motion, from: number, to: number): Motion {
  const aroundOf = (who: 'hmn' | 'cpu', { lead, tail }: Around): Around => {
    const all = [...lead, ...frames.map((f) => f[who][0]), ...tail]
    const [first, end] = [from + lead.length, to + lead.length]
    let start = first
    while (start > 0 && first - start < MOST_AROUND && isSameState(all[start - 1], all[start])) start--
    let stop = end
    while (stop < all.length && stop - end < MOST_AROUND && isSameState(all[stop - 1], all[stop])) stop++
    return { lead: all.slice(start, first), tail: all.slice(end, stop) }
  }
  return { ...rest, frames: frames.slice(from, to), around: around && { hmn: aroundOf('hmn', around.hmn), cpu: aroundOf('cpu', around.cpu) } }
}

/** Slippi's button bits, and TM:CE's for the same button. */
export const BUTTONS: [slippi: number, tmce: number][] = [[0x0010, 1], [0x0020, 2], [0x0040, 4], [0x0400, 8], [0x0800, 16], [0x0200, 32], [0x0100, 64], [0x0008, 128]]

/** The same as a scenario keeps: the first one is what leads to the second frame. */
export function inputsFromFrames(frames: ReplayFrames, port: number, start: number, length: number): ControllerInput[] {
  return Array.from({ length }, (_, i): ControllerInput => {
    const pre = frames[start + i + 1]?.players?.[port]?.pre
    if (!pre) return [0, 0, 0, 0, 0, 0]
    const held = pre.physicalButtons ?? 0
    const stick = (n: number | null | undefined) => Math.round((n ?? 0) * 80)
    const trigger = Math.max(pre.physicalLTrigger ?? 0, pre.physicalRTrigger ?? 0)
    return [BUTTONS.reduce((all, [slippi, tmce]) => (held & slippi ? all | tmce : all), 0), stick(pre.joystickX), stick(pre.joystickY), stick(pre.cStickX), stick(pre.cStickY), Math.round(trigger * 140)]
  })
}
