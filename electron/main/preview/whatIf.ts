/**
 * Would another move have hit? It puts the hitboxes of a move where the player really was, frame by frame, and checks them
 * against where the other one really was. Nobody reacts to anything in here, so it only goes as far as the replay still holds.
 *
 * How far to trust it is in docs/stories/eye-for-the-game.md: it was run on every move that really was used in 8 games.
 */
import { facingOf, shapeOf } from '../../../src/components/preview/outline'
import { floorsOn, groundUnder, platformsOn } from '../../../src/components/preview/stages'
import { AERIALS, FREE_IN_AIR, couldStart, isAerial, isInAir, isSpecial, movesFor, type Cell, type Ghost, type Move, type Special, type Tries, type Verdict } from '../../../src/components/preview/tries'
import { animationName, characters, type ArtStore } from './art'
import { moveData, type FrameState } from './frameStates'
import { hitboxesOf, type Hitbox } from './hitboxes'
import { jumps } from './outOfShield.json'
import type { FighterPose } from './readSavestate'
import type { Scene, SceneSprite } from './scene'
import { motionOf, poseOn, specialsOf } from './specials'

type Point = [x: number, y: number]
export type Who = 'you' | 'them'

export const ACTIONS: Record<Exclude<Move, Special>, number> = { nAir: 65, fAir: 66, bAir: 67, upAir: 68, dAir: 69, jab: 44, fTilt: 53, upTilt: 56, dTilt: 57, fSmash: 60, upSmash: 63, dSmash: 64 }
/** What can go on during an aerial without changing where it goes. */
const SAME_FLIGHT = new Set<string>([...FREE_IN_AIR].filter((n) => n !== 'Double jump').concat(AERIALS))
/** Longer than any of these moves. */
const MOST_FRAMES = 60
/** Outlines aren't exactly what the game checks, so anything this near either way is too close to say. */
export const SURE = 1
/** Less than this into them is a hand or a foot. Still nearly always a hit, but there was no room to spare. */
const SOLID = 2.5

const sideOf = (who: Who) => (who === 'you' ? 0 : 1)
const other = (who: Who): Who => (who === 'you' ? 'them' : 'you')
const ckindOf = (scene: Scene, who: Who) => (who === 'you' ? scene.hmn : scene.cpu)
export const spriteOf = (scene: Scene, who: Who, at: number): SceneSprite | undefined => scene.frames[at]?.sprites.find((s) => s.you === (who === 'you') && !s.follower && !s.isGone)
const startsHit = (s: FrameState) => (s.kind === 'hitstun' && s.counts[0] === 0) || s.kind === 'shieldstun' || s.name === 'Grabbed' || s.name === 'Dead'

/** The last frame the replay still says where both would be. After that something happened that wouldn't have, or they went another way. */
function lastSure(scene: Scene, who: Who, move: Move, at: number): number {
  let last = Math.min(scene.frames.length, at + MOST_FRAMES) - 1
  for (const states of scene.states ?? []) for (const s of states) if (s.from > at && startsHit(s)) last = Math.min(last, s.from)
  if (isAerial(move)) for (const s of scene.states?.[sideOf(who)] ?? []) if (s.from > at && !startsHit(s) && !SAME_FLIGHT.has(s.name)) last = Math.min(last, s.from - 1)
  return last
}

/** Marth, Roy, Link and Young Link: the outlines have their sword in them, and even the trail it leaves. */
const SWORDS = new Set([6, 9, 21, 23])
/** About where the rest of them is, from the middle and up from the ground. */
const BODY = { across: 9, up: 17, down: 2 }

/** From a point to someone, 0 inside them. */
export function distanceTo(scene: Scene, who: Who, shape: Point[], them: SceneSprite, [x, y]: Point): number {
  const away = distance(shape, [x, y])
  if (!SWORDS.has(ckindOf(scene, who))) return away
  const aside = Math.max(0, Math.abs(x - them.x) - BODY.across)
  const over = Math.max(0, y - them.y - BODY.up, them.y - BODY.down - y)
  return Math.max(away, Math.hypot(aside, over))
}

