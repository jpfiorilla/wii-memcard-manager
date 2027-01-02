/** Turns savestate/replay poses into what the window draws: SVG outlines plus where each one goes. */
import { animationName, characters, type ArtStore } from './art'
import type { Jumps } from '../../../src/components/preview/rises'
import { airOf, type Air } from './engine'
import { jumpsOf } from './jumps'
import { isDoubleJump, isSameState, statesOf, withConnections, type FrameState } from './frameStates'
import type { Swings } from '../../../src/components/preview/float'
import { hitboxesOf, swingsFor, type Hitbox } from './hitboxes'
import type { ControllerInput, Inputs } from './inputs'
import { withLMisses } from './lCancels'
import type { Motion, MotionFrame, Projectile } from './motion'
import type { FighterPose } from './readSavestate'
import { platformsOf, type Standing } from '../../../src/components/preview/stadium'
import { STAGES, type Platform } from '../../../src/components/preview/stages'
import { punishesOf } from './outOfShield'
import type { Punish } from '../../../src/components/preview/punishes'
import { rulerFor, type Ruler } from './ruler'

export type SceneSprite = {
  /** Index into Scene.outlines; -1 when there is no art for the move. */
  o: number
  /** SVG transform. */
  t: string
  you: boolean
  x: number
  y: number
  follower?: boolean
  /** Can't be hit. Only known from a replay. */
  invul?: true
  /** Between losing a stock and coming back: not in the picture. */
  isGone?: true
  /** Shield bubble: centre x, centre y, radius. */
  shield?: [number, number, number]
  hitboxes?: Hitbox[]
  /** How fast they're going while all they have left is drift: on their own, and from being hit. */
  fall?: [vx: number, vy: number, kx: number, ky: number]
  /** In fall, and Peach still has float. */
  hasFloat?: true
  /** Peach is floating: how fast she's going, from drifting and from being hit, and which way she faces. */
  float?: [vx: number, kx: number, ky: number, facing: number]
  /** Puff in the air, and not in hitstun: how fast she's going, on her own and from being hit, and which way she faces. */
  weave?: [vx: number, vy: number, kx: number, ky: number, facing: number]
  /** In the air with jumps left: how many, and how fast they're still going from being hit. */
  jumps?: [left: number, kx?: number, ky?: number]
  /** A fast fall during a double jump is gone when its animation ends: ftCo_Fall. */
  losesFastFall?: true
}
/** The ring a double jump leaves where it started. `age` is 0 on its first frame. */
export type JumpRing = { x: number; y: number; age: number }
export type SceneFrame = { sprites: SceneSprite[]; percents: [number, number]; rings?: JumpRing[]; platforms?: Platform[]; randall?: Platform; stadium?: Standing[]; items?: Projectile[]; inputs?: [hmn: ControllerInput | null, cpu: ControllerInput | null] }
export type Scene = {
  stage: number
  hmn: number
  cpu: number
  /** The colors they're in (0 = default). */
  hmnCostume: number
  cpuCostume: number
  outlines: string[]
  /** One frame = a still. 60 per second otherwise. */
  frames: SceneFrame[]
  /** What each of them is doing, when it came from a replay that says. */
  states?: [hmn: FrameState[], cpu: FrameState[]]
  /** What there was out of shield, for everyone who was plus after a hit on it. */
  punishes?: Punish[]
  /** How each of them jumps. */
  jumps?: [hmn: Jumps | null, cpu: Jumps | null]
  /** What Peach can hit with out of float, and Puff with bAir. */
  swings?: [hmn: Swings | null, cpu: Swings | null]
  /** How each of them moves in the air. */
  air?: [hmn: Air | null, cpu: Air | null]
  /** To compare distances with. */
  ruler?: Ruler
}

const NOTHING_PRESSED: ControllerInput = [0, 0, 0, 0, 0, 0]

const SHIELD_ANIMATIONS = new Set(['GuardOn', 'Guard', 'GuardReflect', 'GuardDamage'])
const BLASTOFF_ACTIONS = new Set([355, 356])
const SPACIES = new Set([2, 20])
const FULL_SHIELD = 60
const RING_FRAMES = 18
const RANDALL_WIDTH = 11.9

