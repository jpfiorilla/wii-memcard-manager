/** Whether the numbers in an answer come from somewhere. */
import { withoutMarks } from '../../../src/components/preview/marks'

const NUMBER = /\d+(?:\.\d+)?/g
/** Small enough to be counting things: "two hits", "the 1st one". */
const JUST_COUNTING = 3

export const numbersIn = (text: string): number[] => (text.match(NUMBER) ?? []).map(Number)

/** Every number in what it was shown, plus the frames inside the parts it looked at. */
export function knownNumbers(shown: string[], looked: [from: number, to: number][] = []): Set<number> {
  const known = new Set(shown.flatMap(numbersIn))
  for (const [from, to] of looked) for (let n = from; n <= to; n++) known.add(n)
  return known
}

/** The numbers that aren't known, or the distance between two known ones the answer also gives. */
export function uncheckedNumbers(written: string, known: Set<number>, frameCount: number): number[] {
  // What words point at is checked by the app, which only draws what the clip has.
  const answer = withoutMarks(written)
  const isKnown = (n: number) => known.has(n) || known.has(Math.round(n))
  const all = [...new Set(numbersIn(answer))]
  const sure = all.filter(isKnown)
  const between = new Set(sure.flatMap((a) => sure.flatMap((b) => (a > b ? [a - b, a - b + 1] : []))))
  const buttons = new Set([...answer.matchAll(/\[(\d+)(?:-(\d+))?\]/g)].flatMap((m) => [m[1], m[2]]).filter(Boolean).map(Number))
  return all.filter((n) => (buttons.has(n) ? n < 1 || n > frameCount || !known.has(n) : n > JUST_COUNTING && !isKnown(n) && !between.has(n)))
}
