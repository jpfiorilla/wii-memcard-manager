/**
 * How a game went, straight out of its replay: when each stock was lost and at what percent, and who had any left. Like
 * clips/find.ts it doesn't go through slippi-js, because there are hundreds of replays. Pure, so it is unit-tested.
 */
import { FIRST, stocksOf } from '../clips/find'

const EVENT_SIZES = 0x35
const POST_FRAME = 0x38
const GAME_END = 0x39
/** Someone held L, R, A and Start. */
const NO_CONTEST = 7
const NOBODY = 0xff

/** Counted from 0 on the first frame the app shows, FIRST. `to` is the frame they died on, or the last one of the game. */
export type GameStock = { who: 'you' | 'them'; from: number; to: number; percent: number; isLost: boolean }
export type Course = { length: number; stocks: GameStock[]; /** Stocks left: yours, then theirs. */ left: [number, number]; /** Null when nobody ran out and nobody quit. */ winner: 'you' | 'them' | null }

type Side = { actions: number[]; percents: number[]; stocks: number }

/** Null when it isn't a game between those two ports with something in it. */
export function courseOf(slp: Buffer, you: number, them: number): Course | null {
  const raw = slp.indexOf('raw[$U#l')
  if (raw < 0) return null
  const length = slp.readUInt32BE(raw + 8)
  let at = raw + 12
  const end = length ? Math.min(slp.length, at + length) : slp.length
  if (slp[at] !== EVENT_SIZES) return null
  const sizes = new Map<number, number>()
  for (let i = at + 2; i + 2 < at + 1 + slp[at + 1]; i += 3) sizes.set(slp[i], slp.readUInt16BE(i + 1))
  at += 1 + slp[at + 1]

  const sides = new Map<number, Side>([you, them].map((port) => [port, { actions: [], percents: [], stocks: 0 }]))
  let last = -1
  let quitter: number | null = null
  while (at < end) {
    const size = sizes.get(slp[at])
    if (size === undefined || at + size >= end + 1) break
    if (slp[at] === POST_FRAME && slp[at + 6] === 0) {
      const side = sides.get(slp[at + 5])
      const frame = slp.readInt32BE(at + 1) - FIRST
      // Online the same frame can be in there more than once. The last one is what happened.
      if (side && frame >= 0) {
        side.actions[frame] = slp.readUInt16BE(at + 8)
        side.percents[frame] = slp.readFloatBE(at + 0x16)
        side.stocks = slp[at + 0x21]
        last = Math.max(last, frame)
      }
    } else if (slp[at] === GAME_END && slp[at + 1] === NO_CONTEST && size >= 2 && slp[at + 2] !== NOBODY) quitter = slp[at + 2]
    at += 1 + size
  }
  if (last < 0) return null

  const stocks = ([you, them] as const).flatMap((port, i): GameStock[] => {
    const { actions, percents } = sides.get(port)!
    const doing = Array.from(actions, (action, frame) => ({ frame: frame + FIRST, action })).filter((d) => d.action !== undefined)
    const mine = stocksOf(i ? 'them' : 'you', doing)
    return mine.map((s, k) => {
      const [from, to] = [s.from - FIRST, s.to - FIRST]
      return { who: s.who, from, to, percent: Math.floor(percents[Math.max(from, to - 1)] ?? 0), isLost: k < mine.length - 1 || isDead(actions[to]) }
    })
  })
  const left = [you, them].map((port) => sides.get(port)!.stocks) as [number, number]
  // Whoever dies on the last frame can still have it in the replay.
  for (const [i, who] of (['you', 'them'] as const).entries()) if (stocks.findLast((s) => s.who === who)?.isLost && left[i] === 1) left[i] = 0
  const winner = !left[1] && left[0] ? 'you' : !left[0] && left[1] ? 'them' : quitter === you ? 'them' : quitter === them ? 'you' : null
  return { length: last + 1, stocks, left, winner }
}

const isDead = (action: number | undefined) => action !== undefined && action <= 0x0a