/** DownWaitU: on their back, after a missed tech. */
const LYING = 184
/** DownBoundU to PassiveStandB: a missed tech, or one on the floor. Walls and ceilings come after. */
const isOnTheFloor = (action: number) => action >= 183 && action <= 201
/** They can be out of hitstun this many frames before the floor and still have done nothing about it. */
const TOO_LATE = 5

/** Outlines are drawn in a box of 1000, with their feet in the middle of it. */
const sized = (scale: number, facing: number) => `scale(${scale * facing} ${scale}) scale(.1 -.1) translate(-500 -500)`

const followsFacing = (anim: string) => anim.includes('Jump') || anim === 'SpecialHi' || anim === 'SpecialAirHi'

type Track = { you: boolean; key: string; poseAt: (f: MotionFrame) => FighterPose | undefined }

const TRACKS: Track[] = (['cpu', 'hmn'] as const).flatMap((side) =>
  [true, false].map((follower) => ({
    you: side === 'hmn',
    key: `${side}${follower ? '-follower' : ''}`,
    poseAt: (f: MotionFrame) => f[side].find((p) => Boolean(p.follower) === follower),
  })),
)

/** Degrees to turn tumbling and spacie up-B outlines, which are drawn pointing one way. */
function rotation(anim: string, pose: FighterPose, facing: number, prev: FighterPose | undefined): number {
  const dx = prev ? pose.x - prev.x : 0
  const dy = prev ? pose.y - prev.y : 0
  if (!dx && !dy) return 0
  const heading = (Math.atan2(dy, dx) * 180) / Math.PI
  if (anim === 'DamageFlyRoll') return heading - 90
  if (SPACIES.has(pose.ckind) && BLASTOFF_ACTIONS.has(pose.action)) return heading - (facing < 0 ? 180 : 0)
  return 0
}

/** Every way to lose a stock is one of the first eleven states. */
const LAST_DEAD = 10

