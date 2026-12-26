/** What distances in a clip are compared with: their own character, standing still. */
import { ckindName } from '../gcmemcard/tmceExportHeader'
import { animationName, characters, type ArtStore } from './art'

export type Ruler = {
  name: string
  outline: string
  /** SVG transform that stands it on 0, 0. */
  t: string
  /** In game units, feet to the top of the head. */
  height: number
}

const WAIT = 14
/** Where the feet are in every outline. */
const FEET = 500
/** Which of a command's numbers is the y it ends on, and how many it takes at a time. */
const SHAPE: Record<string, [y: number, size: number]> = { m: [1, 2], l: [1, 2], h: [-1, 1], v: [0, 1], c: [5, 6], s: [3, 4], q: [3, 4], t: [1, 2], a: [6, 7] }

const NUMBER = '[-+]?(?:\\d*\\.\\d+|\\d+\\.?)(?:e[-+]?\\d+)?'
/** An arc's two flags can be written with nothing after them, so they'd read as part of the next number. */
const ARC = new RegExp(`(${NUMBER})[\\s,]*(${NUMBER})[\\s,]*(${NUMBER})[\\s,]*([01])[\\s,]*([01])[\\s,]*(${NUMBER})[\\s,]*(${NUMBER})`, 'gi')

/** The highest point an outline goes through; up is less. */
export function topOf(outline: string): number {
  let y = 0
  let start = 0
  let top = Infinity
  for (const [, letter, rest] of outline.matchAll(/([a-df-z])([^a-df-z]*)/gi)) {
    const kind = letter.toLowerCase()
    if (kind === 'z') {
      y = start
      continue
    }
    const [at, size] = SHAPE[kind]
    const numbers = (kind === 'a' ? [...rest.matchAll(ARC)].flatMap((m) => m.slice(1)) : (rest.match(new RegExp(NUMBER, 'gi')) ?? [])).map(Number)
    if (at < 0) continue
    for (let i = 0; i + size <= numbers.length; i += size) {
      y = numbers[i + at] + (letter === kind ? y : 0)
      if (kind === 'm' && i === 0) start = y
      top = Math.min(top, y)
    }
  }
  return top
}

/** Null when there's no art for them. */
export async function rulerFor(ckind: number, art: Pick<ArtStore, 'load'>): Promise<Ruler | null> {
  const anim = animationName(ckind, WAIT)
  const outline = (await art.load(ckind, new Set([anim]))).get(anim)?.[0]
  if (!outline) return null
  const { scale } = characters[ckind]
  return { name: ckindName(ckind) ?? 'character', outline, t: `scale(${scale}) scale(.1 -.1) translate(-500 -${FEET})`, height: ((FEET - topOf(outline)) / 10) * scale }
}
