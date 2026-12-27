/**
 * What could have punished a hit on shield. For everyone who is plus after one, it tries each move they have out of shield on
 * every frame they could have started it, against where the other one really was. Stories are in docs/stories/fgc.md, and how
 * often it's right in docs/stories/out-of-shield.md.
 */
import { facingOf } from '../../../src/components/preview/outline'
import { shieldsOf } from '../../../src/components/preview/plusMinus'
import type { Punish, PunishMove } from '../../../src/components/preview/punishes'
import { groundUnder } from '../../../src/components/preview/stages'
import { AERIALS } from '../../../src/components/preview/tries'
import { moveData } from './frameStates'
import { hitboxesOf, type Hitbox } from './hitboxes'
import data from './outOfShield.json'
import type { FighterPose } from './readSavestate'
import type { Scene, SceneSprite } from './scene'
import { ACTIONS, SURE, distanceTo, shapeOn, spriteOf, sweep, type Who } from './whatIf'

type Jump = [shortHop: number, fullHop: number, gravity: number, fallSpeed: number, airSpeed: number, airAccel: number, friction: number]
const JUMPS = data.jumps as unknown as Record<string, Jump>
const UP_BS = data.upB as unknown as Record<string, [action: number, path: [x: number, y: number][]]>

const GRAB = 212
/** Fox and Falco, in the air. */
const SHINE = 365
const SPACIES = [2, 20]
/** Anything out of shield but a grab goes through a jump, and it takes a frame of that before it can be cancelled. */
const CANCEL = 1
/** How fast a jump goes sideways to begin with, unless they're slower than that in the air. Measured: 0.7 to 0.95. */
const JUMP_DRIFT = 0.7
/** They slow down quicker than their friction says after a hit on shield. Measured. */
const SLOWER = 1.5
/** Nothing here takes longer. */
const MOST_FRAMES = 30
/** Further than this from the middle of someone and nothing reaches. */
const FAR = 45

type Bounds = [left: number, bottom: number, right: number, top: number]
type Seen = { shape: ReturnType<typeof shapeOn>; bounds: Bounds }
/** Every move is tried against the same few frames, so what's on them is only worked out once. */
export type Looks = Map<number, Seen>
function look(looks: Looks, scene: Scene, who: Who, at: number, them: SceneSprite): Seen {
  const known = looks.get(at)
  if (known) return known
  const shape = shapeOn(scene, who, at, them)
  const bounds: Bounds = [Infinity, Infinity, -Infinity, -Infinity]
  for (const [x, y] of shape) {
    bounds[0] = Math.min(bounds[0], x)
    bounds[1] = Math.min(bounds[1], y)
    bounds[2] = Math.max(bounds[2], x)
    bounds[3] = Math.max(bounds[3], y)
  }
  const seen = { shape, bounds }
  looks.set(at, seen)
  return seen
}
const isNear = ([left, bottom, right, top]: Bounds, x: number, y: number, by: number) => x > left - by && x < right + by && y > bottom - by && y < top + by

type Step = { x: number; y: number; hitboxes: Hitbox[] }
type Place = (n: number) => { x: number; y: number }
type Plan = { move: PunishMove; steps: Step[] }

const boxes = (ckind: number, action: number, animFrame: number, x: number, y: number, facing: number) => hitboxesOf({ ckind, x, y, action, animFrame } as FighterPose, facing)

/** Everything `ckind` can do out of shield, frame by frame, as if they stood on 0, 0. The first step is the first frame they could act. */
export function plansOf(ckind: number, facing: number, towards: number): Plan[] {
  const plans: Plan[] = []
  const add = (move: PunishMove, step: (n: number) => Step) => plans.push({ move, steps: Array.from({ length: MOST_FRAMES }, (_, n) => step(n)) })
  const idle: Step = { x: 0, y: 0, hitboxes: [] }

  // The one move that counts from 0.
  add('grab', (n) => ({ x: 0, y: 0, hitboxes: boxes(ckind, GRAB, n, 0, 0, facing) }))
  add('upSmash', (n) => (n < CANCEL ? idle : { x: 0, y: 0, hitboxes: boxes(ckind, ACTIONS.upSmash, n - CANCEL + 1, 0, 0, facing) }))
  const upB = UP_BS[ckind]
  if (upB)
    for (const way of [facing, -facing])
      add('upB', (n) => {
        const at = upB[1][n - CANCEL]
        if (!at) return idle
        const [x, y] = [at[0] * way, at[1]]
        return { x, y, hitboxes: boxes(ckind, upB[0], n - CANCEL + 1, x, y, way) }
      })

  const { jumpsquat } = moveData(ckind)
  const [shortHop, fullHop, gravity, fallSpeed, airSpeed, airAccel] = JUMPS[ckind]
  const inAir = (hop: number, drift: number) => {
    const path = [{ x: 0, y: 0 }]
    let [vx, vy] = [Math.min(JUMP_DRIFT, airSpeed), hop]
    while (path.length <= MOST_FRAMES) {
      const last = path[path.length - 1]
      path.push({ x: last.x + vx * drift, y: last.y + vy })
      vx = Math.min(airSpeed, vx + airAccel)
      vy = Math.max(-fallSpeed, vy - gravity)
    }
    return path.slice(1)
  }
  for (const hop of [shortHop, fullHop])
    for (const drift of [towards, 0]) {
      const path = inAir(hop, drift)
      for (const move of AERIALS)
        add(move, (n) => {
          const k = n - jumpsquat
          return k < 0 || path[k].y <= 0 ? idle : { ...path[k], hitboxes: boxes(ckind, ACTIONS[move], k + 1, path[k].x, path[k].y, facing) }
        })
      if (SPACIES.includes(ckind)) add('shine', (n) => (n === jumpsquat ? { ...path[0], hitboxes: boxes(ckind, SHINE, 1, path[0].x, path[0].y, facing) } : idle))
    }
  return plans
}