export async function buildScene(
  base: Pick<Scene, 'stage' | 'hmn' | 'cpu' | 'hmnCostume' | 'cpuCostume'>,
  frames: MotionFrame[],
  art: Pick<ArtStore, 'load'>,
  inputs: Inputs | null = null,
  around: Motion['around'] = null,
): Promise<Scene> {
  const needed = new Map<number, Set<string>>()
  for (const f of frames)
    for (const p of [...f.hmn, ...f.cpu]) {
      const names = needed.get(p.ckind) ?? new Set([animationName(p.ckind, LYING)])
      names.add(animationName(p.ckind, p.action))
      needed.set(p.ckind, names)
    }
  const loaded = new Map(
    await Promise.all([...needed].map(async ([ckind, names]) => [ckind, await art.load(ckind, names)] as const)),
  )

  const outlines: string[] = []
  const indexOf = new Map<string, number>()
  const outlineIndex = (d: string) => {
    let i = indexOf.get(d)
    if (i === undefined) {
      i = outlines.push(d) - 1
      indexOf.set(d, i)
    }
    return i
  }

  const memory = new Map<string, { pose: FighterPose; startFacing: number }>()
  const jumps: { x: number; y: number; from: number }[] = []
  const out = frames.map((f, at): SceneFrame => {
    const sprites: SceneSprite[] = []
    for (const track of TRACKS) {
      const p = track.poseAt(f)
      if (!p) continue
      const c = characters[p.ckind]
      const anim = animationName(p.ckind, p.action)
      const before = memory.get(track.key)
      // Turnaround animations flip partway through; keep the facing the move started with.
      const isSameMove = before?.pose.action === p.action && before.pose.animFrame <= p.animFrame
      const startFacing = isSameMove ? before.startFacing : p.facing
      memory.set(track.key, { pose: p, startFacing })
      const isNewState = before ? !isSameState(before.pose, p) : p.animFrame < 1
      if (isNewState && isDoubleJump(p)) jumps.push({ x: p.x, y: p.y, from: at })
      const facing = followsFacing(anim) ? p.facing : startFacing
      const list = loaded.get(p.ckind)?.get(anim) ?? []
      const d = list.length ? list[Math.floor(Math.max(0, p.animFrame)) % list.length] : ''
      const turn = rotation(anim, p, facing, before?.pose)
      const sprite: SceneSprite = {
        o: d ? outlineIndex(d) : -1,
        t:
          `translate(${p.x} ${p.y})` +
          (turn ? ` rotate(${turn.toFixed(1)} 0 8)` : '') +
          ` ${sized(c.scale, facing)}`,
        you: track.you,
        x: p.x,
        y: p.y,
      }
      if (p.follower) sprite.follower = true
      if (p.invul) sprite.invul = true
      if (p.fall) sprite.fall = p.fall
      if (p.hasFloat) sprite.hasFloat = true
      if (p.float) sprite.float = p.float
      if (p.weave) sprite.weave = p.weave
      if (p.jumps) sprite.jumps = p.jumps
      if (p.fall && isDoubleJump(p)) sprite.losesFastFall = true
      if (p.action <= LAST_DEAD) sprite.isGone = true
      if (SHIELD_ANIMATIONS.has(anim)) {
        const size = c.shieldSize * (((p.shield ?? FULL_SHIELD) / FULL_SHIELD) * 0.85 + 0.15)
        sprite.shield = [p.x + c.shieldOffset[0] * p.facing, p.y + c.shieldOffset[1], size]
      }
      const hitboxes = hitboxesOf(p, startFacing)
      if (hitboxes.length) sprite.hitboxes = hitboxes
      sprites.push(sprite)
    }
    const frame: SceneFrame = { sprites, percents: [Math.floor(f.hmn[0].percent), Math.floor(f.cpu[0].percent)] }
    if (f.items) frame.items = f.items
    if (f.moved?.fountain) {
      const [left, right] = f.moved.fountain
      frame.platforms = STAGES[base.stage].platforms.map(([l, r, y]): Platform => [l, r, l > 0 ? right : r < 0 ? left : y])
    }
    if (f.moved?.stadium) {
      frame.stadium = f.moved.stadium
      frame.platforms = platformsOf(f.moved.stadium)
    }
    if (f.moved?.randall) {
      const [left, height] = f.moved.randall
      frame.randall = [left, left + RANDALL_WIDTH, height]
    }
    const rings = jumps.filter((j) => at - j.from < RING_FRAMES).map(({ x, y, from }) => ({ x, y, age: at - from }))
    if (rings.length) frame.rings = rings
    if (inputs) {
      // The first recorded input is what leads to the second frame.
      const held = (list: ControllerInput[]) => (list.length ? (list[at - 1] ?? NOTHING_PRESSED) : null)
      frame.inputs = [held(inputs.hmn), held(inputs.cpu)]
    }
    return frame
  })
  const ruler = out.length > 1 ? await rulerFor(base.hmn, art) : null
  const scene: Scene = { ...base, outlines, frames: out, air: [airOf(base.hmn), airOf(base.cpu)], jumps: [jumpsOf(base.hmn), jumpsOf(base.cpu)], swings: [swingsFor(base.hmn), swingsFor(base.cpu)], ...(ruler && { ruler }) }
  if (!around) return scene
  // Only what happened. That close to the floor, about as many of them jump first as don't.
  const withDown = (states: FrameState[], poses: FighterPose[]) =>
    states.map((s, i): FrameState => {
      const next = s.kind === 'hitstun' ? states.slice(i + 1).find((n) => n.name !== 'Tumble') : undefined
      const p = next && next.from <= s.to + TOO_LATE ? poses[next.from] : undefined
      const d = p && isOnTheFloor(p.action) && loaded.get(p.ckind)?.get(animationName(p.ckind, LYING))?.[0]
      return p && d ? { ...s, down: { at: next!.from, o: outlineIndex(d), t: sized(characters[p.ckind].scale, p.facing) } } : s
    })
  const [hmn, cpu] = (['hmn', 'cpu'] as const).map((side) => {
    const poses = frames.map((f) => f[side][0])
    const states = withDown(statesOf(poses, around[side].lead, around[side].tail), poses)
    return { poses, states: inputs?.[side].length ? withLMisses(states, out.map((f) => f.inputs![side === 'hmn' ? 0 : 1]), (at) => Boolean(poses[at]?.lag)) : states }
  })
  const known: Scene = { ...scene, states: [withConnections(hmn.states, cpu.states, hmn.poses), withConnections(cpu.states, hmn.states, cpu.poses)] }
  return { ...known, punishes: punishesOf(known) }
}
