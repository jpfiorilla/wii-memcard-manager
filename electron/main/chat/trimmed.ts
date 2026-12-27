/** Answers from before a clip was trimmed, with their frames counted from where it starts now. */
import { POINTED } from '../../../src/components/preview/marks'
import type { Turn } from './types'

const GONE = 'a part you trimmed off'
const FRAMES = new RegExp(`${POINTED.source}|\\[(\\d+)(?:(\\s*[-\u2013]\\s*)(\\d+))?\\]`, 'g')

function moveFrames(answer: string, by: number): string {
  return answer.replace(FRAMES, (_all, words?: string, mark?: string, from?: string, dash?: string, to?: string) => {
    if (words !== undefined && mark !== undefined) {
      const moved = mark.replace(/\d+/g, (n) => `${Number(n) + by}`)
      // Without anywhere to point, it's only words.
      return /(^|\D)(0|-\d+)/.test(moved) ? words : `[${words}](${moved})`
    }
    const [first, last] = [Number(from) + by, Number(to ?? from) + by]
    return first < 1 ? GONE : to ? `[${first}${dash}${last}]` : `[${first}]`
  })
}

/** `start` is the first frame of the clip that's left, from 0. What's kept isn't changed, so untrimming brings it all back. */
export function asTrimmed(turns: Turn[], start: number): Turn[] {
  return turns.map((t) => {
    const by = (t.start ?? 0) - start
    if (!by) return t
    const { frame, tried, ...rest } = t
    return {
      ...rest,
      answer: moveFrames(t.answer, by),
      ...(frame !== undefined && frame + by >= 1 && { frame: frame + by }),
      ...(tried && tried.from + by >= 0 && { tried: { ...tried, from: tried.from + by, rows: tried.rows.map((r) => ({ ...r, cells: r.cells.map((c) => c && { ...c, on: c.on + by }) })) } }),
    }
  })
}

/** The same answers about the same moment, in something that starts `by` frames earlier. Only where they were asked from moves. */
export const turnsFrom = (turns: Turn[], by: number): Turn[] =>
  turns.map(({ start = 0, ...turn }) => ({ ...turn, ...(start + by !== 0 && { start: start + by }) }))