/** Where they'd slide to from a frame they were still in shield on, n frames later. */
export function slideFrom(scene: Scene, who: Who, at: number): Place | null {
  const [now, before] = [spriteOf(scene, who, at), spriteOf(scene, who, at - 1)]
  if (!now) return null
  const speed = before ? now.x - before.x : 0
  const slowing = JUMPS[who === 'you' ? scene.hmn : scene.cpu][6] * SLOWER
  const frames = Math.floor(Math.abs(speed) / slowing)
  return (n) => {
    const k = Math.min(n, frames)
    return { x: now.x + Math.sign(speed) * (Math.abs(speed) * k - (slowing * k * (k + 1)) / 2), y: now.y }
  }
}

/** The frame it hits if they start it on `start`, or null when it's not before `until`. */
export function hitsOn(scene: Scene, who: Who, { move, steps }: Plan, start: number, until: number, place: Place, looks: Looks = new Map()): number | null {
  const them: Who = who === 'you' ? 'them' : 'you'
  // Getting grabbed only shows a frame after it connects, so they'd be out of there if they could act on that one.
  const late = move === 'grab' ? 1 : 0
  for (let n = 0; n < steps.length && start + n + late < until; n++) {
    const { hitboxes } = steps[n]
    if (!hitboxes.length) continue
    const target = spriteOf(scene, them, start + n)
    const origin = place(n)
    if (!target || target.invul || target.o < 0 || (target.shield && move !== 'grab') || Math.hypot(target.x - origin.x, target.y - origin.y) > FAR) continue
    const { shape, bounds } = look(looks, scene, them, start + n, target)
    const before = steps[n - 1]?.hitboxes
    for (const [i, box] of hitboxes.entries())
      for (const [bx, by] of sweep(box, before?.length === hitboxes.length ? before[i] : undefined)) {
        const [x, y] = [bx + origin.x, by + origin.y]
        if (isNear(bounds, x, y, box[2]) && box[2] - distanceTo(scene, them, shape, target, [x, y]) >= SURE) return start + n
      }
  }
  return null
}

/** They got them anyway, in time or a little late. */
const LATE = 12
const isTaken = (scene: Scene, side: number, free: number, until: number) =>
  scene.states![1 - side].some((s) => s.from >= free && s.from <= until + LATE && ((s.kind === 'hitstun' && s.counts[0] === 0) || s.name === 'Grabbed' || s.name === 'Dead'))

/** When it's down to a frame, a grab is the one you'd go for. */
const timeOf = ({ move, last }: Punish['moves'][number]) => last + (move === 'grab' ? 1 : 0)

/** Every shield someone was plus on, and what they had. */
export function punishesOf(scene: Scene): Punish[] {
  return shieldsOf(scene).flatMap(({ from, who, free, until, knownTo }): Punish[] => {
    const side = who === 'you' ? 0 : 1
    const states = scene.states![side]
    const stillIn = states.find((s) => from >= s.from && from < s.to)
    if (!stillIn) return []
    // They slide back a bit, but only while they stay in shield.
    const leaves = states.find((s) => s.from >= stillIn.to && !/^(Shield|Powershield|Shieldstun)$/.test(s.name))?.from ?? scene.frames.length
    const at = spriteOf(scene, who, from)
    const ground = at && groundUnder(scene.stage, at.x, at.y, scene.frames[from])
    const isOff = (x: number) => Boolean(ground) && (x < ground![0] || x > ground![1])
    const ckind = side ? scene.cpu : scene.hmn
    const best = new Map<PunishMove, number>()
    const looks: Looks = new Map()
    let plans: Plan[] | undefined
    for (let start = free; start < Math.min(until, knownTo); start++) {
      const lastIn = Math.min(start, leaves) - 1
      const me = spriteOf(scene, who, lastIn)
      const slide = slideFrom(scene, who, lastIn)
      const target = spriteOf(scene, who === 'you' ? 'them' : 'you', start)
      if (!me || !slide || !target) break
      // It starts on the frame after the one they were last in shield on, and for later ones they keep sliding till then.
      const place: Place = (n) => slide(n + start - lastIn)
      // Pushed off the edge, or about to be.
      if (isOff(me.x) || isOff(place(0).x)) break
      plans ??= plansOf(ckind, facingOf(me.t), Math.sign(target.x - me.x) || 1)
      for (const plan of plans) if ((best.get(plan.move) ?? -1) < start && hitsOn(scene, who, plan, start, Math.min(until, knownTo + 1), place, looks) !== null) best.set(plan.move, start)
    }
    const moves = [...best].map(([move, last]) => ({ move, last })).sort((a, b) => timeOf(b) - timeOf(a))
    return [{ from, who, free, until, moves, ...(isTaken(scene, side, free, until) && { isTaken: true as const }) }]
  })
}
