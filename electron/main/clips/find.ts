/**
 * Where you pressed D-pad right in a replay, and the stretch of the game each press keeps. It reads the button straight
 * out of the file, because going through hundreds of replays with slippi-js would take minutes. Pure, so it is unit-tested.
 */

/** `player` is the port, from 0. `frame` counts like Slippi, from -123. */
export type Press = { player: number; frame: number }
export type Presses = { right: Press[]; down: Press[]; last: number }
export type Span = { from: number; to: number; press: number }

/** Generous on purpose: too much is better than cutting off what it was for. */
const BEFORE = 20 * 60
const AFTER = 3 * 60
/** Most presses of right are a thumb rolling off down, which always comes within a few frames. */
const ROLL = 10
/** Everyone is on the stage by then, just before "Go". */
export const FIRST = -39

const EVENT_SIZES = 0x35
const PRE_FRAME = 0x37
const RIGHT = 0x0002
const DOWN = 0x0004

export function pressesIn(slp: Buffer): Presses {
  const found: Presses = { right: [], down: [], last: FIRST }
  const raw = slp.indexOf('raw[$U#l')
  if (raw < 0) return found
  const length = slp.readUInt32BE(raw + 8)
  let at = raw + 12
  // Nothing there while the game is still being written.
  const end = length ? Math.min(slp.length, at + length) : slp.length
  if (slp[at] !== EVENT_SIZES) return found
  const sizes = new Map<number, number>()
  for (let i = at + 2; i + 2 < at + 1 + slp[at + 1]; i += 3) sizes.set(slp[i], slp.readUInt16BE(i + 1))
  at += 1 + slp[at + 1]
  const held = [0, 0, 0, 0]
  while (at < end) {
    const size = sizes.get(slp[at])
    if (size === undefined || at + size >= end + 1) break
    const isFollower = slp[at + 6] !== 0
    if (slp[at] === PRE_FRAME && !isFollower) {
      const frame = slp.readInt32BE(at + 1)
      const player = slp[at + 5]
      const buttons = slp.readUInt16BE(at + 0x31)
      const pressed = buttons & ~held[player]
      if (pressed & RIGHT) found.right.push({ player, frame })
      if (pressed & DOWN) found.down.push({ player, frame })
      held[player] = buttons
      found.last = frame
    }
    at += 1 + size
  }
  return found
}

/** One stock, from when they were off the respawn platform to when they died. */
export type Stock = { who: 'you' | 'them'; from: number; to: number }

/** What someone was doing on a frame, as the game numbers it. */
type Doing = { frame: number; action: number }
/** Every way to die comes first, and the platform after that. */
export const LAST_DEAD = 0x0a
const ON_PLATFORM = [0x0b, 0x0c, 0x0d]

/** Every stock they had. A game is over on the frame someone dies, so the last one goes up to there. */
export function stocksOf(who: Stock['who'], doing: Doing[]): Stock[] {
  const stocks: Stock[] = []
  let from: number | null = FIRST
  for (const { frame, action } of doing) {
    if (frame < FIRST) continue
    if (action <= LAST_DEAD) {
      if (from !== null) stocks.push({ who, from, to: frame })
      from = null
    } else if (from === null && !ON_PLATFORM.includes(action)) from = frame
  }
  const last = doing.at(-1)
  if (from !== null && last && last.frame > from) stocks.push({ who, from, to: last.frame })
  return stocks
}

/** You take a stock, and press once you can. */
const LATE = 8 * 60
/** Or you see it coming. */
const SOON = 10 * 60
const AFTER_STOCK = 150

/** The stock a press is about: the one you just took, then the one you're about to, then the one you just lost. */
function stockAt(press: number, stocks: Stock[]): Stock | undefined {
  const just = (who: Stock['who']) => stocks.filter((s) => s.who === who && s.to <= press && press - s.to <= LATE).at(-1)
  return just('them') ?? stocks.find((s) => s.who === 'them' && s.from <= press && s.to > press && s.to - press <= SOON) ?? just('you')
}

/** What a press at that frame keeps: the whole stock it's about, or the last 20 seconds when nobody died around then. */
export function spanAt(press: number, last: number, stocks: Stock[] = []): Span {
  const stock = stockAt(press, stocks)
  if (stock) return { from: stock.from, to: Math.min(last, stock.to + AFTER_STOCK), press }
  return { from: Math.max(FIRST, press - BEFORE), to: Math.min(last, press + AFTER), press }
}

/** The first frame anyone can do anything. */
const GO = 0
/** You pressed before the game started, so it's about the one before. Its replay stops on the frame it ended, too soon to press anything. */
export const isAboutTheLastGame = ({ right }: Presses, you: number) => right.some((p) => p.player === you && p.frame < GO)

/** The stock a game ended on. The last 20 seconds when it ended without one, like when someone quits. */
export function endOf(last: number, stocks: Stock[], isOut: (who: Stock['who']) => boolean): Span {
  const stock = stocks.find((s) => s.to === last && isOut(s.who))
  return { from: stock?.from ?? Math.max(FIRST, last - BEFORE), to: last, press: last }
}

/** What each of your presses keeps. Two in the same stock are one clip, and so are ones without a stock that would overlap. */
export function spansOf({ right, down, last }: Presses, you: number, stocks: Stock[] = []): Span[] {
  const yours = (list: Press[]) => list.filter((p) => p.player === you && p.frame >= GO).map((p) => p.frame)
  const downs = yours(down)
  const spans: (Span & { isStock: boolean })[] = []
  for (const press of yours(right)) {
    if (downs.some((d) => Math.abs(d - press) <= ROLL)) continue
    const span = { ...spanAt(press, last, stocks), isStock: stockAt(press, stocks) !== undefined }
    const before = spans.at(-1)
    if (before && before.isStock && span.isStock) {
      // The end of one stock and the start of the next can overlap. They're still two.
      if (span.from !== before.from) spans.push(span)
    } else if (before && span.from <= before.to) {
      before.from = Math.min(before.from, span.from)
      before.to = Math.max(before.to, span.to)
      before.isStock ||= span.isStock
    } else if (span.to > span.from) spans.push(span)
  }
  return spans.map(({ from, to, press }) => ({ from, to, press }))
}