/** From a point to a shape, 0 inside it. */
function distance(shape: Point[], [x, y]: Point): number {
  let isInside = false
  let nearest = Infinity
  for (let i = 0, j = shape.length - 1; i < shape.length; j = i++) {
    const [ax, ay] = shape[i]
    const [bx, by] = shape[j]
    if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) isInside = !isInside
    const long = (bx - ax) ** 2 + (by - ay) ** 2
    const along = long ? Math.max(0, Math.min(1, ((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / long)) : 0
    nearest = Math.min(nearest, Math.hypot(ax + along * (bx - ax) - x, ay + along * (by - ay) - y))
  }
  return isInside ? 0 : nearest
}

/** The game checks everything between where a hitbox was and where it is now. */
const SWEEP = [0.25, 0.5, 0.75, 1]
export const sweep = (box: Hitbox, before?: Hitbox): Point[] => (before ? SWEEP.map((k): Point => [before[0] + (box[0] - before[0]) * k, before[1] + (box[1] - before[1]) * k]) : [[box[0], box[1]]])

/** On the frame someone gets hit they're already drawn getting hit, so that's the pose from the frame before, where they are now. */
export function shapeOn(scene: Scene, who: Who, at: number, now: SceneSprite): Point[] {
  const isHit = scene.states?.[sideOf(who)].some((s) => s.from === at && startsHit(s))
  const before = isHit ? spriteOf(scene, who, at - 1) : undefined
  if (!before || before.o < 0) return shapeOf(scene.outlines[now.o], now.t)
  return shapeOf(scene.outlines[before.o], before.t).map(([x, y]) => [x + now.x - before.x, y + now.y - before.y])
}

/** Names of states that end on the ground, so a sideB before them doesn't count any more. */
const TOUCHED_GROUND = /land$|^(Land|Waveland|Stand|Crouch|Dash|Run|Walk|Turn|Jumpsquat|Ledge|Shield|Respawn)/i

const isAirborne = (scene: Scene, who: Who, at: number) => isInAir(scene.states?.[sideOf(who)] ?? [], at) === true

function hasUsedSideB(scene: Scene, who: Who, at: number): boolean {
  const before = (scene.states?.[sideOf(who)] ?? []).filter((s) => s.from < at)
  const since = before.slice(before.findLastIndex((s) => TOUCHED_GROUND.test(s.name)) + 1)
  return since.some((s) => s.name === 'sideB')
}

export const specialHere = (scene: Scene, who: Who, move: Move, at: number) => {
  const where = isAirborne(scene, who, at) ? 'air' : 'ground'
  return specialsOf(ckindOf(scene, who)).find((s) => s.name === move && s.where === where)
}

/** A special moves them its own way, from however fast they were going. They'd turn to face the other one for it. */
function specialFlight(scene: Scene, who: Who, move: Special, at: number, last: number, faces?: number) {
  const special = specialHere(scene, who, move, at)
  const from = spriteOf(scene, who, at - 1) ?? spriteOf(scene, who, at)
  const them = spriteOf(scene, other(who), at)
  if (!special || !from || !them) return []
  const earlier = spriteOf(scene, who, at - 2) ?? from
  const facing = faces ?? (them.x < from.x ? -1 : 1)
  const ckind = ckindOf(scene, who)
  const going = { inAir: isAirborne(scene, who, at), vx: (from.x - earlier.x) * facing, vy: from.y - earlier.y, isAgain: hasUsedSideB(scene, who, at) }
  let floor = -Infinity
  const out: { pose: FighterPose; hitboxes: Hitbox[] }[] = []
  for (let n = 1; at + n - 1 <= last; n++) {
    const moved = motionOf(ckind, move, going, n)
    if (!moved) break
    const x = from.x + moved[0] * facing
    let y = from.y + moved[1]
    // It goes on when they land in it.
    const before = out[out.length - 1]?.pose.y ?? from.y
    for (const height of [...floorsOn(scene.frames[at + n - 1], x), ...heightsOf(scene, at + n - 1, x)]) if (before >= height - 0.01 && y < height && groundUnder(scene.stage, x, height, scene.frames[at + n - 1])) floor = height
    y = Math.max(y, floor)
    const pose = { ckind, x, y, facing, ...poseOn(special, n) } as FighterPose
    out.push({ pose, hitboxes: hitboxesOf(pose, facing) })
  }
  return out
}

const heightsOf = (scene: Scene, at: number, x: number) => platformsOn(scene.stage, scene.frames[at]).filter(([l, r]) => x >= l && x <= r).map(([, , height]) => height)

/** How much slower they slide every frame on the ground. It's the same walking, standing or in a move: measured. */
const tractionOf = (ckind: number) => (jumps as unknown as Record<string, number[]>)[ckind][6]

/** On the ground they keep the speed they had, and lose some every frame, up to the edge. */
function slideOf(scene: Scene, who: Who, at: number): (n: number) => number {
  const start = spriteOf(scene, who, at)!
  const [before, earlier] = [spriteOf(scene, who, at - 1), spriteOf(scene, who, at - 2)]
  if (!before || !earlier) return () => start.x
  const traction = tractionOf(ckindOf(scene, who))
  const slid = [before.x]
  let speed = before.x - earlier.x
  return (n) => {
    while (slid.length <= n + 1) {
      const x = slid[slid.length - 1]
      speed = Math.sign(speed) * Math.max(0, Math.abs(speed) - traction)
      const isOn = groundUnder(scene.stage, x + speed, before.y, scene.frames[at])
      slid.push(isOn || !groundUnder(scene.stage, x, before.y, scene.frames[at]) ? x + speed : x)
    }
    return slid[n + 1]
  }
}

/** The way they'd face. The C-stick turns them around for an fSmash, and anything out of a turn goes the new way, even before they look it. */
function facingFor(scene: Scene, who: Who, move: Move, at: number): 1 | -1 {
  const me = spriteOf(scene, who, at)!
  const states = scene.states?.[sideOf(who)] ?? []
  const now = states.find((s) => at >= s.from && at < s.to)
  // They really did it there.
  if (isAerial(move) || (now?.from === at && now.name.toLowerCase() === move.toLowerCase())) return facingOf(me.t)
  const them = spriteOf(scene, other(who), at)
  if (move === 'fSmash' && them && them.x !== me.x) return them.x < me.x ? -1 : 1
  const old = now?.name === 'Turn' ? spriteOf(scene, who, now.from - 1) : undefined
  return old ? (facingOf(old.t) === 1 ? -1 : 1) : facingOf(me.t)
}

/** Where it would be, frame by frame. In the air they go the way they went, and on the ground they slide to a stop. */
function flightOf(scene: Scene, who: Who, move: Move, at: number, last: number, faces?: number) {
  if (isSpecial(move)) return specialFlight(scene, who, move, at, last, faces)
  const start = spriteOf(scene, who, at)
  if (!start) return []
  const facing = faces ?? facingFor(scene, who, move, at)
  const slide = isAerial(move) ? undefined : slideOf(scene, who, at)
  return Array.from({ length: last - at + 1 }, (_, n) => {
    const s = slide ? { x: slide(n), y: start.y } : (spriteOf(scene, who, at + n) ?? start)
    const pose = { ckind: ckindOf(scene, who), x: s.x, y: s.y, facing, action: ACTIONS[move], animFrame: n + 1 } as FighterPose
    return { pose, hitboxes: hitboxesOf(pose, facing) }
  })
}

/** Exported for checking it against moves that did happen. */
export function tryMove(scene: Scene, who: Who, move: Move, at: number, faces?: number): NonNullable<Cell> {
  const data = isSpecial(move) ? specialHere(scene, who, move, at) : moveData(ckindOf(scene, who)).moves.find((m) => m.name.toLowerCase() === move.toLowerCase())
  const last = lastSure(scene, who, move, at)
  if (!data?.hits.length) return { verdict: 'unknown', on: at }
  const flight = flightOf(scene, who, move, at, last, faces)
  let deepest = -Infinity
  let nearestOn = Math.min(last, at + data.hits[0][0] - 1)
  let touches: number | undefined
  let shield: number | undefined
  flight.forEach(({ hitboxes }, n) => {
    const them = spriteOf(scene, other(who), at + n)
    if (!hitboxes.length || !them || them.invul || them.o < 0) return
    const shape = shapeOn(scene, other(who), at + n, them)
    const before = flight[n - 1]?.hitboxes
    hitboxes.forEach((box, i) => {
      for (const p of sweep(box, before?.length === hitboxes.length ? before[i] : undefined)) {
        const depth = box[2] - distanceTo(scene, other(who), shape, them, p)
        if (depth > 0) touches ??= at + n
        if (depth > deepest) [deepest, nearestOn] = [depth, at + n]
        if (them.shield && Math.hypot(p[0] - them.shield[0], p[1] - them.shield[1]) < box[2] + them.shield[2]) shield ??= at + n
      }
    })
  })
  if (shield !== undefined && (touches === undefined || shield <= touches)) return { verdict: 'shield', on: shield }
  if (deepest >= SURE) return { verdict: 'hits', on: touches!, ...(deepest < SOLID && { isBarely: true as const }) }
  if (deepest > -SURE) return { verdict: 'close', on: nearestOn }
  return { verdict: last - at + 1 >= data.hits[data.hits.length - 1][1] ? 'misses' : 'unknown', on: nearestOn }
}

/** Every move they could have pressed on each of these frames, or just the ones given. Frames count from 0, and `to` is the last. */
export function tryMoves(scene: Scene, who: Who, from: number, to: number, only?: Move[]): Tries {
  const states = scene.states?.[sideOf(who)] ?? []
  const all = movesFor(ckindOf(scene, who))
  const rows = (only?.filter((m) => all.includes(m)) ?? all).map((move) => ({
    move,
    cells: Array.from({ length: to - from + 1 }, (_, i): Cell => {
      const at = from + i
      if (!couldStart(states, move, at)) return null
      const me = spriteOf(scene, who, at)
      const isTurned = move === 'fSmash' && me && facingFor(scene, who, move, at) !== facingOf(me.t)
      return { ...tryMove(scene, who, move, at), ...(isTurned && { isTurned: true as const }) }
    }),
  }))
  return { who, from, rows: rows.filter((r) => only || r.cells.some(Boolean)) }
}

const SAYS: Record<Verdict, (on: string) => string> = {
  hits: (on) => `hits, on ${on}`,
  close: (on) => `too close to say, nearest on ${on}`,
  misses: () => 'misses',
  shield: (on) => `hits their shield, on ${on}`,
  unknown: () => "can't say, the clip goes another way before it's over",
}

/** In words for Claude, frames from 1. */
export function describeTries({ from, rows }: Tries): string {
  return rows
    .map(({ move, cells }) => {
      const runs: { a: number; b: number; cell: Cell; first: number; last: number }[] = []
      cells.forEach((cell, i) => {
        const run = runs[runs.length - 1]
        if (run && run.cell?.verdict === cell?.verdict && run.cell?.isBarely === cell?.isBarely && run.cell?.isTurned === cell?.isTurned) Object.assign(run, { b: i, last: cell?.on ?? 0 })
        else runs.push({ a: i, b: i, cell, first: cell?.on ?? 0, last: cell?.on ?? 0 })
      })
      const range = (a: number, b: number) => (a === b ? `${a + 1}` : `${Math.min(a, b) + 1}-${Math.max(a, b) + 1}`)
      return `${move}: ${runs.map((r) => `pressed on ${range(from + r.a, from + r.b)} ${r.cell?.isBarely ? 'barely ' : ''}${r.cell ? SAYS[r.cell.verdict](range(r.first, r.last)) : "couldn't, still in something"}${r.cell?.isTurned ? ', turned around with the C-stick' : ''}`).join('; ')}`
    })
    .join('\n')
}

/** What to draw for one of them, up to where it lands or comes closest. */
export async function ghostOf(scene: Scene, art: Pick<ArtStore, 'load'>, who: Who, move: Move, at: number): Promise<Ghost> {
  const { verdict, on, isBarely } = tryMove(scene, who, move, at)
  const ckind = ckindOf(scene, who)
  const { scale } = characters[ckind]
  const flight = flightOf(scene, who, move, at, on)
  const loaded = await art.load(ckind, new Set(flight.map(({ pose }) => animationName(ckind, pose.action))))
  const outlines: string[] = []
  const frames = flight.map(({ pose, hitboxes }) => {
    const drawn = loaded.get(animationName(ckind, pose.action)) ?? []
    return {
      o: drawn.length ? outlines.push(drawn[Math.min(drawn.length - 1, pose.animFrame)]) - 1 : -1,
      t: `translate(${pose.x} ${pose.y}) scale(${scale * pose.facing} ${scale}) scale(.1 -.1) translate(-500 -500)`,
      hitboxes,
    }
  })
  return { who, move, from: at, outlines, frames, verdict, on, ...(isBarely && { isBarely }) }
}
