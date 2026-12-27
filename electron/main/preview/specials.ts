/** Every special, counted from the press. Built by scripts/build-specials.py, which says where it all comes from. */
import data from './specials.json'
import outOfShield from './outOfShield.json'

type Part = [action: number, framesBefore: number, firstAnimFrame: number]
export type Special = {
  /** "neutralB", or "sideB 2 up" for a swing after the first. */
  name: string
  /** What people call it: "Shieldbreaker". */
  called: string
  /** Not there when its frames aren't known. */
  where?: 'ground' | 'air'
  /** The shortest way through it. 0 when it isn't known. */
  length: number
  hits: [first: number, last: number][]
  /** The action states it goes through. */
  parts: Part[]
  /** When what it throws comes out. */
  shot?: number
  invul?: [first: number, last: number]
  note?: string
  /** It goes on for longer than `length`, by how much depends. */
  isOpen?: true
  /** The hitboxes grab, or start the real hit. */
  isTouch?: true
}
const specials = data.specials as unknown as Record<string, Special[]>

export const specialsOf = (ckind: number): Special[] => specials[ckind] ?? []

/** Which animation it's in on its nth frame, from 1. */
export function poseOn(special: Special, n: number): { action: number; animFrame: number } {
  const [action, before, first] = special.parts.findLast(([, before]) => n > before)!
  return { action, animFrame: n - 1 - before + first }
}

const range = ([a, b]: [number, number]) => (a === b ? `${a}` : `${a}-${b}`)

function describe(s: Special): string {
  const said = [
    s.length > 0 && !s.isOpen && `${s.length} frames`,
    s.hits.length > 0 && `${s.isTouch ? 'grab or touch boxes' : 'hitboxes'} ${s.hits.map(range).join(', ')}`,
    s.shot !== undefined && `projectile out on ${s.shot}`,
    s.invul && `invul ${range(s.invul)}`,
  ].filter(Boolean)
  return [said.join(', '), s.note].filter(Boolean).join('. ')
}

/** One line each. On the ground and in the air are together when they're the same. */
export function describeSpecials(list: Special[]): string[] {
  const out: string[] = []
  for (const s of list) {
    if (s.where === 'air' && list.some((g) => g.name === s.name && g.where === 'ground' && describe(g) === describe(s))) continue
    const other = list.find((o) => o.name === s.name && o.where !== s.where)
    const only = s.where && (!other || describe(other) !== describe(s)) ? ` ${s.where === 'air' ? 'in the air' : 'on the ground'}` : ''
    out.push(`${s.name}${only} (${s.called}): ${describe(s)}`)
  }
  return out
}

const MARTH = 9
type Point = [x: number, y: number]
/** On the way in: units a frame before the press, x the way it faces. */
type Going = { inAir: boolean; vx: number; vy: number; /** Another sideB since they were last on the ground. */ isAgain: boolean }

const upBOnGround = (outOfShield.upB as unknown as Record<string, [number, Point[]]>)[MARTH][1]
/** The rise on each frame, from the first. Sideways it's what their speed leaves, plus this. */
const UP_B: Point[] = [[0, -0.08], [0, -0.25], [0, -0.51], [0, -0.85], [0, -1.27], [1.2, 13.05], [1.8, 28.48], [2.1, 37.06], [2.3, 39.48], [2.6, 41.51]]
const GRAVITY = 0.085

/** Speed kept on the first frame, then slowing down by the same amount every frame. */
function slide(v: number, keeps: number, slows: number, frames: number): number {
  let x = 0
  let speed = Math.abs(v) * keeps
  for (let i = 0; i < frames; i++) x += speed = Math.max(0, speed - slows)
  return x * Math.sign(v)
}

/**
 * Where the nth frame of it is, from where they were the frame before the press. Null for the ones that haven't been worked
 * out. These are fitted to 427 replays, and Marth's shieldbreaker and sideB match them to a tenth of a unit.
 */
export function motionOf(ckind: number, name: string, { inAir, vx, vy, isAgain }: Going, n: number): Point | null {
  if (ckind !== MARTH) return inAir ? [slide(vx, name === 'downB' && ckind === 15 ? 0.93 : 0.55, 0, n), 0] : [0, 0]
  if (name === 'upB') {
    const [x, y] = (inAir ? UP_B : upBOnGround)[Math.min(n, inAir ? UP_B.length : upBOnGround.length) - 1]
    return [x + (inAir ? slide(vx, 0.65, 0, n) : 0), y]
  }
  if (!inAir) return [0, 0]
  if (name === 'neutralB') return [slide(vx, 0.8, 0.02, n), n * Math.max(0, vy) - (GRAVITY * n * (n + 1)) / 2]
  if (name === 'sideB') return [slide(vx, 0.8, 0.0025, n), (isAgain ? 0 : n) - (0.06 * n * (n + 1)) / 2]
  return null
}
